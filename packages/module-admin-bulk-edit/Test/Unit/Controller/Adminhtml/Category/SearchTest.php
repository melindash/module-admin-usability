<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminBulkEdit\Test\Unit\Controller\Adminhtml\Category;

use Magento\Backend\App\Action\Context;
use Magento\Framework\AuthorizationInterface;
use Magento\Framework\Controller\Result\JsonFactory;
use MageOS\AdminBulkEdit\Controller\Adminhtml\Category\Search;
use MageOS\AdminCatalog\Model\Category\NavigationSearch;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class SearchTest extends TestCase
{
    #[DataProvider('permissions')]
    public function testPickerRequiresAllBulkCategoryPermissions(?string $denied): void
    {
        $authorization = $this->createStub(AuthorizationInterface::class);
        $authorization->method('isAllowed')->willReturnCallback(static fn ($resource) => $resource !== $denied);
        $context = $this->createStub(Context::class);
        $context->method('getAuthorization')->willReturn($authorization);
        $controller = new class (
            $context,
            $this->createStub(JsonFactory::class),
            $this->createStub(NavigationSearch::class)
        ) extends Search {
            public function allowed(): bool
            {
                return $this->_isAllowed();
            }
        };

        self::assertSame($denied === null, $controller->allowed());
    }

    public static function permissions(): array
    {
        return [
            [null],
            ['Magento_Catalog::categories'],
            ['Magento_Catalog::products'],
            ['Magento_Catalog::update_attributes']
        ];
    }
}
