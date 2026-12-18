<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminExperience\Test\Integration\Full;

use Magento\AsynchronousOperations\Api\Data\OperationInterface;
use Magento\AsynchronousOperations\Model\ResourceModel\Operation\Collection as OperationCollection;
use Magento\Catalog\Api\ProductRepositoryInterface;
use Magento\Catalog\Model\Product\Action;
use Magento\Catalog\Model\Product\Attribute\Source\Status;
use Magento\Catalog\Test\Fixture\AssignCategories;
use Magento\Catalog\Test\Fixture\Category;
use Magento\Catalog\Test\Fixture\Product;
use Magento\Framework\App\ResourceConnection;
use Magento\Framework\Exception\LocalizedException;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\DataFixture;
use Magento\TestFramework\Fixture\DataFixtureStorageManager;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\TestCase\AbstractBackendController;
use MageOS\AdminBulkEdit\Model\CategoryAssignment\Consumer;
use MageOS\AdminBulkEdit\Model\CategoryAssignment\Scheduler;
use MageOS\AdminBulkEdit\Model\ProductBulkCategories;
use MageOS\AdminBulkEdit\Model\ProductBulkEdit;
use MageOS\AdminQuickLook\Model\ProductCategories;

#[AppArea('adminhtml')]
#[DbIsolation(true)]
class CatalogWriteTest extends AbstractBackendController
{
    /** @var string */
    protected $resource = 'Magento_Catalog::update_attributes';

    /** @var string */
    protected $uri = 'backend/adminbulkedit/product/bulkEdit';

    /** @var string */
    protected $httpMethod = 'POST';

    #[DataFixture(Product::class, as: 'first')]
    #[DataFixture(Product::class, as: 'second')]
    public function testGridPreviewOnlyAppliesCheckedRowsAndCannotBeReplayed(): void
    {
        $fixtures = DataFixtureStorageManager::getStorage();
        $first = (int)$fixtures->get('first')->getId();
        $second = (int)$fixtures->get('second')->getId();
        $this->getRequest()->setMethod('POST')->setPostValue([
            'operation' => 'preview',
            'namespace' => 'product_listing',
            'selected' => [$first, $second],
            'count' => 2,
            'field' => 'status',
            'value' => (string)Status::STATUS_DISABLED,
        ]);
        $this->dispatch($this->uri);
        $preview = json_decode($this->getResponse()->getBody(), true, flags: JSON_THROW_ON_ERROR);
        self::assertFalse($preview['error'], $preview['message'] ?? '');
        self::assertSame([$first, $second], array_column($preview['rows'], 'id'));
        self::assertSame(Status::STATUS_ENABLED, $this->productStatus($first));
        self::assertSame(Status::STATUS_ENABLED, $this->productStatus($second));

        $editor = $this->_objectManager->get(ProductBulkEdit::class);
        self::assertSame(1, $editor->apply($preview['token'], [$first])['updated']);
        self::assertSame(Status::STATUS_DISABLED, $this->productStatus($first));
        self::assertSame(Status::STATUS_ENABLED, $this->productStatus($second));

        $this->expectException(LocalizedException::class);
        $this->expectExceptionMessage('preview has expired');
        $editor->apply($preview['token'], [$second]);
    }

    #[DataFixture(Product::class, as: 'first')]
    #[DataFixture(Product::class, as: 'second')]
    public function testStalePreviewLeavesEveryOtherProductUntouched(): void
    {
        $fixtures = DataFixtureStorageManager::getStorage();
        $first = (int)$fixtures->get('first')->getId();
        $second = (int)$fixtures->get('second')->getId();
        $editor = $this->_objectManager->get(ProductBulkEdit::class);
        $preview = $editor->preview([$first, $second], 0, 'status', (string)Status::STATUS_DISABLED);
        $this->_objectManager->get(Action::class)
            ->updateAttributes([$second], ['status' => Status::STATUS_DISABLED], 0);

        try {
            $editor->apply($preview['token'], [$first, $second]);
            self::fail('Bulk Edit accepted a stale preview');
        } catch (LocalizedException $error) {
            self::assertStringContainsString('Nothing was saved', $error->getMessage());
        }
        self::assertSame(Status::STATUS_ENABLED, $this->productStatus($first));
        self::assertSame(Status::STATUS_DISABLED, $this->productStatus($second));
    }

