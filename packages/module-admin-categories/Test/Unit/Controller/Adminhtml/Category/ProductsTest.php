<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);
namespace MageOS\AdminCategories\Test\Unit\Controller\Adminhtml\Category;

use Magento\Backend\App\Action\Context;
use Magento\Catalog\Api\CategoryRepositoryInterface;
use Magento\Catalog\Block\Adminhtml\Category\AssignProducts;
use Magento\Catalog\Model\Category;
use Magento\Framework\App\RequestInterface;
use Magento\Framework\Controller\Result\Json;
use Magento\Framework\Controller\ResultFactory;
use Magento\Framework\Exception\NoSuchEntityException;
use Magento\Framework\Registry;
use Magento\Framework\View\Layout;
use Magento\Framework\View\LayoutFactory;
use Magento\Store\Model\Store;
use Magento\Store\Model\StoreManagerInterface;
use MageOS\AdminCategories\Controller\Adminhtml\Category\Products;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class ProductsTest extends TestCase
{
    /**
     * @return array<string, array{0: int, 1: int, 2: string, 3: bool}>
     */
    public static function categoryCases(): array
    {
        return [
            'no id' => [0, 0, 'found', false],
            'missing category' => [7, 0, 'missing', false],
            'unknown store' => [7, 9, 'no store', false],
            'outside store root' => [7, 1, 'other root', false],
            'admin scope' => [7, 0, 'found', true],
            'inside store root' => [7, 1, 'found', true],
        ];
    }

    #[DataProvider('categoryCases')]
    public function testOnlyRenderAssignmentsForAnExistingCategoryInScope(
        int $id,
        int $store,
        string $state,
        bool $renders
    ): void {
        $request = $this->createStub(RequestInterface::class);
        $request->method('getParam')->willReturnMap([['id', null, (string)$id], ['store', null, (string)$store]]);
        $result = $this->createMock(Json::class);
        $factory = $this->createStub(ResultFactory::class);
        $factory->method('create')->willReturn($result);
        $context = $this->createStub(Context::class);
        $context->method('getRequest')->willReturn($request);
        $context->method('getResultFactory')->willReturn($factory);

        $category = $this->createStub(Category::class);
        $category->method('getPathIds')->willReturn(['1', $state === 'other root' ? '3' : '2', '7']);
        $categories = $this->createStub(CategoryRepositoryInterface::class);
        $state === 'missing'
            ? $categories->method('get')->willThrowException(new NoSuchEntityException())
            : $categories->method('get')->willReturn($category);
        $storeView = $this->createStub(Store::class);
        $storeView->method('getRootCategoryId')->willReturn(2);
        $stores = $this->createStub(StoreManagerInterface::class);
        $state === 'no store'
            ? $stores->method('getStore')->willThrowException(new NoSuchEntityException())
            : $stores->method('getStore')->willReturn($storeView);
        $registry = $this->createMock(Registry::class);
        $layouts = $this->createMock(LayoutFactory::class);

        if ($renders) {
            $registry->expects(self::exactly(2))->method('register');
            $block = $this->createStub(AssignProducts::class);
            $block->method('toHtml')->willReturn('<div>Assignments</div>');
            $layout = $this->createStub(Layout::class);
            $layout->method('createBlock')->willReturn($block);
            $layouts->expects(self::once())->method('create')->willReturn($layout);
            $result->expects(self::once())->method('setData')->with(['html' => '<div>Assignments</div>'])
                ->willReturnSelf();
        } else {
            $registry->expects(self::never())->method('register');
            $layouts->expects(self::never())->method('create');
            $result->expects(self::once())->method('setHttpResponseCode')->with(404)->willReturnSelf();
            $result->expects(self::once())->method('setData')->with(['error' => true])->willReturnSelf();
        }

        $action = new Products($context, $layouts, $categories, $stores, $registry);
        self::assertSame($result, $action->execute());
    }
}
