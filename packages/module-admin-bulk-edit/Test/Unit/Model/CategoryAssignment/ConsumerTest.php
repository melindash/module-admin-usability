<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminBulkEdit\Test\Unit\Model\CategoryAssignment;

use Magento\AsynchronousOperations\Api\Data\OperationInterface;
use Magento\Catalog\Api\CategoryRepositoryInterface;
use Magento\Catalog\Model\Category;
use Magento\Catalog\Model\ResourceModel\Category as CategoryResource;
use Magento\Framework\DB\Adapter\LockWaitException;
use Magento\Framework\EntityManager\EntityManager;
use Magento\Framework\Exception\NoSuchEntityException;
use Magento\Framework\Serialize\Serializer\Json;
use MageOS\AdminBulkEdit\Model\CategoryAssignment\Consumer;
use MageOS\AdminCatalog\Model\Category\AssignmentPositions;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\MockObject\MockObject;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;

class ConsumerTest extends TestCase
{
    /** @var array<int, array<int, int>> Product ID => category ID => position */
    private array $links = [1 => [5 => 10], 2 => [], 3 => [5 => 30]];

    /** @var CategoryResource&MockObject */
    private CategoryResource $resource;

    /** @var CategoryRepositoryInterface&MockObject */
    private CategoryRepositoryInterface $repository;

    /** @var LoggerInterface */
    private LoggerInterface $logger;

    /** @var array<string, mixed> */
    private array $result = [];

    /** @var int[][] */
    private array $locked = [];

    protected function setUp(): void
    {
        $this->resource = $this->createMock(CategoryResource::class);
        $this->repository = $this->createMock(CategoryRepositoryInterface::class);
        $this->logger = $this->createStub(LoggerInterface::class);
    }

    private function process(array $payload): void
    {
        $positions = $this->createStub(AssignmentPositions::class);
        $positions->method('forProducts')->willReturnCallback(function (array $ids, bool $lock) {
            self::assertTrue($lock);
            $this->locked[] = $ids;
            return array_intersect_key($this->links, array_flip($ids)) + array_fill_keys($ids, []);
        });
        $entityManager = $this->createMock(EntityManager::class);
        $entityManager->expects(self::once())->method('save');
        $operation = $this->createStub(OperationInterface::class);
        $operation->method('getSerializedData')->willReturn(json_encode($payload));
        $setters = ['setStatus' => 'status', 'setErrorCode' => 'code', 'setResultMessage' => 'message'];
        foreach ($setters as $method => $key) {
            $operation->method($method)->willReturnCallback(function ($value) use ($key, $operation) {
                $this->result[$key] = $value;
                return $operation;
            });
        }
        (new Consumer(new Json(), $this->repository, $this->resource, $positions, $entityManager, $this->logger))
            ->process($operation);
    }

    private function category(array $positions): Category
    {
        $category = $this->createPartialMock(Category::class, ['getProductsPosition']);
        $category->expects(self::once())->method('getProductsPosition')->willReturn($positions);
        return $category;
    }

    public function testAppliesReviewedChangesThroughCategorySave(): void
    {
        $this->repository->expects(self::once())->method('get')->with(5, 0)
            ->willReturn($this->category([1 => 10, 3 => 30, 8 => 80]));
        $this->resource->expects(self::once())->method('beginTransaction');
        $this->resource->expects(self::once())->method('save')->with(self::callback(
            static fn (Category $category) => $category->getPostedProducts() === [3 => 30, 8 => 80, 2 => 0]
        ));
        $this->resource->expects(self::once())->method('commit');
        $this->resource->expects(self::never())->method('rollBack');

        $this->process(['category_id' => 5, 'add' => [2], 'remove' => ['1' => 10]]);

        self::assertSame([[1, 2]], $this->locked);
        self::assertSame(OperationInterface::STATUS_TYPE_COMPLETE, $this->result['status']);
        self::assertNull($this->result['message']);
    }

    public function testAddingAnAlreadyLinkedProductKeepsItsPosition(): void
    {
        $this->repository->expects(self::once())->method('get')->willReturn($this->category([1 => 10]));
        $this->resource->expects(self::once())->method('save')->with(self::callback(
            static fn (Category $category) => $category->getPostedProducts() === [1 => 10]
        ));
        $this->process(['category_id' => 5, 'add' => [1], 'remove' => []]);
        self::assertSame(OperationInterface::STATUS_TYPE_COMPLETE, $this->result['status']);
    }

    #[DataProvider('changedSincePreview')]
    public function testRemovalChangedSincePreviewFailsWithoutSaving(array $links): void
    {
        $this->links = $links + $this->links;
        $this->repository->expects(self::never())->method('get');
        $this->resource->expects(self::never())->method('save');
        $this->resource->expects(self::once())->method('rollBack');
        $this->logger = $this->createMock(LoggerInterface::class);
        $this->logger->expects(self::never())->method('error');

        $this->process(['category_id' => 5, 'add' => [2], 'remove' => ['1' => 10, '3' => 30]]);

        self::assertSame(OperationInterface::STATUS_TYPE_NOT_RETRIABLY_FAILED, $this->result['status']);
        self::assertSame(
            'Products changed after the preview, so this category was not updated: #1',
            $this->result['message']
        );
    }

    public static function changedSincePreview(): array
    {
        return ['reordered' => [[1 => [5 => 11]]], 'already removed' => [[1 => []]]];
    }

    public function testLockWaitIsRetriable(): void
    {
        $this->repository->expects(self::once())->method('get')->willReturn($this->category([]));
        $this->resource->expects(self::once())->method('save')
            ->willThrowException(new LockWaitException('Lock wait timeout'));
        $this->resource->expects(self::once())->method('rollBack');
        $this->logger = $this->createMock(LoggerInterface::class);
        $this->logger->expects(self::once())->method('error')->with(
            'Bulk category assignment failed.',
            ['category_id' => 5, 'exception_type' => LockWaitException::class]
        );

        $this->process(['category_id' => 5, 'add' => [2], 'remove' => []]);

        self::assertSame(OperationInterface::STATUS_TYPE_RETRIABLY_FAILED, $this->result['status']);
    }

    public function testDeletedCategoryIsNotRetried(): void
    {
        $this->repository->expects(self::once())->method('get')
            ->willThrowException(new NoSuchEntityException(__('No such category')));
        $this->resource->expects(self::once())->method('rollBack');

        $this->process(['category_id' => 5, 'add' => [2], 'remove' => []]);

        self::assertSame(OperationInterface::STATUS_TYPE_NOT_RETRIABLY_FAILED, $this->result['status']);
        self::assertSame('No such category', $this->result['message']);
    }

    public function testUnexpectedFailureHidesDetails(): void
    {
        $this->repository->expects(self::once())->method('get')->willReturn($this->category([]));
        $this->resource->expects(self::once())->method('save')
            ->willThrowException(new \RuntimeException('SQLSTATE secret detail'));

        $this->process(['category_id' => 5, 'add' => [2], 'remove' => []]);

        self::assertSame(OperationInterface::STATUS_TYPE_NOT_RETRIABLY_FAILED, $this->result['status']);
        self::assertSame('The category could not be updated. See the log for details.', $this->result['message']);
    }
}
