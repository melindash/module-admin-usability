<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminForms\Test\Unit\ViewModel;

use Magento\Framework\App\RequestInterface;
use MageOS\AdminForms\ViewModel\FindFieldButton;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class FindFieldButtonTest extends TestCase
{
    #[DataProvider('editors')]
    public function testOnlyFieldToolsAreInitializedByDefault(
        string $form,
        string $type,
        array $params,
        int $recordId,
        int $storeId
    ): void {
        $request = $this->createStub(RequestInterface::class);
        $request->method('getParam')->willReturnCallback(static fn ($key) => $params[$key] ?? null);

        $data = (new FindFieldButton($request, $form))->getButtonData();

        self::assertSame([
            'MageOS_AdminForms/js/form/editor' => [
                'form' => $form,
                'type' => $type,
                'recordId' => $recordId,
                'storeId' => $storeId
            ]
        ], $data['data_attribute']['mage-init']);
    }

    public static function editors(): array
    {
        return [
            ['product_form.product_form', 'product', ['id' => '11', 'store' => '3'], 11, 3],
            ['product_form.product_form', 'product', ['set' => 4], 0, 0],
            ['category_form.category_form', 'category', ['id' => 9, 'store' => 1], 9, 1],
            ['customer_form.areas', 'customer', ['id' => 3], 3, 0],
            ['cms_page_form.cms_page_form', 'cms_page', ['page_id' => 7], 7, 0],
            ['cms_block_form.cms_block_form', 'cms_block', ['block_id' => 8], 8, 0]
        ];
    }
}
