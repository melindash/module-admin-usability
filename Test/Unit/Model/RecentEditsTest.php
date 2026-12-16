<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminUsability\Test\Unit\Model;

use MageOS\AdminUsability\Model\EditorDrafts;
use MageOS\AdminUsability\Model\RecentEdits;
use MageOS\AdminUsability\Model\RecentLinks;
use MageOS\AdminExperienceCore\Model\EditorSaves;
use MageOS\AdminExperienceCore\Observer\NativeSave;
use Psr\Log\NullLogger;
use Magento\Backend\Model\Auth\Session;
use Magento\Backend\Model\UrlInterface;
use Magento\Catalog\Api\CategoryRepositoryInterface;
use Magento\Catalog\Api\ProductRepositoryInterface;
use Magento\Cms\Api\BlockRepositoryInterface;
use Magento\Cms\Api\Data\PageInterface;
use Magento\Cms\Api\PageRepositoryInterface;
use Magento\Customer\Api\CustomerRepositoryInterface;
use Magento\Customer\Api\Data\CustomerInterface;
use Magento\Framework\App\Request\Http;
use Magento\Framework\AuthorizationInterface;
use Magento\Framework\Event;
use Magento\Framework\Event\Observer;
use Magento\Framework\Exception\NoSuchEntityException;
use Magento\Store\Model\StoreManagerInterface;
use PHPUnit\Framework\TestCase;

class RecentEditsTest extends TestCase
{
    public function testOnlyTenDistinctIdentifiersWithLatestStoreAreRetained(): void
    {
        $data = [];
        $session = $this->createStub(Session::class);
        $session->method('getData')->willReturnCallback(static function ($key) use (&$data) {
            return $data[$key] ?? [];
        });
        $session->method('__call')->willReturnCallback(static function ($name, $args) use (&$data) {
            $data[$args[0]] = $args[1];
        });
        $history = new RecentEdits($session);
        foreach (range(1, 12) as $id) {
            $history->remember('catalog_product', $id);
        }
        $history->remember('catalog_product', 4, 3);
        $history->remember('cms_block', 0);
        self::assertCount(10, $history->items());
        self::assertSame('catalog_product:4', array_key_first($history->items()));
        self::assertSame(3, $history->items()['catalog_product:4']['store']);
        self::assertArrayNotHasKey('catalog_product:2', $history->items());
    }

    public function testOnlyMatchingEditorCommitsAreRemembered(): void
    {
        $request = $this->createStub(Http::class);
        $request->method('getFullActionName')->willReturn('cms_page_inlineEdit', 'cms_page_save', 'other');
        $history = $this->createPartialMock(RecentEdits::class, ['remember']);
        $history->expects(self::once())->method('remember')->with('cms_page', 5, 0);
        $drafts = $this->createPartialMock(EditorDrafts::class, ['finish']);
        $drafts->expects(self::never())->method('finish');
        $observer = new NativeSave($request, new EditorSaves(new NullLogger(), [$history, $drafts]));
        $page = $this->createStub(PageInterface::class);
        $page->method('getId')->willReturn(5);
        foreach (['cms_page', 'catalog_product', 'cms_page'] as $type) {
            $event = new Event(['name' => $type . '_save_commit_after', 'data_object' => $page]);
            $observer->execute(new Observer(['event' => $event]));
        }
    }

    public function testCustomerFormAndInlineEditsRecordOnlyTheSavedId(): void
    {
        $request = $this->createStub(Http::class);
        $request->method('getFullActionName')->willReturn(
            'customer_index_save',
            'customer_index_save',
            'customer_index_inlineEdit',
            'customer_index_edit'
        );
        $history = $this->createPartialMock(RecentEdits::class, ['remember']);
        $history->expects(self::exactly(2))->method('remember')->with('customer', 42);
        $customer = $this->createStub(CustomerInterface::class);
        $customer->method('getId')->willReturn(42);
        $request->method('getPostValue')->willReturn('receipt');
        $drafts = $this->createPartialMock(EditorDrafts::class, ['finish']);
        $drafts->expects(self::once())->method('finish')->with('customer', 'receipt');
        $observer = new NativeSave($request, new EditorSaves(new NullLogger(), [$history, $drafts]));
        $commit = new Event(['name' => 'customer_save_commit_after', 'data_object' => $customer]);
        $success = new Event(['name' => 'adminhtml_customer_save_after', 'customer' => $customer]);
        foreach ([$commit, $success, $commit, $success] as $event) {
            $observer->execute(new Observer(['event' => $event]));
        }
    }

