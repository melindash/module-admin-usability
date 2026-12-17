<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminQuickLook\Test\Unit\Controller\Adminhtml\Product;

use Magento\Backend\App\Action\Context;
use Magento\Catalog\Api\ProductRepositoryInterface;
use MageOS\AdminQuickLook\Controller\Adminhtml\Product\QuickEdit;
use MageOS\AdminQuickLook\Model\ProductCategories;
use MageOS\AdminCatalog\Model\ProductEditContext;
use MageOS\AdminCatalog\Model\ProductEditTransaction;
use MageOS\AdminExperienceCore\Model\EditorSaves;
use Magento\Catalog\Model\Indexer\Product\Price\Processor;
use Magento\Catalog\Model\Product;
use Magento\Catalog\Model\Product\Action;
use Magento\Framework\App\RequestInterface;
use Magento\Framework\Controller\Result\Json;
use Magento\Framework\Controller\Result\JsonFactory;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;

class QuickEditTest extends TestCase
{
    #[DataProvider('drafts')]
    public function testOnlyUpdateValidatedAttributesOfOneProductInScope(
        array $params,
        bool $allowed,
        bool $locked = false,
        string $type = 'simple',
        string $sku = 'ABC',
        bool $indexFailure = false
    ): void {
        $params += [
            'store' => '1',
            'original' => ['name' => 'Hat', 'visibility' => '4', 'price' => '49', 'status' => '2'],
            'scopes' => ['price' => 'global:USD', 'status' => 'website:1']
        ];
        $request = $this->createStub(RequestInterface::class);
        $request->method('getParam')->willReturnCallback(static fn ($field) => $params[$field] ?? null);
        $context = $this->createStub(Context::class);
        $context->method('getRequest')->willReturn($request);

        $product = $this->createStub(Product::class);
        $product->method('getStoreIds')->willReturn([1]);
        $product->method('isReadonly')->willReturn(false);
        $product->method('isLockedAttribute')->willReturn($locked);
        $product->method('getTypeId')->willReturn($type);
        $product->method('getSku')->willReturn($sku);
        $product->method('getData')->willReturnCallback(static fn ($key) => [
            'name' => 'Hat', 'visibility' => 4, 'price' => '49.000000', 'status' => 2
        ][$key]);
        $lockedForSave = false;
        $repository = $this->createMock(ProductRepositoryInterface::class);
        $repository->expects($allowed ? self::once() : self::atMost(1))->method('getById')
            ->with(8, true, (int)$params['store'], true)
            ->willReturnCallback(static function () use (&$lockedForSave, $product) {
                self::assertTrue($lockedForSave);
                return $product;
            });
        $action = $this->createMock(Action::class);
        $changes = $params['items'][8];
        $draft = $changes['category_ids'] ?? null;
        unset($changes['category_ids']);
        if ($allowed && $changes) {
            if (isset($changes['status'])) {
                $changes['status'] = (int)$changes['status'];
            }
            $action->expects(self::once())->method('updateAttributes')
                ->with([8], self::identicalTo($changes), (int)$params['store']);
        } else {
            $action->expects(self::never())->method('updateAttributes');
        }
        $editContext = $this->createPartialMock(ProductEditContext::class, ['forStore']);
        $editContext->expects(self::atMost(1))->method('forStore')->willReturn([
            'price' => ['id' => 'global:USD'], 'status' => ['id' => 'website:1']
        ]);
        $indexer = $this->createMock(Processor::class);
        $reindex = $allowed && (isset($changes['price']) || isset($changes['status']));
        $call = $indexer->expects($reindex ? self::once() : self::never())->method('reindexList')->with([8]);
        if ($indexFailure) {
            $call->willThrowException(new \RuntimeException('Indexer unavailable'));
        }
        $json = $this->createMock(Json::class);
        $json->expects(self::once())->method('setData')->with(
            self::callback(static fn ($data) => $data['error'] === !$allowed
                && ($data['indexWarning'] ?? false) === $indexFailure)
        )->willReturnSelf();
        $factory = $this->createStub(JsonFactory::class);
        $factory->method('create')->willReturn($json);
        $logger = $this->createStub(LoggerInterface::class);
        $categories = $this->createMock(ProductCategories::class);
        if ($allowed && $draft) {
            $categories->expects(self::once())->method('save')
                ->with($product, 1, $draft, 'snapshot', self::isCallable())
                ->willReturnCallback(static function ($product, $store, $draft, $revision, $saveAttributes): void {
                    $saveAttributes();
                });
        } else {
            $categories->expects(self::never())->method('save');
        }
        $saves = $this->createMock(EditorSaves::class);
        $saves->expects($allowed ? self::once() : self::never())->method('notify')
            ->with('catalog_product', 8, (int)$params['store']);
        $transaction = $this->createStub(ProductEditTransaction::class);
        $transaction->method('run')->willReturnCallback(
            static function ($ids, $fields, $save) use ($changes, &$lockedForSave): void {
                self::assertSame([8], $ids);
                self::assertSame(array_keys($changes), array_values($fields));
                $lockedForSave = true;
                $save();
                $lockedForSave = false;
            }
        );
        $controller = new QuickEdit(
            $context,
            $repository,
            $action,
            $factory,
            $editContext,
            $transaction,
            $indexer,
            $categories,
            $logger,
            $saves
        );

        self::assertSame($json, $controller->execute());
    }

