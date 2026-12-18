<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminBulkEdit\Model\CategoryAssignment;

use Magento\AsynchronousOperations\Api\Data\OperationInterface;
use Magento\AsynchronousOperations\Api\Data\OperationInterfaceFactory;
use Magento\Authorization\Model\UserContextInterface;
use Magento\Framework\Bulk\BulkManagementInterface;
use Magento\Framework\DataObject\IdentityGeneratorInterface;
use Magento\Framework\Exception\LocalizedException;
use Magento\Framework\Serialize\SerializerInterface;

/**
 * Schedules reviewed category assignment changes as a bulk with one operation per category.
 */
class Scheduler
{
    public const TOPIC = 'mageos_bulk_edit.category_assign';

    /**
     * @param BulkManagementInterface $bulkManagement
     * @param OperationInterfaceFactory $operations
     * @param IdentityGeneratorInterface $identity
     * @param SerializerInterface $serializer
     * @param UserContextInterface $userContext
     */
    public function __construct(
        private readonly BulkManagementInterface $bulkManagement,
        private readonly OperationInterfaceFactory $operations,
        private readonly IdentityGeneratorInterface $identity,
        private readonly SerializerInterface $serializer,
        private readonly UserContextInterface $userContext
    ) {
    }

    /**
     * One operation per category keeps each save in its own short transaction and reports failures per category.
     *
     * @param array $changes Category ID => [add => product IDs, remove => [product ID => preview position]]
     * @param int $productCount
     * @return string Bulk UUID
     * @throws LocalizedException
     */
    public function schedule(array $changes, int $productCount): string
    {
        ksort($changes, SORT_NUMERIC);
        $uuid = $this->identity->generateId();
        $operations = [];
        foreach ($changes as $categoryId => $change) {
            $operations[] = $this->operations->create(['data' => [
                'bulk_uuid' => $uuid,
                'topic_name' => self::TOPIC,
                'serialized_data' => $this->serializer->serialize([
                    'meta_information' => (string)__('Update products in category #%1', $categoryId),
                    'category_id' => (int)$categoryId,
                    'add' => array_values(array_map('intval', $change['add'])),
                    'remove' => array_map('intval', $change['remove'])
                ]),
                'status' => OperationInterface::STATUS_TYPE_OPEN
            ]]);
        }
        $scheduled = $this->bulkManagement->scheduleBulk(
            $uuid,
            $operations,
            (string)__('Update categories for %1 selected products', $productCount),
            (int)$this->userContext->getUserId()
        );
        if (!$scheduled) {
            throw new LocalizedException(__('Something went wrong while scheduling the category changes.'));
        }
        return $uuid;
    }
}
