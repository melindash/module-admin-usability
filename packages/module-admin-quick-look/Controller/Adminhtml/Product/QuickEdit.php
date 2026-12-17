<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminQuickLook\Controller\Adminhtml\Product;

use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Catalog\Api\ProductRepositoryInterface;
use Magento\Catalog\Model\Indexer\Product\Price\Processor;
use Magento\Catalog\Model\Product;
use Magento\Catalog\Model\Product\Action as ProductAction;
use Magento\Catalog\Model\Product\Attribute\Source\Status;
use Magento\Catalog\Model\Product\Visibility;
use Magento\Framework\App\Action\HttpPostActionInterface;
use Magento\Framework\Controller\Result\Json;
use Magento\Framework\Controller\Result\JsonFactory;
use Magento\Framework\Exception\LocalizedException;
use MageOS\AdminQuickLook\Model\ProductCategories;
use MageOS\AdminCatalog\Model\ProductEditContext;
use MageOS\AdminCatalog\Model\ProductEditTransaction;
use MageOS\AdminExperienceCore\Model\EditorSaves;
use Psr\Log\LoggerInterface;

/**
 * Apply a single product grid draft through the catalog attribute update workflow.
 */
class QuickEdit extends Action implements HttpPostActionInterface
{
    public const ADMIN_RESOURCE = 'Magento_Catalog::products';

    /**
     * @param Context $context
     * @param ProductRepositoryInterface $products
     * @param ProductAction $productAction
     * @param JsonFactory $jsonFactory
     * @param ProductEditContext $editContext
     * @param ProductEditTransaction $transaction
     * @param Processor $priceIndexer
     * @param ProductCategories $categories
     * @param LoggerInterface $logger
     * @param EditorSaves $saves
     */
    public function __construct(
        Context $context,
        private readonly ProductRepositoryInterface $products,
        private readonly ProductAction $productAction,
        private readonly JsonFactory $jsonFactory,
        private readonly ProductEditContext $editContext,
        private readonly ProductEditTransaction $transaction,
        private readonly Processor $priceIndexer,
        private readonly ProductCategories $categories,
        private readonly LoggerInterface $logger,
        private readonly EditorSaves $saves
    ) {
        parent::__construct($context);
    }

    /**
     * @inheritdoc
     */
    public function execute(): Json
    {
        $result = $this->jsonFactory->create();
        try {
            $request = $this->getRequest();
            $items = $request->getParam('items');
            $store = filter_var($request->getParam('store'), FILTER_VALIDATE_INT);
            $original = $request->getParam('original');
            if (!is_array($items) || count($items) !== 1 || !is_array($original) || $store === false || $store < 0) {
                throw new LocalizedException(__('Please select one product and a valid store view.'));
            }

            $id = array_key_first($items);
            $changes = $items[$id];
            if (!is_int($id) || $id < 1 || !is_array($changes) || !$changes
                || array_diff(array_keys($changes), ['name', 'visibility', 'price', 'status', 'category_ids'])
            ) {
                throw new LocalizedException(__('Choose a valid product and editable fields.'));
            }

            $scopes = (array)$request->getParam('scopes');
            $fields = array_diff(array_keys($changes), ['category_ids']);
            $this->transaction->run([$id], $fields, function () use ($id, $store, $changes, $original, $scopes): void {
                $this->saveProduct($id, $store, $changes, $original, $scopes);
            });
            $this->saves->notify('catalog_product', $id, $store);
            if (isset($changes['price']) || isset($changes['status'])) {
                try {
                    $this->priceIndexer->reindexList([$id]);
                } catch (\Exception $e) {
                    $this->logger->critical($e);
                    return $result->setData(['error' => false, 'indexWarning' => true]);
                }
            }
            return $result->setData(['error' => false]);
        } catch (LocalizedException $e) {
            return $result->setData(['error' => true, 'messages' => [$e->getMessage()]]);
        } catch (\Exception $e) {
            $this->logger->critical($e);
            return $result->setData(['error' => true, 'messages' => [__('Could not save the product.')]]);
        }
    }

