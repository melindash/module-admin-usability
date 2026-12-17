<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminBulkEdit\Model;

use Magento\Backend\Model\Auth\Session;
use Magento\Catalog\Model\Indexer\Product\Price\Processor;
use Magento\Catalog\Model\Product;
use Magento\Catalog\Model\Product\Action;
use Magento\Catalog\Model\Product\Attribute\Source\Status;
use Magento\Catalog\Model\Product\Visibility;
use Magento\Catalog\Model\ResourceModel\Product\CollectionFactory;
use Magento\Framework\Exception\LocalizedException;
use Magento\Store\Model\StoreManagerInterface;
use MageOS\AdminCatalog\Model\ProductEditContext;
use MageOS\AdminCatalog\Model\ProductEditTransaction;
use Psr\Log\LoggerInterface;

/**
 * Review one attribute at a time. Apply only a checked subset of the exact server-side preview.
 */
class ProductBulkEdit
{
    private const SESSION_KEY = 'mageos_product_bulk_preview';
    private const LIFETIME = 900;

    /**
     * @param CollectionFactory $collections
     * @param StoreManagerInterface $stores
     * @param ProductEditContext $context
     * @param ProductEditTransaction $transaction
     * @param Session $session
     * @param Action $action
     * @param Processor $indexer
     * @param LoggerInterface $logger
     */
    public function __construct(
        private readonly CollectionFactory $collections,
        private readonly StoreManagerInterface $stores,
        private readonly ProductEditContext $context,
        private readonly ProductEditTransaction $transaction,
        private readonly Session $session,
        private readonly Action $action,
        private readonly Processor $indexer,
        private readonly LoggerInterface $logger
    ) {
    }

    /**
     * Capture the effective scope, proposal and eligible rows for a single-use review.
     *
     * @param int[] $ids
     * @param int $store
     * @param string $field
     * @param string $value
     * @return array
     * @throws LocalizedException
     */
    public function preview(array $ids, int $store, string $field, string $value): array
    {
        $scope = $this->scope($store, $field);
        if ($field === 'price') {
            $decimal = $scope['decimal'];
            if ($decimal !== '.' && str_contains($value, '.')) {
                throw new LocalizedException(__('Use %1 for decimals. Omit grouping separators.', $decimal));
            }
            $value = $this->context->amount(str_replace($decimal, '.', trim($value)));
            if ($value === null) {
                throw new LocalizedException(__('Enter a non-negative price with up to six decimal places.'));
            }
        } elseif (!isset($this->options($field)[$value])) {
            throw new LocalizedException(__('Choose a valid new value.'));
        }

        $rows = $this->rows($ids, $store, $field, $value, $scope);
        $eligible = array_filter($rows, static fn ($row) => $row['reason'] === '');
        $token = bin2hex(random_bytes(16));
        $this->session->setData(self::SESSION_KEY, [
            'token' => $token,
            'expires' => time() + self::LIFETIME,
            'store' => $store,
            'scope' => $scope,
            'field' => $field,
            'value' => $value,
            'rows' => array_map($this->fingerprint(...), $eligible)
        ]);
        return [
            'token' => $token,
            'scope' => $scope['scope'],
            'proposed' => $this->label($field, $value, $scope),
            'rows' => array_values($rows)
        ];
    }

    /**
     * Re-read all checked rows before the single catalog attribute update.
     *
     * @param string $token
     * @param int[] $ids
     * @return array
     * @throws LocalizedException
     */
    public function apply(string $token, array $ids): array
    {
        $draft = $this->session->getData(self::SESSION_KEY);
        if (!$draft || !hash_equals($draft['token'], $token) || $draft['expires'] < time()) {
            throw new LocalizedException(__('This preview has expired or was replaced. Preview your changes again.'));
        }
        $this->session->unsetData(self::SESSION_KEY);
        if (!$ids || array_diff($ids, array_keys($draft['rows']))) {
            throw new LocalizedException(__('Only products marked for change in this preview can be updated.'));
        }
        $field = $draft['field'];
        $store = $draft['store'];
        $value = $draft['value'];
        $scope = $this->scope($store, $field);
        if ($scope !== $draft['scope']) {
            throw new LocalizedException(__('The edit scope has changed. Preview your changes again.'));
        }
        $this->transaction->run($ids, [$field], function () use ($ids, $store, $field, $value, $scope, $draft): void {
            $current = $this->rows($ids, $store, $field, $value, $scope);
            foreach ($ids as $id) {
                if ($this->fingerprint($current[$id]) !== $draft['rows'][$id]) {
                    throw new LocalizedException(
                        __('Product #%1 changed. Nothing was saved. Review a new preview.', $id)
                    );
                }
            }
            $attributes = [$field => $field === 'price' ? $value : (int)$value];
            $this->action->updateAttributes($ids, $attributes, $store);
        });
        $result = ['updated' => count($ids)];
        if ($field === 'price' || $field === 'status') {
            try {
                $this->indexer->reindexList($ids);
            } catch (\Exception $exception) {
                $this->logger->critical($exception);
                $result['indexWarning'] = true;
            }
        }
        return $result;
    }

