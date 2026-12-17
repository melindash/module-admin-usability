<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminCatalog\Test\Unit\Model;

use Magento\Catalog\Model\ResourceModel\Eav\Attribute;
use Magento\Catalog\Model\ResourceModel\Product;
use Magento\Framework\DB\Adapter\AdapterInterface;
use Magento\Framework\DB\Select;
use Magento\Framework\Exception\LocalizedException;
use MageOS\AdminCatalog\Model\ProductEditTransaction;
use PHPUnit\Framework\TestCase;

class ProductEditTransactionTest extends TestCase
{
    /** @var AdapterInterface */
    private AdapterInterface $connection;

    /** @var ProductEditTransaction */
    private ProductEditTransaction $transaction;

    protected function setUp(): void
    {
        $this->connection = $this->createMock(AdapterInterface::class);
        $resource = $this->createStub(Product::class);
        $resource->method('getConnection')->willReturn($this->connection);
        $resource->method('getEntityTable')->willReturn('test_product');
        $resource->method('getLinkField')->willReturn('row_id');
        $attribute = $this->createStub(Attribute::class);
        $attribute->method('getId')->willReturn(99);
        $attribute->method('getBackendTable')->willReturn('test_product_int');
        $resource->method('getAttribute')->willReturn($attribute);
        $this->transaction = new ProductEditTransaction($resource);
    }

    public function testLocksProductsAndAttributeValuesBeforeReadingThenCommits(): void
    {
        $steps = [];
        $conditions = [];
        $select = $this->createMock(Select::class);
        $select->expects(self::exactly(2))->method('from')->willReturnCallback(
            static function ($table, $columns) use (&$steps, $select) {
                self::assertSame(['row_id'], $columns);
                $steps[] = $table;
                return $select;
            }
        );
        $select->method('where')->willReturnCallback(
            static function ($filter, $values) use (&$conditions, $select) {
                $conditions[$filter] = $values;
                return $select;
            }
        );
        $select->method('order')->willReturnSelf();
        $select->expects(self::exactly(2))->method('forUpdate')->with(true)->willReturnSelf();
        $this->connection->method('select')->willReturn($select);
        $this->connection->expects(self::once())->method('beginTransaction')
            ->willReturnCallback(static function () use (&$steps) {
                $steps[] = 'begin';
            });
        $this->connection->expects(self::exactly(2))->method('fetchCol')
            ->with($select)->willReturn([11, 13], [11, 11, 13]);
        $this->connection->expects(self::once())->method('commit')
            ->willReturnCallback(static function () use (&$steps) {
                $steps[] = 'commit';
            });
        $this->transaction->run([3, 1], ['visibility'], static function () use (&$steps): void {
            $steps[] = 'reload and update';
        });
        self::assertSame(['begin', 'test_product', 'test_product_int', 'reload and update', 'commit'], $steps);
        self::assertSame([
            'entity_id IN (?)' => [1, 3],
            'row_id IN (?)' => [11, 13],
            'attribute_id IN (?)' => [99]
        ], $conditions);
    }

    public function testConflictRollsBackWithoutCommit(): void
    {
        $select = $this->createStub(Select::class);
        foreach (['from', 'where', 'order', 'forUpdate'] as $method) {
            $select->method($method)->willReturnSelf();
        }
        $this->connection->method('select')->willReturn($select);
        $this->connection->method('fetchCol')->willReturn([11]);
        $this->connection->expects(self::once())->method('rollBack');
        $this->connection->expects(self::never())->method('commit');
        $this->expectException(LocalizedException::class);
        $this->expectExceptionMessage('Changed during save');
        $this->transaction->run([1], ['visibility'], static function (): void {
            throw new LocalizedException(__('Changed during save'));
        });
    }
}
