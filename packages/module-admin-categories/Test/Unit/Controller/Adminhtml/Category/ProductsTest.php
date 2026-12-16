<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminCategories\Test\Unit\Controller\Adminhtml\Category;

use Magento\Backend\App\Action\Context;
use Magento\Backend\Model\Auth\Session;
use Magento\Catalog\Block\Adminhtml\Category\AssignProducts;
use MageOS\AdminCategories\Controller\Adminhtml\Category\Products;
use Magento\Catalog\Model\Category;
use Magento\Cms\Model\Wysiwyg\Config;
use Magento\Framework\Controller\Result\Json;
use Magento\Framework\Controller\ResultFactory;
use Magento\Framework\Registry;
use Magento\Framework\View\Layout;
use Magento\Framework\View\LayoutFactory;
use Magento\Store\Model\StoreManagerInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class ProductsTest extends TestCase
{
    #[DataProvider('categoryCases')]
    public function testOnlyRenderAssignmentsForAnExistingCategoryInScope(?int $id): void
    {
        $context = $this->createStub(Context::class);
        $result = $this->createMock(Json::class);
        $factory = $this->createMock(ResultFactory::class);
        $factory->expects(self::once())->method('create')->with(ResultFactory::TYPE_JSON)->willReturn($result);
        $context->method('getResultFactory')->willReturn($factory);
        $layouts = $this->createMock(LayoutFactory::class);
        $action = $this->getMockBuilder(Products::class)
            ->setConstructorArgs([
                $context,
                $layouts,
                $this->createStub(StoreManagerInterface::class),
                $this->createStub(Registry::class),
                $this->createStub(Config::class),
                $this->createStub(Session::class)
            ])
            ->onlyMethods(['_initCategory'])
            ->getMock();
        $category = false;
        if ($id !== null) {
            $category = $this->createStub(Category::class);
            $category->method('getId')->willReturn($id);
        }
        $action->expects(self::once())->method('_initCategory')->willReturn($category);
        if ($id) {
            $layout = $this->createMock(Layout::class);
            $layouts->expects(self::once())->method('create')->willReturn($layout);
            $block = $this->createStub(AssignProducts::class);
            $block->method('toHtml')->willReturn('<div>Assignments</div>');
            $layout->expects(self::once())->method('createBlock')->with(AssignProducts::class)->willReturn($block);
            $result->expects(self::once())->method('setData')->with(['html' => '<div>Assignments</div>'])
                ->willReturnSelf();
        } else {
            $layouts->expects(self::never())->method('create');
            $result->expects(self::once())->method('setHttpResponseCode')->with(404)->willReturnSelf();
            $result->expects(self::once())->method('setData')->with(['error' => true])->willReturnSelf();
        }
        self::assertSame($result, $action->execute());
    }

    public static function categoryCases(): array
    {
        return ['outside store' => [null], 'missing' => [0], 'existing' => [7]];
    }
}
