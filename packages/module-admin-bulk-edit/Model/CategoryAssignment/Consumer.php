<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminBulkEdit\Model\CategoryAssignment;

use Magento\AsynchronousOperations\Api\Data\OperationInterface;
use Magento\Catalog\Api\CategoryRepositoryInterface;
use Magento\Catalog\Model\Category;
use Magento\Catalog\Model\ResourceModel\Category as CategoryResource;
use Magento\Framework\DB\Adapter\ConnectionException;
use Magento\Framework\DB\Adapter\DeadlockException;
use Magento\Framework\DB\Adapter\LockWaitException;
use Magento\Framework\EntityManager\EntityManager;
use Magento\Framework\Exception\LocalizedException;
use Magento\Framework\Serialize\SerializerInterface;
use MageOS\AdminCatalog\Model\Category\AssignmentPositions;
use Psr\Log\LoggerInterface;

/**
 * Applies one category's scheduled assignment changes.
 */
class Consumer
{
    /**
     * @param SerializerInterface $serializer
     * @param CategoryRepositoryInterface $repository
     * @param CategoryResource $resource
     * @param AssignmentPositions $positions
     * @param EntityManager $entityManager
     * @param LoggerInterface $logger
     */
    public function __construct(
        private readonly SerializerInterface $serializer,
        private readonly CategoryRepositoryInterface $repository,
        private readonly CategoryResource $resource,
        private readonly AssignmentPositions $positions,
        private readonly EntityManager $entityManager,
        private readonly LoggerInterface $logger
    ) {
    }

    /**
     * Record the outcome on the operation so the Bulk Actions log shows it per category.
     *
     * @param OperationInterface $operation
     * @return void
     */
    public function process(OperationInterface $operation): void
    {
        $status = OperationInterface::STATUS_TYPE_COMPLETE;
        $code = null;
        $message = null;
        $data = [];
        try {
            $data = $this->serializer->unserialize($operation->getSerializedData());
            $this->apply((int)$data['category_id'], $data['add'], $data['remove']);
        } catch (LockWaitException | DeadlockException | ConnectionException $exception) {
            $status = OperationInterface::STATUS_TYPE_RETRIABLY_FAILED;
            $code = $exception->getCode();
            $message = __('The category was busy. Retry the operation.');
            $this->log($exception, $data);
        } catch (LocalizedException $exception) {
            $status = OperationInterface::STATUS_TYPE_NOT_RETRIABLY_FAILED;
            $code = $exception->getCode();
            $message = $exception->getMessage();
        } catch (\Throwable $exception) {
            $status = OperationInterface::STATUS_TYPE_NOT_RETRIABLY_FAILED;
            $code = $exception->getCode();
            $message = __('The category could not be updated. See the log for details.');
            $this->log($exception, $data);
        }
        $operation->setStatus($status)->setErrorCode($code)->setResultMessage($message ? (string)$message : null);
        $this->entityManager->save($operation);
    }

    /**
     * Recheck the reviewed links under lock, then save through the category model so its events fire.
     *
     * @param int $categoryId
     * @param int[] $add
     * @param array $remove Product ID => position seen in the preview
     * @return void
     * @throws LocalizedException
     */
    private function apply(int $categoryId, array $add, array $remove): void
    {
        $add = array_map('intval', $add);
        $ids = array_values(array_unique(array_merge($add, array_map('intval', array_keys($remove)))));
        sort($ids);
        $this->resource->beginTransaction();
        try {
            $current = $this->positions->forProducts($ids, true);
            $changed = [];
            foreach ($remove as $id => $position) {
                if (($current[(int)$id][$categoryId] ?? null) !== (int)$position) {
                    $changed[] = (int)$id;
                }
            }
            if ($changed) {
                throw new LocalizedException(__(
                    'Products changed after the preview, so this category was not updated: #%1',
                    implode(', #', $changed)
                ));
            }
            /** @var Category $category */
            $category = $this->repository->get($categoryId, 0);
            $products = $category->getProductsPosition();
            foreach ($add as $id) {
                $products[$id] ??= 0;
            }
            foreach (array_keys($remove) as $id) {
                unset($products[(int)$id]);
            }
            $category->setPostedProducts($products);
            $this->resource->save($category);
            $this->resource->commit();
        } catch (\Throwable $exception) {
            $this->resource->rollBack();
            throw $exception;
        }
    }

    /**
     * Log the exception class only; messages can echo product data.
     *
     * @param \Throwable $exception
     * @param array $data
     * @return void
     */
    private function log(\Throwable $exception, array $data): void
    {
        $this->logger->error('Bulk category assignment failed.', [
            'category_id' => $data['category_id'] ?? null,
            'exception_type' => $exception::class
        ]);
    }
}