    public static function drafts(): array
    {
        $rename = [8 => ['name' => 'Summer Hat']];
        $assignment = ['category_ids' => ['add' => ['3']]];
        $snapshot = ['category_ids' => 'snapshot', 'name' => 'Hat'];
        return [
            'category only' => [['items' => [8 => $assignment], 'original' => $snapshot], true],
            'category and name' => [['items' => [8 => $assignment + $rename[8]], 'original' => $snapshot], true],
            'reject both if name is stale' => [[
                'items' => [8 => $assignment + $rename[8]],
                'original' => ['name' => 'Cap'] + $snapshot
            ], false],
            'rename only' => [['items' => $rename], true],
            'visibility only' => [['items' => [8 => ['visibility' => '2']]], true],
            'stale value' => [['items' => $rename, 'original' => ['name' => 'Cap']], false],
            'another website' => [['items' => $rename, 'store' => '2'], false],
            'locked field' => [['items' => $rename], false, true],
            'invalid field' => [['items' => [8 => ['qty' => '1']]], false],
            'zero price' => [['items' => [8 => ['price' => '0']]], true],
            'full precision' => [['items' => [8 => ['price' => '2.123456']]], true, false, 'virtual'],
            'enabled and repriced' => [['items' => [8 => ['price' => '5.25', 'status' => '1']]], true],
            'index failure after save' => [['items' => [8 => ['price' => '2']]], true, false, 'simple', 'ABC', true],
            'composite price' => [['items' => [8 => ['price' => '1']]], false, false, 'configurable'],
            'changed currency' => [[
                'items' => [8 => ['price' => '1']], 'scopes' => ['price' => 'global:EUR']
            ], false],
            'wrong website' => [[
                'items' => [8 => ['status' => '1']], 'scopes' => ['status' => 'website:2']
            ], false],
            'status without scope' => [['items' => [8 => ['status' => '1']], 'scopes' => []], false],
            'stale base price' => [['items' => [8 => ['price' => '1']], 'original' => ['price' => '48']], false],
            'invalid status' => [['items' => [8 => ['price' => '5', 'status' => '3']]], false],
            'enable without SKU' => [['items' => [8 => ['status' => '1']]], false, false, 'simple', ''],
            'negative price' => [['items' => [8 => ['price' => '-1']]], false],
            'grouped price' => [['items' => [8 => ['price' => '1,200']]], false],
            'invalid precision' => [['items' => [8 => ['price' => '0.1234567']]], false],
            'scientific notation' => [['items' => [8 => ['price' => '2e3']]], false],
            'array price' => [['items' => [8 => ['price' => ['10']]]], false],
            'empty name' => [['items' => [8 => ['name' => '   ']]], false],
            'invalid visibility' => [['items' => [8 => ['visibility' => '5']]], false],
            'multiple rows' => [['items' => $rename + [9 => ['name' => 'Jacket']]], false],
            'missing scope' => [['items' => $rename, 'store' => null], false]
        ];
    }
}
