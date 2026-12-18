<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminQuickLook\Test\Unit\Plugin;

use MageOS\AdminQuickLook\Plugin\PageDesign;
use Magento\Cms\Api\Data\PageInterface;
use Magento\Cms\Api\PageRepositoryInterface;
use Magento\Cms\Controller\Adminhtml\Page\InlineEdit;
use Magento\Framework\App\Request\Http;
use PHPUnit\Framework\TestCase;

class PageDesignTest extends TestCase
{
    public function testOnlyRestoreOmittedDesignValues(): void
    {
        $request = $this->createMock(Http::class);
        $request->method('getParam')->willReturnCallback(static fn ($key) => match ($key) {
            'isAjax' => true,
            'mageos_quick_look' => ['title' => 'Home'],
            'items' => [1 => ['title' => 'New home', 'custom_theme' => null]]
        });
        $page = $this->createStub(PageInterface::class);
        $page->method('getCustomTheme')->willReturn('3');
        $page->method('getCustomRootTemplate')->willReturn('2columns');
        $pages = $this->createStub(PageRepositoryInterface::class);
        $pages->method('getById')->willReturn($page);
        $request->expects(self::once())->method('setParam')->with('items', [
            1 => ['title' => 'New home', 'custom_theme' => null, 'custom_root_template' => '2columns']
        ]);
        $controller = $this->createStub(InlineEdit::class);
        $controller->method('getRequest')->willReturn($request);
        (new PageDesign($pages))->beforeExecute($controller);
    }

    public function testNativeGridEditsAreLeftToCore(): void
    {
        $request = $this->createMock(Http::class);
        $request->method('getParam')->willReturnCallback(static fn ($key) => match ($key) {
            'isAjax' => true,
            'mageos_quick_look' => null,
            'items' => [404 => ['title' => 'Missing']]
        });
        $request->expects(self::never())->method('setParam');
        $pages = $this->createMock(PageRepositoryInterface::class);
        $pages->expects(self::never())->method('getById');
        $controller = $this->createStub(InlineEdit::class);
        $controller->method('getRequest')->willReturn($request);
        (new PageDesign($pages))->beforeExecute($controller);
    }
}
