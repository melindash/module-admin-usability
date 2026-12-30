<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminBulkEdit\Test\Unit\Model\CategoryAssignment;

use Magento\AsynchronousOperations\Api\Data\OperationInterface;
use Magento\AsynchronousOperations\Api\Data\OperationInterfaceFactory;
use Magento\Authorization\Model\UserContextInterface;
use Magento\Framework\Bulk\BulkManagementInterface;
use Magento\Framework\DataObject\IdentityGeneratorInterface;
use Magento\Framework\Exception\LocalizedException;
use Magento\Framework\Serialize\Serializer\Json;
use MageOS\AdminBulkEdit\Model\CategoryAssignment\Scheduler;
use PHPUnit\Framework\TestCase;

class SchedulerTest extends TestCase
{
    /** @var array<int, array> */
    private array $created = [];

    private function scheduler(BulkManagementInterface $bulk): Scheduler
    {
        $factory = $this->createStub(OperationInterfaceFactory::class);
        $factory->method('create')->willReturnCallback(function (array $arguments) {
            $this->created[] = $arguments['data'];
            return $this->createStub(OperationInterface::class);
        });
        $identity = $this->createStub(IdentityGeneratorInterface::class);
        $identity->method('generateId')->willReturn('bulk-1');
        $user = $this->createStub(UserContextInterface::class);
        $user->method('getUserId')->willReturn(7);
        return new Scheduler($bulk, $factory, $identity, new Json(), $user);
    }

    public function testOneOperationPerCategoryInIdOrder(): void
    {
        $bulk = $this->createMock(BulkManagementInterface::class);
        $bulk->expects(self::once())->method('scheduleBulk')
            ->with('bulk-1', self::countOf(2), 'Update categories for 3 selected products', 7)
            ->willReturn(true);
        $uuid = $this->scheduler($bulk)->schedule([
            9 => ['add' => [], 'remove' => [4 => 12]],
            5 => ['add' => ['3', 4], 'remove' => []]
        ], 3);

        self::assertSame('bulk-1', $uuid);
        self::assertSame([5, 9], array_map(
            static fn (array $data) => json_decode($data['serialized_data'], true)['category_id'],
            $this->created
        ));
        $first = $this->created[0];
        self::assertSame('bulk-1', $first['bulk_uuid']);
        self::assertSame(Scheduler::TOPIC, $first['topic_name']);
        self::assertSame(OperationInterface::STATUS_TYPE_OPEN, $first['status']);
        self::assertSame(
            ['add' => [3, 4], 'remove' => []],
            array_intersect_key(json_decode($first['serialized_data'], true), ['add' => 0, 'remove' => 0])
        );
        self::assertSame(
            ['4' => 12],
            json_decode($this->created[1]['serialized_data'], true)['remove']
        );
    }

    public function testRejectedBulkIsReported(): void
    {
        $bulk = $this->createStub(BulkManagementInterface::class);
        $bulk->method('scheduleBulk')->willReturn(false);
        $this->expectException(LocalizedException::class);
        $this->scheduler($bulk)->schedule([5 => ['add' => [1], 'remove' => []]], 1);
    }
}