    private function productStatus(int $id): int
    {
        $repository = $this->_objectManager->get(ProductRepositoryInterface::class);
        return (int)$repository->getById($id, true, 0, true)->getStatus();
    }

    #[DataFixture(Product::class, as: 'product')]
    #[DataFixture(Category::class, as: 'category')]
    #[DataFixture(AssignCategories::class, ['product' => '$product$', 'categories' => ['$category$']])]
    public function testQuickLookPreservesReorderedCategoryLinks(): void
    {
        $fixtures = DataFixtureStorageManager::getStorage();
        $product = $fixtures->get('product');
        $categoryId = (int)$fixtures->get('category')->getId();
        $quick = $this->_objectManager->get(ProductCategories::class);
        $revision = $quick->load($product, 0)['revision'];
        $changes = ['remove' => [$categoryId]];
        $this->reorderAndCheck(
            (int)$product->getId(),
            $categoryId,
            'Category assignments changed',
            static fn () => $quick->save(
                $product,
                0,
                $changes,
                $revision,
                static fn () => self::fail('Unexpected attribute save')
            )
        );
    }

    #[DataFixture(Product::class, as: 'product')]
    #[DataFixture(Category::class, as: 'category')]
    #[DataFixture(AssignCategories::class, ['product' => '$product$', 'categories' => ['$category$']])]
    public function testBulkEditPreservesReorderedCategoryLinks(): void
    {
        $fixtures = DataFixtureStorageManager::getStorage();
        $ids = [(int)$fixtures->get('product')->getId()];
        $categoryId = (int)$fixtures->get('category')->getId();
        $changes = ['remove' => [$categoryId]];
        $bulk = $this->_objectManager->get(ProductBulkCategories::class);
        $preview = $bulk->preview($ids, 0, $changes, $bulk->load($ids, 0)['revision']);
        self::assertSame([$categoryId], $preview['rows'][0]['remove']);

        $this->reorderAndCheck(
            $ids[0],
            $categoryId,
            'Nothing was saved',
            static fn () => $bulk->apply($preview['token'], $ids)
        );
    }

    private function reorderAndCheck(
        int $productId,
        int $categoryId,
        string $expectedError,
        callable $attemptRemoval
    ): void {
        // Simulate another editor changing only the sort position after the preview.
        $resource = $this->_objectManager->get(ResourceConnection::class);
        $db = $resource->getConnection();
        $table = $resource->getTableName('catalog_category_product');
        $where = ['category_id = ?' => $categoryId, 'product_id = ?' => $productId];
        self::assertSame(1, $db->update($table, ['position' => 17], $where));
        try {
            $attemptRemoval();
            self::fail('A stale removal was accepted');
        } catch (LocalizedException $error) {
            self::assertStringContainsString($expectedError, $error->getMessage());
        }
        $select = $db->select()->from($table, 'position')
            ->where('category_id = ?', $categoryId)->where('product_id = ?', $productId);
        self::assertSame(17, (int)$db->fetchOne($select));
    }

    #[DataFixture(Product::class, as: 'first')]
    #[DataFixture(Product::class, as: 'second')]
    #[DataFixture(Category::class, as: 'keep')]
    #[DataFixture(Category::class, as: 'drop')]
    #[DataFixture(AssignCategories::class, ['product' => '$first$', 'categories' => ['$drop$']])]
    public function testBulkCategoriesAreScheduledPerCategoryAndAppliedByTheConsumer(): void
    {
        [$ids, $keep, $drop, $bulk] = $this->scheduleKeepAndDrop();
        self::assertSame([], $this->linked($keep), 'Apply must not write links before the consumer runs');

        $statuses = $this->consume($bulk);

        $complete = OperationInterface::STATUS_TYPE_COMPLETE;
        self::assertSame([$keep => $complete, $drop => $complete], $statuses);
        self::assertSame($ids, $this->linked($keep));
        self::assertSame([], $this->linked($drop));
    }

