<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminCatalog\Test\Unit\Model\Category;

use Magento\Catalog\Model\ResourceModel\Category;
use Magento\Framework\DB\Adapter\AdapterInterface;
use Magento\Framework\DB\Select;
use MageOS\AdminCatalog\Model\Category\AssignmentPositions;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class AssignmentPositionsTest extends TestCase
{
    #[DataProvider('readModes')]
    public function testReadsAllProductsInOneQueryAndLocksOnlyForSave(bool $lock): void
    {
        $resource = $this->createStub(Category::class);
        $connection = $this->createMock(AdapterInterface::class);
        $select = $this->createMock(Select::class);
        $resource->method('getConnection')->willReturn($connection);
        $resource->method('getCategoryProductTable')->willReturn('test_catalog_category_product');
        $connection->expects(self::once())->method('select')->willReturn($select);
        $select->expects(self::once())->method('from')
            ->with('test_catalog_category_product', ['product_id', 'category_id', 'position'])->willReturnSelf();
        $select->expects(self::once())->method('where')->with('product_id IN (?)', [1, 2, 3])->willReturnSelf();
        $select->expects(self::once())->method('order')->willReturnSelf();
        $select->expects(self::once())->method('forUpdate')->with($lock)->willReturnSelf();
        $connection->expects(self::once())->method('fetchAll')->with($select)->willReturn([
            ['product_id' => '1', 'category_id' => '8', 'position' => '0'],
            ['product_id' => '3', 'category_id' => '8', 'position' => '5'],
            ['product_id' => '3', 'category_id' => '9', 'position' => '11']
        ]);
        $reader = new AssignmentPositions($resource);
        self::assertSame([1 => [8 => 0], 2 => [], 3 => [8 => 5, 9 => 11]], $reader->forProducts([1, 2, 3], $lock));
    }

    public static function readModes(): array
    {
        return ['preview' => [false], 'save' => [true]];
    }

    public function testEmptySelectionSkipsDatabase(): void
    {
        $resource = $this->createMock(Category::class);
        $resource->expects(self::never())->method('getConnection');
        self::assertSame([], (new AssignmentPositions($resource))->forProducts([]));
    }
}
