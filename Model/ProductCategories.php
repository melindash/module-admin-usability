<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminUsability\Model;

use Magento\Catalog\Api\CategoryLinkManagementInterface;
use Magento\Catalog\Model\Product;
use Magento\Framework\App\ResourceConnection;
use Magento\Framework\AuthorizationInterface;
use Magento\Framework\Exception\LocalizedException;
use MageOS\AdminUsability\Model\Category\NavigationSearch;

/**
 * Edit direct product links without replacing unlisted assignments or resetting unchanged positions.
 */
class ProductCategories
{
    /**
     * @param AuthorizationInterface $authorization
     * @param NavigationSearch $categories
     * @param CategoryLinkManagementInterface $links
     * @param ResourceConnection $resources
     */
    public function __construct(
        private readonly AuthorizationInterface $authorization,
        private readonly NavigationSearch $categories,
        private readonly CategoryLinkManagementInterface $links,
        private readonly ResourceConnection $resources
    ) {
    }

    /**
     * Return the current assignments and an order-independent snapshot for conflict detection.
     *
     * @param Product $product
     * @param int $store
     * @return array
     * @throws LocalizedException
     */
    public function load(Product $product, int $store): array
    {
        $this->checkAccess($product, $store);
        $ids = $product->getCategoryIds();
        return [
            'items' => $this->categories->byIds($ids, $store),
            'revision' => $this->revision($ids)
        ];
    }

    /**
     * Save the category delta and any validated product attributes in one database transaction.
     *
     * @param Product $product
     * @param int $store
     * @param mixed $draft
     * @param mixed $revision
     * @param callable $saveAttributes
     * @throws LocalizedException
     */
    public function save(Product $product, int $store, mixed $draft, mixed $revision, callable $saveAttributes): void
    {
        $this->checkAccess($product, $store);
        [$add, $remove] = $this->parseDraft($draft);
        $current = array_map('intval', $product->getCategoryIds());
        if ($revision !== $this->revision($current)) {
            throw new LocalizedException(__('Category assignments changed. Reopen Quick Look to review them.'));
        }
        $changed = array_merge($add, $remove);
        if (array_intersect($current, $add) || array_diff($remove, $current)
            || array_diff($changed, array_column($this->categories->byIds($changed, $store), 'id'))
        ) {
            throw new LocalizedException(__('Check that all selected categories are available in this store view.'));
        }

        $updated = array_values(array_merge(array_diff($current, $remove), $add));
        $connection = $this->resources->getConnection();
        $connection->beginTransaction();
        try {
            if (!$this->links->assignProductToCategories($product->getSku(), $updated)) {
                throw new LocalizedException(__('Could not save category assignments.'));
            }
            $saveAttributes();
            $connection->commit();
        } catch (\Throwable $exception) {
            $connection->rollBack();
            throw $exception;
        }
    }

    /**
     * Validate the explicit category operations shared by Quick Look and the mass action.
     *
     * @param mixed $draft
     * @return array
     * @throws LocalizedException
     */
    public function parseDraft(mixed $draft): array
    {
        if (!is_array($draft) || array_diff(array_keys($draft), ['add', 'remove'])) {
            throw new LocalizedException(__('Check the category selection.'));
        }
        $add = $this->ids($draft['add'] ?? []);
        $remove = $this->ids($draft['remove'] ?? []);
        if ((!$add && !$remove) || array_intersect($add, $remove)) {
            throw new LocalizedException(__('Choose categories to add or remove.'));
        }
        return [$add, $remove];
    }

    /**
     * Apply the same access checks to the lazy load and the write.
     *
     * @param Product $product
     * @param int $store
     * @throws LocalizedException
     */
    private function checkAccess(Product $product, int $store): void
    {
        if (!$this->authorization->isAllowed('Magento_Catalog::categories')
            || $product->isReadonly() || $product->isLockedAttribute('category_ids')
            || ($store && !in_array($store, $product->getStoreIds()))
        ) {
            throw new LocalizedException(__('You cannot edit categories for this product in this store view.'));
        }
    }

    /**
     * Compare all assignments, including those outside the selected tree.
     *
     * @param array $ids
     * @return string
     */
    private function revision(array $ids): string
    {
        sort($ids, SORT_NUMERIC);
        return hash('sha256', implode(',', $ids));
    }

    /**
     * Validate posted IDs before passing them to the catalog service.
     *
     * @param mixed $values
     * @return int[]
     * @throws LocalizedException
     */
    private function ids(mixed $values): array
    {
        if (!is_array($values) || !array_is_list($values)) {
            throw new LocalizedException(__('Check the category selection.'));
        }
        $ids = [];
        foreach ($values as $value) {
            $id = filter_var($value, FILTER_VALIDATE_INT);
            if (!$id || $id <= 1 || isset($ids[$id])) {
                throw new LocalizedException(__('Check the category selection.'));
            }
            $ids[$id] = $id;
        }
        return array_values($ids);
    }
}