    /**
     * Keep a compact comparison value in the session even for hundreds of long product names.
     *
     * @param array $row
     * @return string
     */
    private function fingerprint(array $row): string
    {
        return hash('sha256', json_encode($row, JSON_THROW_ON_ERROR));
    }

    /**
     * Identify the effect of this change using the active store configuration.
     *
     * @param int $store
     * @param string $field
     * @return array
     * @throws LocalizedException
     */
    private function scope(int $store, string $field): array
    {
        if ($field === 'visibility') {
            return [
                'id' => $store,
                'scope' => $store && !$this->stores->hasSingleStore()
                    ? (string)__('Store view: %1', $this->stores->getStore($store)->getName())
                    : (string)__('All Store Views')
            ];
        }
        if (!in_array($field, ['price', 'status'], true)) {
            throw new LocalizedException(__('Choose status, visibility or base price.'));
        }
        return $this->context->forStore($store)[$field];
    }

    /**
     * Load the selected products in one collection for preview or revalidation.
     *
     * @param int[] $ids
     * @param int $store
     * @param string $field
     * @param string $value
     * @param array $scope
     * @return array
     * @throws LocalizedException
     */
    private function rows(array $ids, int $store, string $field, string $value, array $scope): array
    {
        $products = $this->collections->create();
        $products->setStoreId($store);
        $products->addStoreFilter($store);
        $products->addIdFilter($ids);
        $products->addAttributeToSelect(['name', $field]);
        $items = $products->getItems();
        $rows = [];
        foreach ($ids as $id) {
            if (!isset($items[$id])) {
                throw new LocalizedException(__('Product #%1 is unavailable in this scope. Refresh the grid.', $id));
            }
            $product = $items[$id];
            $current = (string)$product->getData($field);
            if ($field === 'price') {
                $current = $this->context->basePrice((string)$product->getTypeId(), $current);
            }
            $rows[$id] = [
                'id' => $id,
                'sku' => (string)$product->getSku(),
                'name' => (string)$product->getName(),
                'type' => (string)$product->getTypeId(),
                'value' => $current,
                'before' => $this->label($field, $current, $scope),
                'reason' => $this->reason($product, $field, $current, $value)
            ];
        }
        return $rows;
    }

    /**
     * Explain why a product cannot participate in the current update.
     *
     * @param Product $product
     * @param string $field
     * @param string|null $current
     * @param string $value
     * @return string
     */
    private function reason(Product $product, string $field, ?string $current, string $value): string
    {
        if ($product->isReadonly() || $product->isLockedAttribute($field)) {
            return (string)__('Locked');
        }
        if ($current === null || ($field !== 'price' && !isset($this->options($field)[$current]))) {
            return (string)__('Use full product editor');
        }
        if ($current === $value) {
            return (string)__('Already set');
        }
        if ($field === 'status' && (int)$value === Status::STATUS_ENABLED && trim((string)$product->getSku()) === '') {
            return (string)__('Missing SKU');
        }
        return '';
    }

    /**
     * Use native catalog labels for the two select fields.
     *
     * @param string $field
     * @return array
     */
    private function options(string $field): array
    {
        return $field === 'visibility' ? Visibility::getOptionArray() : Status::getOptionArray();
    }

    /**
     * Format the current or proposed value without losing price precision.
     *
     * @param string $field
     * @param string|null $value
     * @param array $scope
     * @return string
     */
    private function label(string $field, ?string $value, array $scope): string
    {
        if ($value === null) {
            return '—';
        }
        return $field === 'price'
            ? str_replace('.', $scope['decimal'], $value)
            : (string)($this->options($field)[$value] ?? '—');
    }
}
