<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminExperience\Test\Unit;

use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpGetActionInterface;
use Magento\Framework\App\Action\HttpPostActionInterface;
use Magento\Framework\App\Request\Http;
use Magento\Framework\Controller\Result\Json;
use Magento\Framework\Controller\Result\JsonFactory;
use Magento\Framework\Exception\NoSuchEntityException;
use MageOS\AdminBulkEdit\Controller\Adminhtml\Category\Search as BulkSearch;
use MageOS\AdminCatalog\Model\Category\NavigationSearch;
use MageOS\AdminCategories\Controller\Adminhtml\Category\Search;
use MageOS\AdminQuickLook\Controller\Adminhtml\Category\Search as QuickSearch;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class CategorySearchTest extends TestCase
{
    public static function controllers(): array
    {
        return [
            'category editor' => [Search::class],
            'Quick Look' => [QuickSearch::class],
            'Bulk Edit' => [BulkSearch::class]
        ];
    }

    #[DataProvider('controllers')]
    public function testSearchAcceptsOnlyPostAndReadsTheBody(string $class): void
    {
        $request = $this->createMock(Http::class);
        $request->expects(self::never())->method('getParam');
        $request->method('getPostValue')->willReturnCallback(
            static fn ($key) => ['q' => 'Boots', 'store' => '2'][$key]
        );
        $context = $this->createStub(Context::class);
        $context->method('getRequest')->willReturn($request);
        $json = $this->createStub(Json::class);
        $json->method('setData')->willReturnSelf();
        $factory = $this->createStub(JsonFactory::class);
        $factory->method('create')->willReturn($json);
        $search = $this->createMock(NavigationSearch::class);
        $search->expects(self::once())->method('search')->with('Boots', 2)->willReturn(['items' => []]);

        $action = new $class($context, $factory, $search);
        self::assertInstanceOf(HttpPostActionInterface::class, $action);
        self::assertNotInstanceOf(HttpGetActionInterface::class, $action);
        self::assertSame($json, $action->execute());
    }
    #[DataProvider('controllers')]
    public function testUnknownStoreReturnsAClientErrorInsteadOfFailing(string $class): void
    {
        $request = $this->createStub(Http::class);
        $request->method('getPostValue')->willReturnCallback(
            static fn ($key) => ['q' => 'Boots', 'store' => '404'][$key]
        );
        $context = $this->createStub(Context::class);
        $context->method('getRequest')->willReturn($request);
        $json = $this->createMock(Json::class);
        $json->expects(self::once())->method('setHttpResponseCode')->with(400)->willReturnSelf();
        $json->expects(self::once())->method('setData')->with(self::callback(
            static fn (array $data) => $data['error'] === true && (string)$data['message'] !== ''
        ))->willReturnSelf();
        $factory = $this->createStub(JsonFactory::class);
        $factory->method('create')->willReturn($json);
        $search = $this->createStub(NavigationSearch::class);
        $search->method('search')->willThrowException(new NoSuchEntityException());

        self::assertSame($json, (new $class($context, $factory, $search))->execute());
    }
}
