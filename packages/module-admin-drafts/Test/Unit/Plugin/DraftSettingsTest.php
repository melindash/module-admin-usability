<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminDrafts\Test\Unit\Plugin;

use Magento\Backend\Model\Auth\Session;
use Magento\Backend\Model\UrlInterface;
use Magento\Framework\App\Config\ScopeConfigInterface;
use Magento\Framework\App\RequestInterface;
use Magento\User\Model\User;
use MageOS\AdminDrafts\Model\EditorDrafts;
use MageOS\AdminDrafts\Plugin\DraftSettings;
use MageOS\AdminForms\ViewModel\FindFieldButton;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;

class DraftSettingsTest extends TestCase
{
    #[DataProvider('forms')]
    public function testEditorIsIndependentAndRecoveryPreservesOriginalScope(
        string $form,
        string $type,
        array $params,
        array $identity
    ): void {
        $request = $this->createStub(RequestInterface::class);
        $request->method('getParam')->willReturnCallback(static fn ($key) => $params[$key] ?? null);
        $button = new FindFieldButton($request, $form);
        $original = $button->getButtonData();
        $context = [
            'form' => $form, 'type' => $type, 'recordId' => $identity[0], 'storeId' => $identity[1]
        ];
        self::assertSame([FindFieldButton::COMPONENT => $context], $original['data_attribute']['mage-init']);

        $owner = $this->createStub(User::class);
        $owner->method('getId')->willReturn(3);
        $session = $this->createStub(Session::class);
        $session->method('__call')->willReturn($owner);
        $scope = hash('sha256', json_encode($identity, JSON_THROW_ON_ERROR));
        $drafts = $this->createMock(EditorDrafts::class);
        $drafts->expects(self::exactly(2))->method('allowed')->with($type, 3)->willReturn(false, true);
        $drafts->expects(self::once())->method('read')->with($type, $scope)
            ->willReturn(['version' => 'revision', 'fields' => ['private']]);
        $drafts->expects(self::once())->method('sign')->with($type, $scope, $identity[0])->willReturn('signed');
        $url = $this->createMock(UrlInterface::class);
        $url->expects(self::once())->method('getUrl')->with('admindrafts/draft/index')->willReturn('/draft');
        $config = $this->createStub(ScopeConfigInterface::class);
        $logger = $this->createMock(LoggerInterface::class);
        $logger->expects(self::never())->method('warning');
        $plugin = new DraftSettings($request, $session, $url, $config, $drafts, $logger);
        self::assertSame($original, $plugin->afterGetButtonData($button, $original));
        $init = $plugin->afterGetButtonData($button, $original)['data_attribute']['mage-init'];
        self::assertSame($context, $init[FindFieldButton::COMPONENT]);
        $draft = $init['MageOS_AdminDrafts/js/form/draft']['draft'];
        self::assertSame($scope, $draft['scope']);
        self::assertSame($identity[0], $draft['record']);
        self::assertSame('signed', $draft['signature']);
        self::assertSame('/draft', $draft['url']);
        self::assertTrue($draft['pending']);
        self::assertArrayNotHasKey('fields', $draft);
    }

    public function testUnreadableDraftIsLoggedAndMarkedUnavailable(): void
    {
        $request = $this->createStub(RequestInterface::class);
        $request->method('getParam')->willReturnCallback(static fn ($key) => $key === 'id' ? 8 : null);
        $button = new FindFieldButton($request, 'customer_form.areas');
        $owner = $this->createStub(User::class);
        $owner->method('getId')->willReturn(3);
        $session = $this->createStub(Session::class);
        $session->method('__call')->willReturn($owner);
        $drafts = $this->createStub(EditorDrafts::class);
        $drafts->method('allowed')->willReturn(true);
        $drafts->method('read')->willThrowException(new \RuntimeException('database host'));
        $logger = $this->createMock(LoggerInterface::class);
        $logger->expects(self::once())->method('warning')
            ->with('Admin draft could not be read.', ['exception_type' => \RuntimeException::class]);
        $config = $this->createStub(ScopeConfigInterface::class);
        $url = $this->createStub(UrlInterface::class);
        $plugin = new DraftSettings($request, $session, $url, $config, $drafts, $logger);
        $init = $plugin->afterGetButtonData($button, $button->getButtonData())['data_attribute']['mage-init'];
        self::assertTrue($init['MageOS_AdminDrafts/js/form/draft']['draft']['unavailable']);
    }
    public static function forms(): array
    {
        return [
            ['product_form.product_form', 'product', ['set' => 7, 'type' => 'simple'], [0, 0, 0, 7, 'simple']],
            ['category_form.category_form', 'category', ['id' => 4, 'store' => 2], [4, 2]],
            ['customer_form.areas', 'customer', ['id' => 8], [8, 0]],
            ['cms_page_form.cms_page_form', 'cms_page', ['page_id' => 9], [9, 0]],
            ['cms_block_form.cms_block_form', 'cms_block', ['block_id' => 11], [11, 0]]
        ];
    }
}
