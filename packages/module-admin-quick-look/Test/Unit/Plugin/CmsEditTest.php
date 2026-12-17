<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminQuickLook\Test\Unit\Plugin;

use Magento\Cms\Controller\Adminhtml\Block\InlineEdit as BlockEdit;
use Magento\Cms\Controller\Adminhtml\Page\InlineEdit as PageEdit;
use Magento\Cms\Model\ResourceModel\Block;
use Magento\Cms\Model\ResourceModel\Page;
use Magento\Framework\App\Request\Http;
use Magento\Framework\Controller\Result\Json;
use Magento\Framework\Controller\Result\JsonFactory;
use Magento\Framework\DB\Adapter\AdapterInterface;
use Magento\Framework\DB\Select;
use MageOS\AdminQuickLook\Plugin\CmsEdit;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class CmsEditTest extends TestCase
{
    public function testNativeInlineEditBypassesQuickLookChecks(): void
    {
        $pages = $this->createMock(Page::class);
        $pages->expects(self::never())->method('getConnection');
        $controller = $this->createStub(PageEdit::class);
        $controller->method('getRequest')->willReturn($this->createStub(Http::class));
        $native = $this->createStub(Json::class);
        $plugin = new CmsEdit($pages, $this->createStub(Block::class), $this->createStub(JsonFactory::class));
        self::assertSame($native, $plugin->aroundExecute($controller, static fn () => $native));
    }

    #[DataProvider('edits')]
    public function testComparesOnlySubmittedFieldsWhileLocked(
        bool $page,
        array $changes,
        array $original,
        array|false $current,
        bool $allowed,
        bool $failure = false
    ): void {
        $request = $this->createStub(Http::class);
        $params = ['items' => [7 => $changes], 'mageos_quick_look' => $original];
        $request->method('getParam')->willReturnCallback(static fn ($key) => $params[$key]);
        $controller = $this->createStub($page ? PageEdit::class : BlockEdit::class);
        $controller->method('getRequest')->willReturn($request);
        $pages = $this->createStub(Page::class);
        $blocks = $this->createStub(Block::class);
        $resource = $page ? $pages : $blocks;
        $table = $page ? 'cms_page' : 'cms_block';
        $key = $page ? 'page_id' : 'block_id';
        $connection = $this->createMock(AdapterInterface::class);
        $resource->method('getConnection')->willReturn($connection);
        $resource->method('getMainTable')->willReturn($table);
        $resource->method('getIdFieldName')->willReturn($key);
        $select = $this->createMock(Select::class);
        $connection->expects(self::once())->method('select')->willReturn($select);
        $select->expects(self::once())->method('from')->with($table, ['title', 'is_active'])->willReturnSelf();
        $select->expects(self::once())->method('where')->with($key . ' = ?', 7)->willReturnSelf();
        $select->expects(self::once())->method('forUpdate')->with(true)->willReturnSelf();
        $connection->expects(self::once())->method('beginTransaction');
        $connection->expects(self::once())->method('fetchRow')->with($select)->willReturn($current);
        $connection->expects($allowed && !$failure ? self::once() : self::never())->method('commit');
        $connection->expects($allowed && !$failure ? self::never() : self::once())->method('rollBack');
        $native = $this->createStub(Json::class);
        $error = $this->createMock(Json::class);
        $error->expects($allowed ? self::never() : self::once())->method('setData')
            ->with(self::callback(static fn ($result) => $result['error'] && !empty($result['messages'])))
            ->willReturnSelf();
        $json = $this->createStub(JsonFactory::class);
        $json->method('create')->willReturn($error);
        $plugin = new CmsEdit($pages, $blocks, $json);
        if ($failure) {
            $this->expectException(\RuntimeException::class);
            $this->expectExceptionMessage('Save failed');
        }
        $result = $plugin->aroundExecute($controller, static function () use ($native, $allowed, $failure) {
            if ($failure) {
                throw new \RuntimeException('Save failed');
            }
            self::assertTrue($allowed);
            return $native;
        });
        self::assertSame($allowed ? $native : $error, $result);
    }

    public static function edits(): array
    {
        $title = ['title' => 'Proposal'];
        $old = ['title' => 'Before'];
        $now = ['title' => 'Saved elsewhere', 'is_active' => 1];
        $disable = ['is_active' => '0'];
        $enabled = ['is_active' => '1'];
        return [
            'page title stale' => [true, $title, $old, $now, false],
            'block title stale' => [false, $title, $old, $now, false],
            'status stale' => [false, $enabled, $disable, $now, false],
            'both or neither' => [true, $title + $disable, $old + $enabled, $now, false],
            'different title while changing status' => [true, $disable, $enabled, $now, true],
            'title matches' => [false, $title, $old, $old + $disable, true],
            'missing original' => [false, $title, [], $now, false],
            'native save failure' => [true, $title, $old, $old + $disable, true, true],
            'deleted' => [true, $title, $old, false, false]
        ];
    }
}
