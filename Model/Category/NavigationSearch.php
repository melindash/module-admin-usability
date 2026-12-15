<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminUsability\Model\Category;

use Magento\Catalog\Model\Category;
use Magento\Catalog\Model\ResourceModel\Category\Collection;
use Magento\Catalog\Model\ResourceModel\Category\CollectionFactory;
use Magento\Framework\DB\Helper;
use Magento\Store\Model\StoreManagerInterface;

/**
 * Find categories outside the loaded tree and distinguish duplicate names by their parent paths.
 */
class NavigationSearch
{
    private const LIMIT = 10;

    /**
     * @param CollectionFactory $collections
     * @param Helper $helper
     * @param StoreManagerInterface $stores
     */
    public function __construct(
        private readonly CollectionFactory $collections,
        private readonly Helper $helper,
        private readonly StoreManagerInterface $stores
    ) {
    }

    /**
     * Search the selected store's subtree, including disabled categories.
     *
     * @param string $query
     * @param int $storeId
     * @return array
     */
    public function search(string $query, int $storeId): array
    {
        $query = trim($query);
        $byId = preg_match('/^#?([0-9]+)$/D', $query, $matches);
        if (!$byId && mb_strlen($query) < 2) {
            return ['items' => [], 'more' => false];
        }

        $collection = $this->scopedCollection($storeId);
        if ($byId) {
            $collection->addIdFilter((int)$matches[1]);
        } else {
            $collection->addAttributeToFilter('name', [
                'like' => $this->helper->addLikeEscape($query, ['position' => 'any'])
            ]);
            $collection->addAttributeToSort('name');
        }
        $collection->addAttributeToSort('entity_id');
        $collection->setPageSize(self::LIMIT + 1);

        return $this->describe($collection, $storeId, self::LIMIT);
    }

    /**
     * Load explicit assignments without truncating them to the search result limit.
     *
     * @param int[] $ids
     * @param int $storeId
     * @return array
     */
    public function byIds(array $ids, int $storeId): array
    {
        if (!$ids) {
            return [];
        }
        $collection = $this->scopedCollection($storeId);
        $collection->addIdFilter($ids);
        $collection->addAttributeToSort('name');
        $collection->addAttributeToSort('entity_id');
        return $this->describe($collection, $storeId)['items'];
    }

    /**
     * Restrict both lookup and search to the requested store tree.
     *
     * @param int $storeId
     * @return Collection
     */
    private function scopedCollection(int $storeId): Collection
    {
        $collection = $this->collections->create();
        $collection->setStoreId($storeId);
        $collection->addAttributeToSelect('name');
        if ($storeId) {
            $rootPath = Category::TREE_ROOT_ID . '/' . (int)$this->stores->getStore($storeId)->getRootCategoryId();
            $collection->addAttributeToFilter('path', [['eq' => $rootPath], ['like' => $rootPath . '/%']]);
        } else {
            $collection->addAttributeToFilter('entity_id', ['neq' => Category::TREE_ROOT_ID]);
        }
        return $collection;
    }

    /**
     * Include parent paths so identical names are distinguishable.
     *
     * @param Collection $collection
     * @param int $storeId
     * @param int|null $limit
     * @return array
     */
    private function describe(Collection $collection, int $storeId, ?int $limit = null): array
    {
        $items = [];
        $parents = [];
        $more = false;
        foreach ($collection as $category) {
            if (count($items) === $limit) {
                $more = true;
                break;
            }
            $path = array_slice($category->getPathIds(), 1, -1);
            $parents += array_fill_keys($path, true);
            $items[] = ['id' => (int)$category->getId(), 'name' => (string)$category->getName(), 'path' => $path];
        }

        // Fetch all ancestor names together instead of loading each category separately.
        $names = [];
        if ($parents) {
            $ancestors = $this->collections->create();
            $ancestors->setStoreId($storeId);
            $ancestors->addIdFilter(array_keys($parents));
            $ancestors->addAttributeToSelect('name');
            foreach ($ancestors as $ancestor) {
                $names[$ancestor->getId()] = $ancestor->getName();
            }
        }
        foreach ($items as $index => $item) {
            $items[$index]['path'] = implode(' › ', array_map(
                static fn ($id) => $names[$id] ?? '#' . $id,
                $item['path']
            ));
        }
        return ['items' => $items, 'more' => $more];
    }
}
