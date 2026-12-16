<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminQuickLook\Test\Unit\Plugin;

use Magento\Catalog\Helper\Data;
use Magento\Catalog\Ui\DataProvider\Product\ProductDataProvider;
use Magento\Framework\AuthorizationInterface;
use Magento\Framework\Locale\FormatInterface;
use Magento\Store\Model\Store;
use Magento\Store\Model\StoreManagerInterface;
use Magento\Store\Model\Website;
use MageOS\AdminCatalog\Model\ProductEditContext;
use MageOS\AdminQuickLook\Plugin\ProductGrid;
use PHPUnit\Framework\TestCase;

class ProductGridTest extends TestCase
{
    public function testWebsiteScopeAndUnroundedPricesAreAddedOnlyForEligibleRows(): void
    {
        $website = $this->createStub(Website::class);
        $website->method('getId')->willReturn(3);
        $website->method('getName')->willReturn('Europe');
        $store = $this->createStub(Store::class);
        $store->method('getWebsite')->willReturn($website);
        $store->method('getBaseCurrencyCode')->willReturn('EUR');
        $stores = $this->createMock(StoreManagerInterface::class);
        $stores->expects(self::once())->method('getStore')->with(2)->willReturn($store);
        $catalog = $this->createStub(Data::class);
        $catalog->method('isPriceGlobal')->willReturn(false);
        $format = $this->createStub(FormatInterface::class);
        $format->method('getPriceFormat')->willReturn(['decimalSymbol' => ',']);
        $authorization = $this->createMock(AuthorizationInterface::class);
        $authorization->expects(self::once())->method('isAllowed')->with('Magento_Catalog::categories')
            ->willReturn(false);
        $plugin = new ProductGrid(new ProductEditContext($stores, $catalog, $format), $authorization);
        $provider = $this->createStub(ProductDataProvider::class);
        $provider->method('getName')->willReturn('product_listing_data_source');
        $data = ['items' => [
            ['store_id' => 2, 'type_id' => 'bundle', 'price' => '3.000000'],
            ['store_id' => 2, 'type_id' => 'downloadable', 'price' => '1.203400'],
            ['store_id' => 2, 'type_id' => 'simple', 'price' => '0.000000'],
            ['store_id' => 2, 'type_id' => 'virtual'],
            ['type_id' => 'simple', 'price' => '10']
        ]];

        $rows = $plugin->afterGetData($provider, $data)['items'];
        self::assertFalse($rows[0]['admin_quick_look']['categories']);
        self::assertArrayNotHasKey('price', $rows[0]['admin_quick_look']);
        self::assertSame('website:3', $rows[0]['admin_quick_look']['status']['id']);
        self::assertSame('website:3:EUR', $rows[1]['admin_quick_look']['price']['id']);
        self::assertSame(',', $rows[1]['admin_quick_look']['price']['decimal']);
        self::assertSame('1.2034', $rows[1]['admin_quick_look']['price']['value']);
        self::assertSame('1.203400', $rows[1]['price']);
        self::assertSame('0', $rows[2]['admin_quick_look']['price']['value']);
        self::assertArrayNotHasKey('price', $rows[3]['admin_quick_look']);
        self::assertArrayNotHasKey('admin_quick_look', $rows[4]);
    }

    public function testUnrelatedListingsAreUnchanged(): void
    {
        $context = $this->createMock(ProductEditContext::class);
        $context->expects(self::never())->method('forStore');
        $provider = $this->createStub(ProductDataProvider::class);
        $provider->method('getName')->willReturn('related_products');
        $data = ['items' => [['store_id' => 0, 'type_id' => 'simple', 'price' => '4']]];
        $plugin = new ProductGrid($context, $this->createStub(AuthorizationInterface::class));
        self::assertSame($data, $plugin->afterGetData($provider, $data));
    }
}
