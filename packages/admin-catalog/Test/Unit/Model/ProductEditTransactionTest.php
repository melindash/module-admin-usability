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

    /** @var Attribute */
    private Attribute $attribute;

    /** @var ProductEditTransaction */
    private ProductEditTransaction $transaction;

    protected function setUp(): void
    {
        $this->connection = $this->createMock(AdapterInterface::class);
        $resource = $this->createStub(Product::class);
        $resource->method('getConnection')->willReturn($this->connection);
        $resource->method('getEntityTable')->willReturn('test_product');
        $resource->method('getLinkField')->willReturn('row_id');
        $this->attribute = $this->createStub(Attribute::class);
        $this->attribute->method('getId')->willReturn(99);
        $this->attribute->method('getBackendTable')->willReturn('test_product_int');
        $resource->method('getAttribute')->willReturn($this->attribute);
        $this->transaction = new ProductEditTransaction($resource);
    }

    public function testLocksProductsAndAttributeValuesBeforeReadingThenCommits(): void
    {
        $steps = [];
        $conditions = [];
        $select = $this->createMock(Select::class);
        $select->expects(self::exactly(2))->method('from')->willReturnCallback(
            static function ($table, $columns) use (&$steps, $select) {
                self::assertSame($table === 'test_product' ? ['entity_id', 'row_id'] : ['row_id'], $columns);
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
        // Product 1 has two staged versions.
        $this->connection->expects(self::once())->method('fetchAll')->with($select)->willReturn([
            ['entity_id' => '1', 'row_id' => '11'],
            ['entity_id' => '1', 'row_id' => '12'],
            ['entity_id' => '3', 'row_id' => '13']
        ]);
        $this->connection->expects(self::once())->method('fetchCol')->with($select)->willReturn([11, 12, 13]);
        $this->connection->expects(self::once())->method('commit')
            ->willReturnCallback(static function () use (&$steps) {
                $steps[] = 'commit';
            });
        $this->transaction->run([3, 1, '1'], ['visibility'], static function () use (&$steps): void {
            $steps[] = 'reload and update';
        });
        self::assertSame(['begin', 'test_product', 'test_product_int', 'reload and update', 'commit'], $steps);
        self::assertSame([
            'entity_id IN (?)' => [1, 3],
            'row_id IN (?)' => [11, 12, 13],
            'attribute_id IN (?)' => [99]
        ], $conditions);
    }

    public function testMissingProductRollsBackBeforeSaving(): void
    {
        $this->stubSelect();
        $this->connection->method('fetchAll')->willReturn([['entity_id' => '1', 'row_id' => '11']]);
        $this->connection->expects(self::once())->method('rollBack');
        $this->connection->expects(self::never())->method('commit');
        $this->expectExceptionMessage('The product selection changed.');
        $this->transaction->run([1, 2], ['visibility'], static function (): void {
            self::fail('Saved without every product.');
        });
    }

    public function testStaticAttributesAreRejectedBeforeLocking(): void
    {
        $this->attribute->method('isStatic')->willReturn(true);
        $this->connection->expects(self::never())->method('beginTransaction');
        $this->expectException(LocalizedException::class);
        $this->expectExceptionMessage('The "sku" attribute cannot be edited here.');
        $this->transaction->run([1], ['sku'], static function (): void {
        });
    }

    public function testConflictRollsBackWithoutCommit(): void
    {
        $this->stubSelect();
        $this->connection->method('fetchAll')->willReturn([['entity_id' => '1', 'row_id' => '11']]);
        $this->connection->method('fetchCol')->willReturn([11]);
        $this->connection->expects(self::once())->method('rollBack');
        $this->connection->expects(self::never())->method('commit');
        $this->expectException(LocalizedException::class);
        $this->expectExceptionMessage('Changed during save');
        $this->transaction->run([1], ['visibility'], static function (): void {
            throw new LocalizedException(__('Changed during save'));
        });
    }

    private function stubSelect(): void
    {
        $select = $this->createStub(Select::class);
        foreach (['from', 'where', 'order', 'forUpdate'] as $method) {
            $select->method($method)->willReturnSelf();
        }
        $this->connection->method('select')->willReturn($select);
    }
}