    #[DataFixture(Product::class, as: 'first')]
    #[DataFixture(Product::class, as: 'second')]
    #[DataFixture(Category::class, as: 'keep')]
    #[DataFixture(Category::class, as: 'drop')]
    #[DataFixture(AssignCategories::class, ['product' => '$first$', 'categories' => ['$drop$']])]
    public function testConsumerKeepsAPositionReorderedAfterScheduling(): void
    {
        [$ids, $keep, $drop, $bulk] = $this->scheduleKeepAndDrop();
        $resource = $this->_objectManager->get(ResourceConnection::class);
        $table = $resource->getTableName('catalog_category_product');
        $resource->getConnection()->update($table, ['position' => 17], ['category_id = ?' => $drop]);

        $statuses = $this->consume($bulk);

        self::assertSame(OperationInterface::STATUS_TYPE_NOT_RETRIABLY_FAILED, $statuses[$drop]);
        self::assertSame(OperationInterface::STATUS_TYPE_COMPLETE, $statuses[$keep]);
        self::assertSame([$ids[0]], $this->linked($drop));
        self::assertSame($ids, $this->linked($keep));
    }

    /**
     * @return array{0: int[], 1: int, 2: int, 3: string}
     */
    private function scheduleKeepAndDrop(): array
    {
        $fixtures = DataFixtureStorageManager::getStorage();
        $ids = [(int)$fixtures->get('first')->getId(), (int)$fixtures->get('second')->getId()];
        sort($ids);
        $keep = (int)$fixtures->get('keep')->getId();
        $drop = (int)$fixtures->get('drop')->getId();
        $bulk = $this->_objectManager->get(ProductBulkCategories::class);
        $revision = $bulk->load($ids, 0)['revision'];
        $preview = $bulk->preview($ids, 0, ['add' => [$keep], 'remove' => [$drop]], $revision);
        $result = $bulk->apply($preview['token'], $ids);
        self::assertSame(2, $result['scheduled']);
        return [$ids, $keep, $drop, $result['bulk']];
    }

    /**
     * Run each scheduled operation through the consumer the queue would call, then read back stored statuses.
     *
     * @param string $bulk
     * @return array<int, int> Category ID => operation status
     */
    private function consume(string $bulk): array
    {
        $operations = $this->_objectManager->create(OperationCollection::class)
            ->addFieldToFilter('bulk_uuid', $bulk);
        self::assertCount(2, $operations);
        $consumer = $this->_objectManager->get(Consumer::class);
        foreach ($operations as $operation) {
            self::assertSame(Scheduler::TOPIC, $operation->getTopicName());
            $consumer->process($operation);
        }
        $statuses = [];
        $stored = $this->_objectManager->create(OperationCollection::class)->addFieldToFilter('bulk_uuid', $bulk);
        foreach ($stored as $operation) {
            $data = json_decode($operation->getSerializedData(), true, flags: JSON_THROW_ON_ERROR);
            $statuses[(int)$data['category_id']] = (int)$operation->getStatus();
        }
        ksort($statuses);
        return $statuses;
    }

    /**
     * @param int $categoryId
     * @return int[]
     */
    private function linked(int $categoryId): array
    {
        $resource = $this->_objectManager->get(ResourceConnection::class);
        $db = $resource->getConnection();
        $select = $db->select()->from($resource->getTableName('catalog_category_product'), 'product_id')
            ->where('category_id = ?', $categoryId)->order('product_id');
        return array_map('intval', $db->fetchCol($select));
    }
}
