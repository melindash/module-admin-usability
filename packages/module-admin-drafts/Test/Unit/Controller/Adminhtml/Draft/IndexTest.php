<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminDrafts\Test\Unit\Controller\Adminhtml\Draft;

use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Request\Http;
use Magento\Framework\Controller\Result\Json;
use Magento\Framework\Controller\Result\JsonFactory;
use MageOS\AdminDrafts\Controller\Adminhtml\Draft\Index;
use MageOS\AdminDrafts\Model\EditorDrafts;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;

class IndexTest extends TestCase
{
    private const WRITE = [
        'operation' => 'write', 'type' => 'cms_page', 'scope' => 's', 'record' => '8',
        'signature' => 'x', 'base' => 'b', 'writer' => 'w', 'sequence' => '3', 'fields' => '{}'
    ];

    public static function malformedRequests(): array
    {
        return [
            'unknown operation' => [['operation' => 'drop']],
            'array type' => [['type' => ['cms_page']] + self::WRITE],
            'missing fields' => [array_diff_key(self::WRITE, ['fields' => true])],
            'missing record' => [array_diff_key(self::WRITE, ['record' => true])],
            'missing signature' => [array_diff_key(self::WRITE, ['signature' => true])],
            'array sequence' => [['sequence' => ['3']] + self::WRITE],
            'decimal sequence' => [['sequence' => '3.5'] + self::WRITE]
        ];
    }

    #[DataProvider('malformedRequests')]
    public function testMalformedInputIsRejectedBeforeTheModel(array $params): void
    {
        $drafts = $this->createMock(EditorDrafts::class);
        $drafts->expects(self::never())->method('write');
        $logger = $this->createMock(LoggerInterface::class);
        $logger->expects(self::never())->method('warning');
        [$controller, $json] = $this->controller($params, $drafts, $logger);
        $json->expects(self::once())->method('setHttpResponseCode')->with(400)->willReturnSelf();
        $controller->execute();
    }

    public function testWritePassesTypedValues(): void
    {
        $drafts = $this->createMock(EditorDrafts::class);
        $drafts->expects(self::once())->method('write')
            ->with('cms_page', 's', 8, 'x', 'b', 'w', 3, '{}')->willReturn(true);
        [$controller, $json] = $this->controller(self::WRITE, $drafts, $this->createStub(LoggerInterface::class));
        $json->expects(self::never())->method('setHttpResponseCode');
        $json->expects(self::once())->method('setData')->with(['ok' => true, 'accepted' => true])->willReturnSelf();
        $controller->execute();
    }

    public function testModelFailuresAreLoggedWithoutDetails(): void
    {
        $drafts = $this->createStub(EditorDrafts::class);
        $drafts->method('write')->willThrowException(new \TypeError('private value'));
        $logger = $this->createMock(LoggerInterface::class);
        $logger->expects(self::once())->method('warning')
            ->with('Admin draft request failed.', ['exception_type' => \TypeError::class]);
        [$controller, $json] = $this->controller(self::WRITE, $drafts, $logger);
        $json->expects(self::once())->method('setHttpResponseCode')->with(503)->willReturnSelf();
        $controller->execute();
    }

    private function controller(array $params, EditorDrafts $drafts, LoggerInterface $logger): array
    {
        $request = $this->createStub(Http::class);
        $request->method('getParam')->willReturnCallback(static fn ($name) => $params[$name] ?? null);
        $context = $this->createStub(Context::class);
        $context->method('getRequest')->willReturn($request);
        $json = $this->createMock(Json::class);
        $json->method('setHeader')->willReturnSelf();
        $json->method('setData')->willReturnSelf();
        $factory = $this->createStub(JsonFactory::class);
        $factory->method('create')->willReturn($json);
        return [new Index($context, $factory, $drafts, $logger), $json];
    }
}
