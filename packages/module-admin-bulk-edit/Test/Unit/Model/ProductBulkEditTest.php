<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminBulkEdit\Test\Unit\Model;

use Magento\Backend\Model\Auth\Session;
use Magento\Catalog\Model\Indexer\Product\Price\Processor;
use Magento\Catalog\Model\Product;
use Magento\Catalog\Model\Product\Action;
use Magento\Catalog\Model\ResourceModel\Product\Collection;
use Magento\Catalog\Model\ResourceModel\Product\CollectionFactory;
use Magento\Framework\DataObject;
use Magento\Framework\Exception\LocalizedException;
use Magento\Store\Model\StoreManagerInterface;
use MageOS\AdminBulkEdit\Model\ProductBulkEdit;
use MageOS\AdminCatalog\Model\ProductEditContext;
use MageOS\AdminCatalog\Model\ProductEditTransaction;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;

class ProductBulkEditTest extends TestCase
{
    /** @var Product[] */
    private array $items = [];

    /** @var Action */
    private Action $action;

    /** @var Processor */
    private Processor $indexer;

    /** @var ProductBulkEdit */
    private ProductBulkEdit $editor;

    /** @var string */
    private string $currency = 'EUR';

    /** @var \Closure|null */
    private ?\Closure $onLock = null;

    protected function setUp(): void
    {
        $this->action = $this->createMock(Action::class);
        $this->indexer = $this->createMock(Processor::class);
        $collection = $this->createStub(Collection::class);
        $collection->method('getItems')->willReturnCallback(fn () => $this->items);
        $factory = $this->createStub(CollectionFactory::class);
        $factory->method('create')->willReturn($collection);
        $session = new class extends Session {
            public function __construct()
            {
                $this->storage = new DataObject();
            }
        };
        $context = $this->createPartialMock(ProductEditContext::class, ['forStore']);
        $context->expects(self::atMost(2))->method('forStore')->willReturnCallback(fn () => [
            'price' => ['id' => 'global:' . $this->currency, 'scope' => $this->currency, 'decimal' => ','],
            'status' => ['id' => 'website:1', 'scope' => 'Main Website']
        ]);
        $transaction = $this->createStub(ProductEditTransaction::class);
        $transaction->method('run')->willReturnCallback(function ($ids, $fields, $save): void {
            if ($this->onLock) {
                ($this->onLock)($ids, $fields);
            }
            $save();
        });
        $this->editor = new ProductBulkEdit(
            $factory,
            $this->createStub(StoreManagerInterface::class),
            $context,
            $transaction,
            $session,
            $this->action,
            $this->indexer,
            $this->createStub(LoggerInterface::class)
        );
    }

    private function item(string $current, string $type = 'simple', bool $locked = false): Product
    {
        $item = $this->createStub(Product::class);
        $item->method('getName')->willReturn('Boots');
        $item->method('getTypeId')->willReturn($type);
        $item->method('getSku')->willReturn('ABC');
        $item->method('getData')->willReturn($current);
        $item->method('isReadonly')->willReturn(false);
        $item->method('isLockedAttribute')->willReturn($locked);
        return $item;
    }

    public function testPricePreviewAndSingleUseSubset(): void
    {
        $this->items = [
            1 => $this->item('1.200000'),
            2 => $this->item('1.234560'),
            3 => $this->item('3.000000', 'bundle'),
            4 => $this->item('4.000000', 'virtual', true),
            5 => $this->item('5.000000')
        ];
        $this->action->expects(self::once())->method('updateAttributes')->with([2], ['price' => '1.2'], 2);
        $this->indexer->expects(self::once())->method('reindexList')->with([2]);
        $preview = $this->editor->preview(array_keys($this->items), 2, 'price', '1,20');
        self::assertSame('1,23456', $preview['rows'][1]['before']);
        self::assertSame('1,2', $preview['proposed']);
        self::assertSame(
            ['Already set', '', 'Use full product editor', 'Locked', ''],
            array_column($preview['rows'], 'reason')
        );
        self::assertSame(['updated' => 1], $this->editor->apply($preview['token'], [2]));
        $this->expectException(LocalizedException::class);
        $this->editor->apply($preview['token'], [2]);
    }

    public function testOverlappingChangeAfterPreviewRejectsAllCheckedRows(): void
    {
        $this->items = [1 => $this->item('4'), 2 => $this->item('4')];
        $draft = $this->editor->preview([1, 2], 0, 'visibility', '2');
        $this->onLock = function ($ids, $fields): void {
            self::assertSame([1, 2], $ids);
            self::assertSame(['visibility'], $fields);
            $this->items[2] = $this->item('3');
        };
        $this->action->expects(self::never())->method('updateAttributes');
        $this->indexer->expects(self::never())->method('reindexList');
        $this->expectException(LocalizedException::class);
        $this->editor->apply($draft['token'], [1, 2]);
    }

    public function testStatusUsesNumericConstantsAndOneUpdate(): void
    {
        $this->items = [1 => $this->item('1'), 2 => $this->item('1')];
        $this->action->expects(self::once())->method('updateAttributes')
            ->with([1, 2], self::identicalTo(['status' => 2]), 2);
        $this->indexer->expects(self::once())->method('reindexList')->with([1, 2]);
        $draft = $this->editor->preview([1, 2], 2, 'status', '2');
        self::assertSame(['updated' => 2], $this->editor->apply($draft['token'], [1, 2]));
    }

    #[DataProvider('conflicts')]
    public function testRejectEntireBatchBeforeAnyWrite(string $conflict): void
    {
        $this->action->expects(self::never())->method('updateAttributes');
        $this->indexer->expects(self::never())->method('reindexList');
        $this->items = [1 => $this->item('10'), 2 => $this->item('11'), 3 => $this->item('0')];
        $draft = $this->editor->preview([1, 2, 3], 2, 'price', '0');
        $ids = [1, 2];
        switch ($conflict) {
            case 'value':
                $this->items[2] = $this->item('11.000001');
                break;
            case 'scope':
                $this->currency = 'USD';
                break;
            case 'missing':
                unset($this->items[2]);
                break;
            case 'ineligible':
                $ids[] = 3;
                break;
            case 'unreviewed':
                $ids[] = 4;
                break;
            case 'token':
                $draft['token'] = 'invalid';
                break;
        }
        $this->expectException(LocalizedException::class);
        $this->editor->apply($draft['token'], $ids);
    }

    public static function conflicts(): array
    {
        return [['value'], ['scope'], ['missing'], ['ineligible'], ['unreviewed'], ['token']];
    }

    #[DataProvider('invalidChanges')]
    public function testRejectUnsupportedChanges(string $field, string $value): void
    {
        $this->action->expects(self::never())->method('updateAttributes');
        $this->indexer->expects(self::never())->method('reindexList');
        $this->items = [1 => $this->item('1')];
        $this->expectException(LocalizedException::class);
        $this->editor->preview([1], 0, $field, $value);
    }

    public static function invalidChanges(): array
    {
        return [
            ['name', 'Boots'], ['status', '3'], ['visibility', '-1'],
            ['price', '-1'], ['price', '1.234'], ['price', '1,1234567']
        ];
    }
}
