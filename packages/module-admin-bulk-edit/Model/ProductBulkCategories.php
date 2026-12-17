<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminBulkEdit\Model;

use Magento\Backend\Model\Auth\Session;
use Magento\Catalog\Api\CategoryRepositoryInterface;
use Magento\Catalog\Model\Category;
use Magento\Catalog\Model\ResourceModel\Category as CategoryResource;
use Magento\Catalog\Model\ResourceModel\Product\CollectionFactory;
use Magento\Framework\Exception\LocalizedException;
use MageOS\AdminCatalog\Model\Category\AssignmentChanges;
use MageOS\AdminCatalog\Model\Category\AssignmentPositions;
use MageOS\AdminCatalog\Model\Category\NavigationSearch;

/**
 * Review direct category links per product and write only the reviewed differences.
 */
class ProductBulkCategories
{
    private const SESSION_KEY = 'mageos_category_bulk_preview';
    private const LIFETIME = 900;

    /**
     * @param CollectionFactory $collections
     * @param NavigationSearch $search
     * @param AssignmentChanges $categories
     * @param Session $session
     * @param CategoryRepositoryInterface $repository
     * @param CategoryResource $resource
     * @param AssignmentPositions $positions
     */
    public function __construct(
        private readonly CollectionFactory $collections,
        private readonly NavigationSearch $search,
        private readonly AssignmentChanges $categories,
        private readonly Session $session,
        private readonly CategoryRepositoryInterface $repository,
        private readonly CategoryResource $resource,
        private readonly AssignmentPositions $positions
    ) {
    }

    /**
     * Count assignments in the active tree across the entire selection.
     *
     * @param int[] $ids
     * @param int $store
     * @return array
     */
    public function load(array $ids, int $store): array
    {
        $counts = [];
        foreach ($this->products($ids, $store) as $row) {
            foreach ($row['links'] as $id) {
                $counts[$id] = ($counts[$id] ?? 0) + 1;
            }
        }
        $items = $this->search->byIds(array_keys($counts), $store);
        foreach ($items as $index => $item) {
            $items[$index]['count'] = $counts[$item['id']];
        }
        return [
            'items' => $items,
            'store' => $store,
            'revision' => $this->hash([$ids, $store]),
            'limit' => AssignmentChanges::LIMIT
        ];
    }

    /**
     * Re-resolve grid filters, then bind a short-lived preview to the selected products and categories.
     *
     * @param int[] $ids
     * @param int $store
     * @param mixed $changes
     * @param mixed $revision
     * @return array
     * @throws LocalizedException
     */
    public function preview(array $ids, int $store, mixed $changes, mixed $revision): array
    {
        if ($revision !== $this->hash([$ids, $store])) {
            throw new LocalizedException(__('The selection changed. Reopen Edit categories.'));
        }
        [$add, $remove] = $this->categories->parseDraft($changes);
        $labels = $this->labels($add, $remove, $store);
        $rows = [];
        $eligible = [];
        foreach ($this->products($ids, $store, $remove) as $id => $product) {
            $insert = array_diff($add, $product['links']);
            $delete = array_intersect($remove, $product['links']);
            $reason = $product['locked'] ? (string)__('Locked') : '';
            if (!$reason && !$insert && !$delete) {
                $reason = (string)__('No change');
            }
            if (!$reason) {
                $eligible[$id] = $this->hash($product);
            }
            $rows[] = [
                'id' => $id,
                'name' => $product['name'],
                'sku' => $product['sku'],
                'add' => $reason ? [] : array_values($insert),
                'remove' => $reason ? [] : array_values($delete),
                'reason' => $reason
            ];
        }
        $token = bin2hex(random_bytes(16));
        $this->session->setData(self::SESSION_KEY, [
            'token' => $token,
            'expires' => time() + self::LIFETIME,
            'store' => $store,
            'add' => $add,
            'remove' => $remove,
            'labels' => $this->hash($labels),
            'rows' => $eligible
        ]);
        return ['token' => $token, 'categories' => $labels, 'rows' => $rows];
    }

