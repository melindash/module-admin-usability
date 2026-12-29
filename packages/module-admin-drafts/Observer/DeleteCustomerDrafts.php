<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminDrafts\Observer;

use Magento\Framework\Event\Observer;
use Magento\Framework\Event\ObserverInterface;
use MageOS\AdminDrafts\Model\ResourceModel\Draft;
use Psr\Log\LoggerInterface;

/** Removes a deleted customer's drafts for every admin. */
class DeleteCustomerDrafts implements ObserverInterface
{
    /**
     * @param Draft $storage
     * @param LoggerInterface $logger
     */
    public function __construct(
        private readonly Draft $storage,
        private readonly LoggerInterface $logger
    ) {
    }

    /**
     * @inheritdoc
     */
    public function execute(Observer $observer): void
    {
        try {
            $this->storage->deleteRecord('customer', (int)$observer->getEvent()->getData('customer')->getId());
        } catch (\Exception $exception) {
            // The customer is already deleted. Expiry removes the drafts within a day.
            $this->logger->warning('Admin drafts of a deleted customer could not be removed.', [
                'exception_type' => $exception::class
            ]);
        }
    }
}
