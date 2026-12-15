<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminUsability\Test\Unit\Plugin;

use MageOS\AdminUsability\Plugin\PageDesign;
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
        $request->method('getParam')->willReturnCallback(static fn ($key) =>
            $key === 'isAjax' ? true : [1 => ['title' => 'New home', 'custom_theme' => null]]);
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
}
