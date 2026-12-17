<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminBulkEdit\Test\Unit\Model;

use Magento\Catalog\Model\ResourceModel\Product\Collection;
use Magento\Catalog\Ui\Component\Product\MassAction;
use Magento\Catalog\Ui\DataProvider\Product\ProductDataProvider;
use Magento\Framework\App\RequestInterface;
use Magento\Framework\AuthorizationInterface;
use Magento\Framework\Exception\LocalizedException;
use Magento\Framework\View\Element\UiComponent\ContextInterface;
use Magento\Framework\View\Element\UiComponentInterface;
use Magento\Ui\Component\MassAction\Filter;
use MageOS\AdminBulkEdit\Model\ProductSelection;
use MageOS\AdminBulkEdit\Plugin\ProductMassAction;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class ProductSelectionTest extends TestCase
{
    public function testLeavesReplacementMenusAlone(): void
    {
        $menu = $this->createMock(MassAction::class);
        $menu->method('getData')->with('mageosBulkActions')->willReturn(['mageos_bulk_edit' => []]);
        $menu->method('getConfiguration')->willReturn(['component' => 'Vendor_Module/js/custom-actions']);
        $menu->expects(self::never())->method('isActionAllowed');
        $menu->expects(self::never())->method('setData');

        (new ProductMassAction($this->createStub(AuthorizationInterface::class)))->beforePrepare($menu);
    }

    public function testOnlyAuthorizedActionsReachTheNativeMenu(): void
    {
        $menu = $this->createMock(MassAction::class);
        $menu->method('getData')->with('mageosBulkActions')->willReturn([
            'mageos_bulk_edit' => ['url' => '/edit'],
            'mageos_bulk_categories' => ['url' => '/categories']
        ]);
        $menu->method('getConfiguration')->willReturn([
            'component' => 'Magento_Ui/js/grid/tree-massactions',
            'displayArea' => 'toolbar'
        ]);
        $menu->method('isActionAllowed')->willReturnMap([
            ['mageos_bulk_edit', true],
            ['mageos_bulk_categories', false]
        ]);
        $menu->expects(self::once())->method('setData')->with('config', [
            'component' => 'MageOS_AdminBulkEdit/js/grid/bulk-actions',
            'displayArea' => 'toolbar',
            'mageosBulkActions' => [['type' => 'mageos_bulk_edit', 'url' => '/edit']]
        ]);

        (new ProductMassAction($this->createStub(AuthorizationInterface::class)))->beforePrepare($menu);
    }

    public function testPermissionFollowsMassAttributeEditing(): void
    {
        $menu = $this->createMock(MassAction::class);
        $menu->expects(self::once())->method('isActionAllowed')->with('attributes')->willReturn(false);
        $plugin = new ProductMassAction($this->createStub(AuthorizationInterface::class));
        self::assertFalse($plugin->afterIsActionAllowed($menu, true, 'mageos_bulk_edit'));
        self::assertTrue($plugin->afterIsActionAllowed($menu, true, 'status'));
        self::assertFalse($plugin->afterIsActionAllowed($menu, false, 'attributes'));
    }

    public function testCategoryActionRequiresBothPermissions(): void
    {
        $menu = $this->createStub(MassAction::class);
        $menu->method('isActionAllowed')->willReturn(true);
        $auth = $this->createMock(AuthorizationInterface::class);
        $auth->expects(self::exactly(2))->method('isAllowed')->with('Magento_Catalog::categories')
            ->willReturn(false, true);
        $plugin = new ProductMassAction($auth);
        self::assertFalse($plugin->afterIsActionAllowed($menu, true, 'mageos_bulk_categories'));
        self::assertTrue($plugin->afterIsActionAllowed($menu, true, 'mageos_bulk_categories'));
        self::assertFalse($plugin->afterIsActionAllowed($menu, false, 'mageos_bulk_categories'));
        $disabled = $this->createStub(MassAction::class);
        $disabled->method('isActionAllowed')->willReturn(false);
        self::assertFalse($plugin->afterIsActionAllowed($disabled, true, 'mageos_bulk_categories'));
    }

    #[DataProvider('cases')]
    public function testResolveAgainstFilteredGrid(array $params, bool $valid): void
    {
        $params += ['namespace' => 'product_listing', 'count' => '2', 'filters' => ['store_id' => '2']];
        $request = $this->createStub(RequestInterface::class);
        $request->method('getParam')->willReturnCallback(static fn ($key) => $params[$key] ?? null);
        $collection = $this->createStub(Collection::class);
        $collection->method('getAllIds')->willReturn(['9', '3']);
        $collection->method('getStoreId')->willReturn(2);
        $provider = $this->createStub(ProductDataProvider::class);
        $provider->method('getCollection')->willReturn($collection);
        $context = $this->createStub(ContextInterface::class);
        $context->method('getDataProvider')->willReturn($provider);
        $component = $this->createStub(UiComponentInterface::class);
        $component->method('getContext')->willReturn($context);
        $filter = $this->createStub(Filter::class);
        $filter->method('getComponent')->willReturn($component);
        if (!$valid) {
            $this->expectException(LocalizedException::class);
        }
        self::assertSame([[3, 9], 2], (new ProductSelection($filter))->resolve($request));
    }

    public static function cases(): array
    {
        return [
            'select all' => [['excluded' => 'false'], true],
            'exceptions' => [['excluded' => ['4', '7']], true],
            'explicit' => [['selected' => ['3', '9']], true],
            'too many products' => [['excluded' => 'false', 'count' => '201'], false],
            'changed results' => [['excluded' => 'false', 'count' => '3'], false],
            'wrong IDs' => [['selected' => ['2', '3']], false],
            'changed store' => [['excluded' => 'false', 'filters' => ['store_id' => '1']], false],
            'wrong grid' => [['namespace' => 'customer_listing', 'excluded' => 'false'], false],
            'ambiguous' => [['selected' => ['3', '9'], 'excluded' => 'false'], false],
            'invalid ID' => [['selected' => ['3', '-1']], false],
            'duplicate' => [['selected' => ['3', '9', '9']], false],
            'no selection' => [[], false]
        ];
    }
}