    /**
     * Reload under the attribute locks even when the repository has a cached product.
     *
     * @param int $id
     * @param int $store
     * @param array $changes
     * @param array $original
     * @param array $scopes
     * @throws LocalizedException
     */
    private function saveProduct(int $id, int $store, array $changes, array $original, array $scopes): void
    {
        /** @var Product $product */
        $product = $this->products->getById($id, true, $store, true);
        if ($product->isReadonly() || ($store && !in_array($store, $product->getStoreIds()))) {
            throw new LocalizedException(__('This product cannot be edited in the selected store view.'));
        }

        $hasCategories = array_key_exists('category_ids', $changes);
        $categoryDraft = $changes['category_ids'] ?? null;
        unset($changes['category_ids']);
        $this->validateChanges($product, $changes, $original, $scopes, $store);
        if (isset($changes['status'])) {
            $changes['status'] = $this->validateStatus($product, $changes['status']);
        }
        $saveAttributes = function () use ($id, $changes, $store): void {
            if ($changes) {
                $this->productAction->updateAttributes([$id], $changes, $store);
            }
        };
        if ($hasCategories) {
            $this->categories->save(
                $product,
                $store,
                $categoryDraft,
                $original['category_ids'] ?? null,
                $saveAttributes
            );
        } else {
            $saveAttributes();
        }
    }

    /**
     * Check only changed attributes so unrelated edits do not get overwritten.
     *
     * @param Product $product
     * @param array $changes
     * @param array $original
     * @param array $scopes
     * @param int $store
     * @throws LocalizedException
     */
    private function validateChanges(
        Product $product,
        array $changes,
        array $original,
        array $scopes,
        int $store
    ): void {
        $context = null;
        foreach ($changes as $key => $value) {
            if ($product->isLockedAttribute($key)) {
                throw new LocalizedException(__('This field is locked. Open the full product to review it.'));
            }
            $current = (string)$product->getData($key);
            if ($key === 'price' || $key === 'status') {
                $context ??= $this->editContext->forStore($store);
                if (($scopes[$key] ?? null) !== $context[$key]['id']) {
                    throw new LocalizedException(__('The edit scope has changed. Refresh the grid and try again.'));
                }
            }
            if ($key === 'price') {
                $type = (string)$product->getTypeId();
                $current = $this->editContext->basePrice($type, $current);
                if ($current === null || !is_string($value) || $this->editContext->basePrice($type, $value) === null) {
                    throw new LocalizedException(__('Check the base price or open the full product to edit pricing.'));
                }
            }
            if (($original[$key] ?? null) !== $current) {
                throw new LocalizedException(__('This product has changed. Refresh the grid and try again.'));
            }
            if ($key === 'name' && (!is_string($value) || trim($value) === '' || mb_strlen($value) > 255
                || strip_tags($value) !== $value)
            ) {
                throw new LocalizedException(__('Enter a plain text product name of up to 255 characters.'));
            }
            if ($key === 'visibility' && (!is_string($value) || !isset(Visibility::getOptionArray()[$value]))) {
                throw new LocalizedException(__('Choose a valid product visibility.'));
            }
        }
    }

    /**
     * Match the mass status action, including the numeric constants expected by quote observers.
     *
     * @param Product $product
     * @param mixed $value
     * @return int
     * @throws LocalizedException
     */
    private function validateStatus(Product $product, mixed $value): int
    {
        if (!in_array($value, [(string)Status::STATUS_ENABLED, (string)Status::STATUS_DISABLED], true)) {
            throw new LocalizedException(__('Choose a valid product status.'));
        }
        if ((int)$value === Status::STATUS_ENABLED && trim((string)$product->getSku()) === '') {
            throw new LocalizedException(__('Set a SKU before enabling this product.'));
        }
        return (int)$value;
    }
}
