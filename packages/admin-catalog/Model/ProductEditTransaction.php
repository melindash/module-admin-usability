<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminCatalog\Model;

use Magento\Catalog\Model\ResourceModel\Product;
use Magento\Framework\Exception\LocalizedException;

/** Keep the final catalog read and attribute update in the same transaction. */
class ProductEditTransaction
{
    /**
     * @param Product $resource
     */
    public function __construct(private readonly Product $resource)
    {
    }

    /**
     * Lock product identities and all store values of the edited attributes, including inherited defaults.
     *
     * Resolve metadata first. A regular read before the locks could establish a stale repeatable-read snapshot.
     *
     * @param int[] $ids
     * @param string[] $fields
     * @param callable $save
     * @throws LocalizedException
     */
    public function run(array $ids, array $fields, callable $save): void
    {
        $connection = $this->resource->getConnection();
        $table = $this->resource->getEntityTable();
        $link = $this->resource->getLinkField();
        $attributes = [];
        foreach ($fields as $field) {
            $attribute = $this->resource->getAttribute($field);
            if (!$attribute) {
                throw new LocalizedException(__('Product attributes changed. Refresh the grid and try again.'));
            }
            $attributes[$attribute->getBackendTable()][] = (int)$attribute->getId();
        }
        ksort($attributes);
        sort($ids, SORT_NUMERIC);

        $connection->beginTransaction();
        try {
            $links = $connection->fetchCol(
                $connection->select()->from($table, [$link])->where('entity_id IN (?)', $ids)
                    ->order('entity_id')->forUpdate(true)
            );
            if (count($links) !== count($ids)) {
                throw new LocalizedException(__('The product selection changed. Refresh the grid and try again.'));
            }
            foreach ($attributes as $backend => $attributeIds) {
                $connection->fetchCol(
                    $connection->select()->from($backend, [$link])
                        ->where($link . ' IN (?)', $links)
                        ->where('attribute_id IN (?)', $attributeIds)
                        ->order([$link, 'attribute_id', 'store_id'])->forUpdate(true)
                );
            }
            $save();
            $connection->commit();
        } catch (\Throwable $exception) {
            $connection->rollBack();
            throw $exception;
        }
    }
}
