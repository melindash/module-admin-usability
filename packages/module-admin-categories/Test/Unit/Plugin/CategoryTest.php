<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminCategories\Test\Unit\Plugin;

use MageOS\AdminCategories\Plugin\CategoryEditor;
use MageOS\AdminCategories\Plugin\LazyProducts;
use MageOS\AdminCategories\Plugin\ListenerScope;
use MageOS\AdminCategories\Plugin\StoreRoot;
use MageOS\AdminCategories\Plugin\TreePath;
use MageOS\AdminCategories\ViewModel\RecentCategories;
use Magento\Backend\Model\Session;
use Magento\Catalog\Block\Adminhtml\Category\AbstractCategory;
use Magento\Catalog\Block\Adminhtml\Category\AssignProducts;
use Magento\Catalog\Block\Adminhtml\Category\Edit as EditBlock;
use Magento\Catalog\Block\Adminhtml\Category\Tree as TreeBlock;
use Magento\Catalog\Controller\Adminhtml\Category\Edit;
use Magento\Catalog\Model\Category;
use Magento\Catalog\Model\ResourceModel\Category\Tree;
use Magento\Framework\App\Request\Http;
use Magento\Framework\Controller\Result\Json;
use Magento\Framework\Controller\Result\JsonFactory;
use Magento\Framework\Data\Tree\Node;
use Magento\Framework\View\Element\Template;
use Magento\Framework\Math\Random;
use Magento\Framework\View\Helper\SecureHtmlRender\HtmlRenderer;
use Magento\Framework\View\Helper\SecureHtmlRenderer;
use Magento\Framework\View\Layout;
use Magento\Framework\View\Result\Page;
use Magento\Store\Model\Store;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class CategoryTest extends TestCase
{
    public function testGeneratedListenerReferencesStayLocalToTheCategoryDocument(): void
    {
        $request = $this->createStub(Http::class);
        $request->method('getFullActionName')->willReturn('catalog_category_edit', 'catalog_product_edit');
        $plugin = new ListenerScope($request);
        $renderer = $this->createStub(SecureHtmlRenderer::class);
        $attributes = ['type' => 'text/javascript'];
        $script = 'function eventListenerAb1 () { save(); }'
            . ' var listenedElementAb1Array = document.querySelectorAll("#save");';

        self::assertSame(
            ['script', $attributes, "(function () {\n" . $script . "\n})();", false],
            $plugin->beforeRenderTag($renderer, 'script', $attributes, $script, false)
        );
        self::assertNull($plugin->beforeRenderTag($renderer, 'script', $attributes, $script, false));
        self::assertNull($plugin->beforeRenderTag($renderer, 'script', [], 'window.startEditor();'));
        self::assertNull($plugin->beforeRenderTag($renderer, 'style', [], $script));
    }

    /**
     * ListenerScope matches core-generated script text, so a core format change must fail here, not in the browser.
     */
    public function testCoreGeneratedListenerStillMatchesTheScopePattern(): void
    {
        $request = $this->createStub(Http::class);
        $request->method('getFullActionName')->willReturn('catalog_category_edit');
        $random = $this->createStub(Random::class);
        $random->method('getRandomString')->willReturn('Xy12ab34Cd');
        $core = $this->getMockBuilder(SecureHtmlRenderer::class)
            ->setConstructorArgs([$this->createStub(HtmlRenderer::class), $random])
            ->onlyMethods(['renderTag'])
            ->getMock();
        $rendered = null;
        $core->expects(self::once())->method('renderTag')->willReturnCallback(
            function (string $tag, array $attributes, ?string $content, bool $text) use (&$rendered): string {
                $rendered = [$tag, $attributes, $content, $text];

                return '';
            }
        );

        $core->renderEventListenerAsTag('onclick', 'save()', '#save');
        $scoped = (new ListenerScope($request))->beforeRenderTag($core, ...$rendered);

        self::assertIsArray($scoped, 'Core listener script format changed; update ListenerScope.');
        self::assertSame("(function () {\n" . $rendered[2] . "\n})();", $scoped[2]);
    }

    public function testSaveUsesTheSelectedStoreRootWithoutLoadingTheTree(): void
    {
        $category = $this->createStub(Category::class);
        $category->method('getId')->willReturn(7);
        $category->method('getPathIds')->willReturn(['1', '2', '7']);
        $store = $this->createStub(Store::class);
        $store->method('getId')->willReturn(1);
        $store->method('getRootCategoryId')->willReturn(2, 9);
        $block = $this->createStub(AbstractCategory::class);
        $block->method('getStore')->willReturn($store);
        $block->method('getCategory')->willReturn($category);
        $plugin = new StoreRoot();
        $proceed = static fn () => self::fail('Unexpected tree load');
        self::assertTrue($plugin->aroundHasStoreRootCategory($block, $proceed));
        self::assertFalse($plugin->aroundHasStoreRootCategory($block, $proceed));
    }

    public static function treeCases(): array
    {
        return [
            'loaded branch' => [true, true, 1, 0],
            'loaded leaf' => [true, false, 0, 0],
            'children beyond depth limit' => [true, false, 2, 1],
            'unloaded category' => [false, false, 0, 1],
        ];
    }

    #[DataProvider('treeCases')]
    public function testLoadSelectedPath(bool $present, bool $expanded, int $count, int $loads): void
    {
        $request = $this->createStub(Http::class);
        $request->method('getFullActionName')->willReturn('catalog_category_edit');
        $category = $this->createStub(Category::class);
        $category->method('getId')->willReturn(7);
        $tree = $this->createStub(Tree::class);
        $data = new \Magento\Framework\Data\Tree();
        $node = new Node(['id' => 7, 'children_count' => $count], 'id', $data);
        if ($expanded) {
            $node->addChild(new Node(['id' => 8], 'id', $data));
        }
        $tree->method('getNodeById')->willReturn($present ? $node : false);
        $calls = 0;
        (new TreePath($request))->aroundLoadEnsuredNodes($tree, static function () use (&$calls) {
            $calls++;
        }, $category, $node);
        self::assertSame($loads, $calls);
    }

    public function testDoNotReplaceCustomAssignmentTemplate(): void
    {
        $request = $this->createStub(Http::class);
        $request->method('getFullActionName')->willReturn('catalog_category_edit');
        $block = $this->createMock(AssignProducts::class);
        $block->method('getRequest')->willReturn($request);
        $block->method('getTemplate')->willReturn('Another_Module::custom.phtml');
        $block->expects(self::never())->method('setTemplate');
        (new LazyProducts())->beforeToHtml($block);
    }

    public function testPartialRequestPreservesPendingSaveDataAndUsesCurrentLayout(): void
    {
        $request = $this->createStub(Http::class);
        $request->method('getHeader')->willReturn('1');
        $controller = $this->createStub(Edit::class);
        $controller->method('getRequest')->willReturn($request);
        $session = $this->createMock(Session::class);
        $session->expects(self::once())->method('getData')->with('category_data', true)->willReturn(['id' => 6]);
        $session->expects(self::once())->method('__call')->with('setData', ['category_data', ['id' => 6]]);
        $category = $this->createStub(Category::class);
        $category->method('getId')->willReturn(7);
        $category->method('getName')->willReturn('Shoes');
        $category->method('getStoreId')->willReturn(0);
        $category->method('getPathIds')->willReturn([1, 2, 7]);
        $page = $this->createStub(Page::class);
        $layout = $this->createMock(Layout::class);
        $page->method('getLayout')->willReturn($layout);
        $tree = $this->createMock(TreeBlock::class);
        $tree->expects(self::never())->method('getRoot');
        $tree->method('getCategory')->willReturn($category);
        $tree->method('canAddSubCategory')->willReturn(true);
        $recent = $this->createStub(RecentCategories::class);
        $recent->method('getRecentCategories')->willReturn([9 => 'Boots']);
        $toolbar = $this->createStub(Template::class);
        $toolbar->method('getChildHtml')->willReturn('buttons');
        $edit = $this->createStub(EditBlock::class);
        $edit->method('getRefreshPathUrl')->willReturn('/refresh/id/7');
        $layout->method('getBlock')->willReturnMap([
            ['category.tree', $tree],
            ['page.actions.toolbar', $toolbar],
            ['category.edit', $edit]
        ]);
        $layout->expects(self::exactly(2))->method('renderElement')->willReturnMap([
            ['category_form', true, 'form'],
            ['category.store.switcher', true, 'scope']
        ]);
        $json = $this->createMock(Json::class);
        $factory = $this->createStub(JsonFactory::class);
        $factory->method('create')->willReturn($json);
        $json->expects(self::once())->method('setData')->with([
            'id' => 7, 'store' => 0, 'path' => [1, 2, 7], 'title' => 'Shoes (ID: 7)',
            'form' => 'form', 'actions' => 'buttons', 'switcher' => 'scope',
            'refreshUrl' => '/refresh/id/7', 'canAdd' => true, 'recent' => [['id' => 9, 'name' => 'Boots']]
        ])->willReturnSelf();
        $plugin = new CategoryEditor($factory, $recent, $session);
        self::assertSame($json, $plugin->aroundExecute($controller, static fn () => $page));
    }

    public static function removedEditorBlocks(): array
    {
        return [['category.tree'], ['page.actions.toolbar'], ['category.edit']];
    }

    #[DataProvider('removedEditorBlocks')]
    public function testPartialRequestConflictsWhenALayoutUpdateRemovedAnEditorBlock(string $removed): void
    {
        $request = $this->createStub(Http::class);
        $request->method('getHeader')->willReturn('1');
        $controller = $this->createStub(Edit::class);
        $controller->method('getRequest')->willReturn($request);
        $layout = $this->createStub(Layout::class);
        $layout->method('renderElement')->willReturn('html');
        $blocks = [
            'category.tree' => $this->createStub(TreeBlock::class),
            'page.actions.toolbar' => $this->createStub(Template::class),
            'category.edit' => $this->createStub(EditBlock::class)
        ];
        $blocks[$removed] = false;
        $layout->method('getBlock')->willReturnCallback(static fn (string $name) => $blocks[$name]);
        $page = $this->createStub(Page::class);
        $page->method('getLayout')->willReturn($layout);
        $json = $this->createMock(Json::class);
        $json->expects(self::once())->method('setHttpResponseCode')->with(409)->willReturnSelf();
        $json->expects(self::once())->method('setData')->with(['error' => true])->willReturnSelf();
        $factory = $this->createStub(JsonFactory::class);
        $factory->method('create')->willReturn($json);
        $recent = $this->createStub(RecentCategories::class);
        $plugin = new CategoryEditor($factory, $recent, $this->createStub(Session::class));
        self::assertSame($json, $plugin->aroundExecute($controller, static fn () => $page));
    }
}