    public function testOnlyPermittedAdminsCanResolveCustomerNamesAndLinks(): void
    {
        $history = $this->createStub(RecentEdits::class);
        $history->method('items')->willReturn([['type' => 'customer', 'id' => 42, 'store' => 0]]);
        $auth = $this->createMock(AuthorizationInterface::class);
        $auth->expects(self::exactly(2))->method('isAllowed')->with('Magento_Customer::manage')
            ->willReturn(false, true);
        $customer = $this->createMock(CustomerInterface::class);
        $customer->method('getFirstname')->willReturn('Lee');
        $customer->method('getLastname')->willReturn('Example');
        $customer->expects(self::never())->method('getEmail');
        $customers = $this->createMock(CustomerRepositoryInterface::class);
        $customers->expects(self::once())->method('getById')->with(42)->willReturn($customer);
        $url = $this->createMock(UrlInterface::class);
        $url->expects(self::once())->method('getUrl')->with('customer/index/edit', ['id' => 42])->willReturn('/edit');
        $links = new RecentLinks(
            $history,
            $auth,
            $url,
            $this->createStub(StoreManagerInterface::class),
            $this->createStub(ProductRepositoryInterface::class),
            $this->createStub(CategoryRepositoryInterface::class),
            $this->createStub(PageRepositoryInterface::class),
            $this->createStub(BlockRepositoryInterface::class),
            $customers
        );
        self::assertSame([], $links->getLinks());
        self::assertSame([['title' => 'Lee Example', 'path' => 'Customer · #42', 'url' => '/edit']], $links->getLinks());
    }

    public function testSkipsRevokedAndDeletedRecordsBeforeGeneratingSignedLinks(): void
    {
        $history = $this->createStub(RecentEdits::class);
        $history->method('items')->willReturn([
            ['type' => 'catalog_product', 'id' => 1, 'store' => 0],
            ['type' => 'cms_block', 'id' => 3, 'store' => 0],
            ['type' => 'cms_page', 'id' => 9, 'store' => 0]
        ]);
        $auth = $this->createStub(AuthorizationInterface::class);
        $auth->method('isAllowed')->willReturnCallback(static fn ($acl) => $acl !== 'Magento_Catalog::products');
        $products = $this->createMock(ProductRepositoryInterface::class);
        $products->expects(self::never())->method('getById');
        $blocks = $this->createStub(BlockRepositoryInterface::class);
        $blocks->method('getById')->willThrowException(new NoSuchEntityException());
        $page = $this->createStub(PageInterface::class);
        $page->method('getTitle')->willReturn('Offers');
        $page->method('getIdentifier')->willReturn('deals');
        $pages = $this->createStub(PageRepositoryInterface::class);
        $pages->method('getById')->willReturn($page);
        $url = $this->createMock(UrlInterface::class);
        $url->expects(self::once())->method('getUrl')->with('cms/page/edit', ['page_id' => 9])->willReturn('/edit');
        $links = new RecentLinks(
            $history,
            $auth,
            $url,
            $this->createStub(StoreManagerInterface::class),
            $products,
            $this->createStub(CategoryRepositoryInterface::class),
            $pages,
            $blocks,
            $this->createStub(CustomerRepositoryInterface::class)
        );
        self::assertSame([['title' => 'Offers', 'path' => 'Page · deals · #9', 'url' => '/edit']], $links->getLinks());
    }
}
