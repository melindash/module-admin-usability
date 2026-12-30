<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminExperienceCore\Test\Unit;

use Magento\Framework\App\Request\Http;
use Magento\Framework\DataObject;
use Magento\Framework\Event;
use Magento\Framework\Event\Observer;
use MageOS\AdminExperienceCore\Api\SaveListenerInterface;
use MageOS\AdminExperienceCore\Model\EditorSaves;
use MageOS\AdminExperienceCore\Observer\NativeSave;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;
use Psr\Log\NullLogger;

class EditorSavesTest extends TestCase
{
    public function testListenerFailureDoesNotBlockOthersOrLogPrivateData(): void
    {
        $broken = $this->createMock(SaveListenerInterface::class);
        $broken->expects(self::once())->method('afterSave')
            ->willThrowException(new \RuntimeException('private field'));
        $next = $this->createMock(SaveListenerInterface::class);
        $next->expects(self::once())->method('afterSave')->with('catalog_product', 8, 2, null);
        $logger = $this->createMock(LoggerInterface::class);
        $logger->expects(self::once())->method('warning')->with('Admin save listener failed.', [
            'listener' => 'broken',
            'exception_type' => \RuntimeException::class
        ])->willThrowException(new \RuntimeException('Log unavailable'));
        $saves = new EditorSaves($logger, ['broken' => $broken, 'next' => $next]);
        $saves->notify('catalog_product', 8, 2);
    }

    public function testFullSaveNotifiesOnceEvenWhenStoreCopiesCommit(): void
    {
        $request = $this->createStub(Http::class);
        $request->method('getFullActionName')->willReturn('catalog_category_save');
        $request->method('getPostValue')->willReturn('receipt');
        $listener = $this->createMock(SaveListenerInterface::class);
        $listener->expects(self::exactly(2))->method('afterSave')->with('catalog_category', 8, 3, 'receipt');
        $observer = new NativeSave($request, new EditorSaves(new NullLogger(), [$listener]));
        $observer->execute($this->commit('catalog_category', 0, 3));
        $observer->execute($this->commit('catalog_category', 8, 3));
        $observer->execute($this->commit('catalog_category', 8, 4));
        $observer->execute($this->commit('catalog_category', 9, 3));
        $observer->_resetState();
        $observer->execute($this->commit('catalog_category', 8, 3));
    }

    public function testProductSaveReportsTheEditedProductWhenItsChildrenCommitFirst(): void
    {
        $request = $this->createStub(Http::class);
        $request->method('getFullActionName')->willReturn('catalog_product_save');
        $request->method('getPostValue')->willReturn('receipt');
        $listener = $this->createMock(SaveListenerInterface::class);
        $listener->expects(self::once())->method('afterSave')->with('catalog_product', 8, 3, 'receipt');
        $observer = new NativeSave($request, new EditorSaves(new NullLogger(), [$listener]));
        $observer->execute($this->commit('catalog_product', 21, 3));
        $observer->execute($this->commit('catalog_product', 22, 3));
        $observer->execute($this->commit('catalog_product', 8, 3));
        $observer->execute($this->productSaved(8, 3));
        // Save & Duplicate commits the copy after the controller reports the edited product.
        $observer->execute($this->commit('catalog_product', 23, 3));
    }

    public function testInlineEditsNotifyEachRowOnceWithoutAFormReceipt(): void
    {
        $request = $this->createMock(Http::class);
        $request->method('getFullActionName')->willReturn('cms_block_inlineEdit');
        $request->expects(self::never())->method('getPostValue');
        $rows = [];
        $listener = $this->createStub(SaveListenerInterface::class);
        $listener->method('afterSave')->willReturnCallback(
            static function (...$args) use (&$rows): void {
                $rows[] = $args;
            }
        );
        $observer = new NativeSave($request, new EditorSaves(new NullLogger(), [$listener]));
        foreach ([1, 1, 2] as $id) {
            $observer->execute($this->commit('cms_block', $id, 7));
        }
        self::assertSame([['cms_block', 1, 0, null], ['cms_block', 2, 0, null]], $rows);
    }

    public function testNoNotificationForBulkOrUncommittedWrites(): void
    {
        $request = $this->createStub(Http::class);
        $request->method('getFullActionName')->willReturn('catalog_product_massAction', 'catalog_category_save');
        $listener = $this->createMock(SaveListenerInterface::class);
        $listener->expects(self::never())->method('afterSave');
        $observer = new NativeSave($request, new EditorSaves(new NullLogger(), [$listener]));
        $observer->execute($this->commit('catalog_product', 8, 2));
        $observer->execute(new Observer(['event' => new Event(['name' => 'catalog_category_save_after'])]));
    }

    private function productSaved(int $id, int $store): Observer
    {
        return new Observer(['event' => new Event([
            'name' => 'controller_action_catalog_product_save_entity_after',
            'product' => new DataObject(['id' => $id, 'store_id' => $store])
        ])]);
    }

    private function commit(string $type, int $id, int $store): Observer
    {
        return new Observer(['event' => new Event([
            'name' => $type . '_save_commit_after',
            'data_object' => new DataObject(['id' => $id, 'store_id' => $store])
        ])]);
    }
}
