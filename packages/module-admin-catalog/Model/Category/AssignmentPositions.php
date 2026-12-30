<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminCatalog\Model\Category;

use Magento\Catalog\Model\ResourceModel\Category;

/**
 * Read direct category links and their merchandising positions in a single query.
 */
class AssignmentPositions
{
    /**
     * @param Category $resource
     */
    public function __construct(private readonly Category $resource)
    {
    }

    /**
     * Lock the reviewed links only when rechecking them inside a save transaction.
     *
     * @param int[] $productIds
     * @param bool $lock
     * @return array<int, array<int, int>> Positions keyed by product ID and then category ID.
     */
    public function forProducts(array $productIds, bool $lock = false): array
    {
        if (!$productIds) {
            return [];
        }
        $connection = $this->resource->getConnection();
        $select = $connection->select()
            ->from($this->resource->getCategoryProductTable(), ['product_id', 'category_id', 'position'])
            ->where('product_id IN (?)', $productIds)
            ->order(['product_id', 'category_id'])
            ->forUpdate($lock);
        $positions = array_fill_keys($productIds, []);
        foreach ($connection->fetchAll($select) as $row) {
            $positions[(int)$row['product_id']][(int)$row['category_id']] = (int)$row['position'];
        }
        return $positions;
    }
}