    /**
     * Consume the preview and validate every included product before saving any category.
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

        $this->resource->beginTransaction();
        try {
            $store = $draft['store'];
            $labels = $this->labels($draft['add'], $draft['remove'], $store);
            if ($draft['labels'] !== $this->hash($labels)) {
                throw new LocalizedException(__('A category changed. Review a new preview.'));
            }
            $updates = [];
            foreach ($this->products($ids, $store, $draft['remove'], true) as $id => $product) {
                if ($this->hash($product) !== $draft['rows'][$id]) {
                    throw new LocalizedException(
                        __('Product #%1 changed. Nothing was saved. Review a new preview.', $id)
                    );
                }
                foreach (array_diff($draft['add'], $product['links']) as $categoryId) {
                    $updates[$categoryId][$id] = true;
                }
                foreach (array_intersect($draft['remove'], $product['links']) as $categoryId) {
                    $updates[$categoryId][$id] = false;
                }
            }
            $this->saveLinks($updates);
            $this->resource->commit();
        } catch (\Throwable $exception) {
            $this->resource->rollBack();
            throw $exception;
        }
        return ['updated' => count($ids)];
    }

    /**
     * Use Magento's category product diff once per affected category, retaining untouched positions.
     *
     * @param array $updates
     */
    private function saveLinks(array $updates): void
    {
        ksort($updates, SORT_NUMERIC);
        foreach ($updates as $categoryId => $changes) {
            /** @var Category $category */
            $category = $this->repository->get($categoryId, 0);
            $positions = $category->getProductsPosition();
            foreach ($changes as $id => $add) {
                if ($add) {
                    $positions[$id] ??= 0;
                } else {
                    unset($positions[$id]);
                }
            }
            $category->setPostedProducts($positions);
            $this->resource->save($category);
        }
    }

    /**
     * Fetch products and direct links in batches. Keep hidden links in the conflict check only.
     *
     * @param int[] $ids
     * @param int $store
     * @param int[] $remove
     * @param bool $lock
     * @return array
     * @throws LocalizedException
     */
    private function products(array $ids, int $store, array $remove = [], bool $lock = false): array
    {
        $collection = $this->collections->create();
        $collection->setStoreId($store);
        $collection->addStoreFilter($store);
        $collection->addIdFilter($ids);
        $collection->addAttributeToSelect('name');
        $products = $collection->getItems();
        $positions = $this->positions->forProducts($ids, $lock);
        $removals = array_flip($remove);
        $rows = [];
        foreach ($ids as $id) {
            if (!isset($products[$id])) {
                throw new LocalizedException(__('Product #%1 is unavailable in this scope. Refresh the grid.', $id));
            }
            $product = $products[$id];
            $rows[$id] = [
                'sku' => (string)$product->getSku(),
                'name' => (string)$product->getName(),
                'locked' => $product->isReadonly() || $product->isLockedAttribute('category_ids'),
                'links' => array_keys($positions[$id]),
                // Only a removal would discard a concurrent change to a position.
                'positions' => array_intersect_key($positions[$id], $removals)
            ];
        }
        return $rows;
    }

    /**
     * Require every requested category to exist in the active tree.
     *
     * @param int[] $add
     * @param int[] $remove
     * @param int $store
     * @return array
     * @throws LocalizedException
     */
    private function labels(array $add, array $remove, int $store): array
    {
        $ids = array_merge($add, $remove);
        $labels = [];
        foreach ($this->search->byIds($ids, $store) as $item) {
            $labels[$item['id']] = $item;
        }
        if (array_diff($ids, array_keys($labels))) {
            throw new LocalizedException(__('Check that all selected categories are available in this store view.'));
        }
        ksort($labels, SORT_NUMERIC);
        return $labels;
    }

    /**
     * Keep per-product session data bounded for large previews.
     *
     * @param array $values
     * @return string
     */
    private function hash(array $values): string
    {
        return hash('sha256', json_encode($values, JSON_THROW_ON_ERROR));
    }
}
