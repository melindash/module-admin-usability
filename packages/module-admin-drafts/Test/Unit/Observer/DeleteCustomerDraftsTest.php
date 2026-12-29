<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminDrafts\Test\Unit\Observer;

use Magento\Framework\DataObject;
use Magento\Framework\Event;
use Magento\Framework\Event\Observer;
use MageOS\AdminDrafts\Model\ResourceModel\Draft;
use MageOS\AdminDrafts\Observer\DeleteCustomerDrafts;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;

class DeleteCustomerDraftsTest extends TestCase
{
    public function testRemovesDraftsOfTheDeletedCustomer(): void
    {
        $storage = $this->createMock(Draft::class);
        $storage->expects(self::once())->method('deleteRecord')->with('customer', 42);
        $logger = $this->createMock(LoggerInterface::class);
        $logger->expects(self::never())->method('warning');
        (new DeleteCustomerDrafts($storage, $logger))->execute($this->deletion());
    }

    public function testStorageFailureIsLoggedWithoutFailingTheDeletion(): void
    {
        $storage = $this->createStub(Draft::class);
        $storage->method('deleteRecord')->willThrowException(new \RuntimeException('private detail'));
        $logger = $this->createMock(LoggerInterface::class);
        $logger->expects(self::once())->method('warning')->with(
            'Admin drafts of a deleted customer could not be removed.',
            ['exception_type' => \RuntimeException::class]
        );
        (new DeleteCustomerDrafts($storage, $logger))->execute($this->deletion());
    }

    private function deletion(): Observer
    {
        return new Observer(['event' => new Event(['customer' => new DataObject(['id' => '42'])])]);
    }
}
