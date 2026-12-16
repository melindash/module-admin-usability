<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminCategories\Test\Unit\ViewModel;

use MageOS\AdminCategories\ViewModel\RecentCategories;
use Magento\Backend\Model\Auth\Session;
use Magento\Catalog\Block\Adminhtml\Category\Tree;
use Magento\Catalog\Model\Category;
use Magento\Catalog\Model\ResourceModel\Category\CollectionFactory;
use Magento\Catalog\Model\ResourceModel\Category\Collection;
use Magento\Store\Model\Store;
use PHPUnit\Framework\TestCase;

class RecentCategoriesTest extends TestCase
{
    public function testRecentlyViewedUsesLoadedNodesAndOmitsCurrentDeletedAndOtherStoreCategories(): void
    {
        $session = $this->createMock(Session::class);
        $session->expects(self::once())->method('getData')->with('recent_categories_5')->willReturn([7, 8, 9, 10]);
        $session->expects(self::once())->method('__call')->with('setData', ['recent_categories_5', [8, 7]]);
        $store = $this->createStub(Store::class);
        $store->method('getId')->willReturn(5);
        $store->method('getRootCategoryId')->willReturn(2);
        $visible = $this->createStub(Category::class);
        $visible->method('getName')->willReturn('Shoes');
        $visible->method('getPathIds')->willReturn(['1', '2', '7']);
        $other = $this->createStub(Category::class);
        $other->method('getPathIds')->willReturn(['1', '20', '9']);
        $loaded = $this->createStub(Collection::class);
        $loaded->method('isLoaded')->willReturn(true);
        $loaded->method('getItems')->willReturn([7 => $visible]);
        $deep = $this->createMock(Collection::class);
        $deep->expects(self::once())->method('addIdFilter')->with([9, 10]);
        $deep->expects(self::once())->method('setStoreId')->with(5);
        $deep->method('getItems')->willReturn([9 => $other]);
        $factory = $this->createStub(CollectionFactory::class);
        $factory->method('create')->willReturn($deep);
        $tree = $this->createPartialMock(Tree::class, ['getCategoryId', 'getStore', 'getCategoryCollection']);
        $tree->expects(self::once())->method('getCategoryId')->willReturn(8);
        $tree->expects(self::once())->method('getStore')->willReturn($store);
        $tree->expects(self::once())->method('getCategoryCollection')->willReturn($loaded);

        $recent = new RecentCategories($session, $factory);
        self::assertSame([7 => 'Shoes'], $recent->getRecentCategories($tree));
    }
}
