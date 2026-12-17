<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminQuickLook\Model;

use Magento\Catalog\Api\CategoryLinkManagementInterface;
use Magento\Catalog\Model\Product;
use Magento\Framework\App\ResourceConnection;
use Magento\Framework\AuthorizationInterface;
use Magento\Framework\Exception\LocalizedException;
use MageOS\AdminCatalog\Model\Category\AssignmentChanges;
use MageOS\AdminCatalog\Model\Category\AssignmentPositions;
use MageOS\AdminCatalog\Model\Category\NavigationSearch;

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
     * @param AssignmentChanges $changes
     * @param AssignmentPositions $positions
     */
    public function __construct(
        private readonly AuthorizationInterface $authorization,
        private readonly NavigationSearch $categories,
        private readonly CategoryLinkManagementInterface $links,
        private readonly ResourceConnection $resources,
        private readonly AssignmentChanges $changes,
        private readonly AssignmentPositions $positions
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
        $id = (int)$product->getId();
        $positions = $this->positions->forProducts([$id])[$id];
        return [
            'items' => $this->categories->byIds(array_keys($positions), $store),
            'revision' => $this->revision($positions)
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
        [$add, $remove] = $this->changes->parseDraft($draft);
        $id = (int)$product->getId();
        $connection = $this->resources->getConnection();
        $connection->beginTransaction();
        try {
            $positions = $this->positions->forProducts([$id], true)[$id];
            if ($revision !== $this->revision($positions)) {
                throw new LocalizedException(__('Category assignments changed. Reopen Quick Look to review them.'));
            }
            $current = array_keys($positions);
            $changed = array_merge($add, $remove);
            if (array_intersect($current, $add) || array_diff($remove, $current)
                || array_diff($changed, array_column($this->categories->byIds($changed, $store), 'id'))
            ) {
                throw new LocalizedException(
                    __('Check that all selected categories are available in this store view.')
                );
            }

            $updated = array_values(array_merge(array_diff($current, $remove), $add));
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
     * @param array $positions
     * @return string
     */
    private function revision(array $positions): string
    {
        ksort($positions, SORT_NUMERIC);
        return hash('sha256', json_encode($positions, JSON_THROW_ON_ERROR));
    }
}
