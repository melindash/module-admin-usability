<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminDrafts\Test\Unit\Model\ResourceModel;

use Magento\Framework\App\ResourceConnection;
use Magento\Framework\DB\Adapter\AdapterInterface;
use MageOS\AdminDrafts\Model\ResourceModel\Draft;
use PHPUnit\Framework\TestCase;

class DraftTest extends TestCase
{
    /** @var array */
    private array $deleted = [];

    public function testDeletionsAreLimitedToTheirTarget(): void
    {
        $connection = $this->createStub(AdapterInterface::class);
        $connection->method('delete')->willReturnCallback(function ($table, $where) {
            $this->deleted[] = [$table, $where];
            return 1;
        });
        $resource = $this->createStub(ResourceConnection::class);
        $resource->method('getConnection')->willReturn($connection);
        $resource->method('getTableName')->willReturnCallback(static fn ($name) => 'prefix_' . $name);
        $storage = new Draft($resource);
        $storage->purge();
        $storage->purge('customer');
        $storage->deleteRecord('customer', 42);
        self::assertSame([
            ['prefix_mageos_admin_draft', []],
            ['prefix_mageos_admin_draft', ['type = ?' => 'customer']],
            ['prefix_mageos_admin_draft', ['type = ?' => 'customer', 'entity_id = ?' => 42]]
        ], $this->deleted);
    }
}
