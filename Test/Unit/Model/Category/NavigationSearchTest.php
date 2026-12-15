<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminUsability\Test\Unit\Model\Category;

use Magento\Catalog\Model\Category;
use MageOS\AdminUsability\Model\Category\NavigationSearch;
use Magento\Catalog\Model\ResourceModel\Category\Collection;
use Magento\Catalog\Model\ResourceModel\Category\CollectionFactory;
use Magento\Framework\DB\Helper;
use Magento\Store\Model\Store;
use Magento\Store\Model\StoreManagerInterface;
use PHPUnit\Framework\TestCase;

class NavigationSearchTest extends TestCase
{
    public function testShortNameDoesNotLoadTheCatalog(): void
    {
        $factory = $this->createMock(CollectionFactory::class);
        $factory->expects(self::never())->method('create');
        $search = new NavigationSearch(
            $factory,
            $this->createStub(Helper::class),
            $this->createStub(StoreManagerInterface::class)
        );
        self::assertSame(['items' => [], 'more' => false], $search->search(' é ', 0));
    }

    public function testNumericLookupStaysWithinTheStoreRoot(): void
    {
        $store = $this->createStub(Store::class);
        $store->method('getRootCategoryId')->willReturn(2);
        $stores = $this->createMock(StoreManagerInterface::class);
        $stores->expects(self::once())->method('getStore')->with(5)->willReturn($store);
        $matches = $this->createMock(Collection::class);
        $matches->expects(self::once())->method('setStoreId')->with(5);
        $matches->expects(self::once())->method('addAttributeToFilter')
            ->with('path', [['eq' => '1/2'], ['like' => '1/2/%']]);
        $matches->expects(self::once())->method('addIdFilter')->with(7);
        $matches->method('getIterator')->willReturn(new \ArrayIterator([]));
        $factory = $this->createMock(CollectionFactory::class);
        $factory->expects(self::once())->method('create')->willReturn($matches);
        $search = new NavigationSearch($factory, $this->createStub(Helper::class), $stores);
        self::assertSame(['items' => [], 'more' => false], $search->search('#7', 5));
    }

    public function testSearchBoundsMatchesAndResolvesSharedParentsOnce(): void
    {
        $helper = $this->createMock(Helper::class);
        $helper->expects(self::once())->method('addLikeEscape')->with('50%', ['position' => 'any'])
            ->willReturn('escaped');
        $matches = $this->createMock(Collection::class);
        $matches->expects(self::once())->method('setPageSize')->with(11);
        $filters = [];
        $matches->expects(self::exactly(2))->method('addAttributeToFilter')->willReturnCallback(
            static function ($attribute, $condition) use (&$filters): void {
                $filters[$attribute] = $condition;
            }
        );
        $items = [];
        for ($id = 10; $id <= 20; $id++) {
            $items[] = $this->category($id, '50% off', [1, 2, 3, $id]);
        }
        $matches->method('getIterator')->willReturn(new \ArrayIterator($items));
        $parents = $this->createMock(Collection::class);
        $parents->expects(self::once())->method('addIdFilter')->with([2, 3]);
        $parents->method('getIterator')->willReturn(new \ArrayIterator([
            $this->category(3, 'Women', [1, 2, 3]),
            $this->category(2, 'Shop', [1, 2]),
        ]));
        $factory = $this->createMock(CollectionFactory::class);
        $factory->expects(self::exactly(2))->method('create')->willReturn($matches, $parents);
        $search = new NavigationSearch($factory, $helper, $this->createStub(StoreManagerInterface::class));
        $result = $search->search('50%', 0);
        self::assertSame(['entity_id' => ['neq' => 1], 'name' => ['like' => 'escaped']], $filters);
        self::assertTrue($result['more']);
        self::assertCount(10, $result['items']);
        self::assertSame(['id' => 10, 'name' => '50% off', 'path' => 'Shop › Women'], $result['items'][0]);
    }

    private function category(int $id, string $name, array $path): Category
    {
        $category = $this->createStub(Category::class);
        $category->method('getId')->willReturn($id);
        $category->method('getName')->willReturn($name);
        $category->method('getPathIds')->willReturn($path);
        return $category;
    }
}
