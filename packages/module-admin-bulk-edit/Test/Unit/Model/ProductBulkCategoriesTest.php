<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminBulkEdit\Test\Unit\Model;

use Magento\Backend\Model\Auth\Session;
use Magento\Catalog\Api\CategoryRepositoryInterface;
use Magento\Catalog\Model\Category;
use Magento\Catalog\Model\Product;
use Magento\Catalog\Model\ResourceModel\Category as CategoryResource;
use Magento\Catalog\Model\ResourceModel\Product\Collection;
use Magento\Catalog\Model\ResourceModel\Product\CollectionFactory;
use Magento\Framework\DataObject;
use Magento\Framework\Exception\LocalizedException;
use MageOS\AdminCatalog\Model\Category\AssignmentChanges;
use MageOS\AdminCatalog\Model\Category\AssignmentPositions;
use MageOS\AdminCatalog\Model\Category\NavigationSearch;
use MageOS\AdminBulkEdit\Model\ProductBulkCategories;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class ProductBulkCategoriesTest extends TestCase
{
    /** @var array<int, int[]> */
    private array $links = [1 => [5, 99], 2 => [4], 3 => [5], 6 => []];

    /** @var int */
    private int $position = 10;

    /** @var array<int, string> */
    private array $names = [4 => 'Boots', 5 => 'Bags'];

    /** @var CategoryResource */
    private CategoryResource $resource;

    /** @var ProductBulkCategories */
    private ProductBulkCategories $editor;

    /** @var Session */
    private Session $session;

    protected function setUp(): void
    {
        $collection = $this->createStub(Collection::class);
        $collection->method('getItems')->willReturnCallback(function () {
            $products = [];
            foreach (array_keys($this->links) as $id) {
                $product = $this->createStub(Product::class);
                $product->method('getSku')->willReturn('SKU' . $id);
                $product->method('getName')->willReturn('Item ' . $id);
                $product->method('isLockedAttribute')->willReturn($id === 3);
                $products[$id] = $product;
            }
            return $products;
        });
        $factory = $this->createStub(CollectionFactory::class);
        $factory->method('create')->willReturn($collection);
        $search = $this->createStub(NavigationSearch::class);
        $search->method('byIds')->willReturnCallback(function ($ids, $store) {
            self::assertSame(2, $store);
            $items = [];
            foreach (array_intersect($ids, array_keys($this->names)) as $id) {
                $items[] = ['id' => $id, 'name' => $this->names[$id], 'path' => 'Root'];
            }
            return $items;
        });
        $this->session = new class extends Session {
            public function __construct()
            {
                $this->storage = new DataObject();
            }
        };
        $this->resource = $this->createMock(CategoryResource::class);
        $repository = $this->createStub(CategoryRepositoryInterface::class);
        $repository->method('get')->willReturnCallback(function ($id, $store) {
            self::assertSame(0, $store);
            $category = $this->createPartialMock(Category::class, ['getProductsPosition']);
            $category->expects(self::once())->method('getProductsPosition')
                ->willReturn($id === 4 ? [2 => 42, 8 => 51] : [1 => 10, 3 => 15, 8 => 34]);
            return $category;
        });
        $positions = $this->createStub(AssignmentPositions::class);
        $positions->method('forProducts')->willReturnCallback(function ($ids) {
            $result = [];
            foreach ($ids as $id) {
                $result[$id] = array_fill_keys($this->links[$id] ?? [], $this->position);
            }
            return $result;
        });
        $this->editor = new ProductBulkCategories(
            $factory,
            $search,
            new AssignmentChanges(),
            $this->session,
            $repository,
            $this->resource,
            $positions
        );
    }

    private function preview(): array
    {
        $ids = array_keys($this->links);
        $revision = $this->editor->load($ids, 2)['revision'];
        return $this->editor->preview($ids, 2, ['add' => ['4'], 'remove' => ['5']], $revision);
    }

    public function testPartialCountsAndPerProductDifferences(): void
    {
        $this->resource->expects(self::never())->method('save');
        $data = $this->editor->load(array_keys($this->links), 2);
        self::assertSame([5 => 2, 4 => 1], array_column($data['items'], 'count', 'id'));
        $preview = $this->preview();
        self::assertSame(['id' => 4, 'name' => 'Boots', 'path' => 'Root'], $preview['categories'][4]);
        $rows = $preview['rows'];
        self::assertSame([4], $rows[0]['add']);
        self::assertSame([5], $rows[0]['remove']);
        self::assertSame('No change', $rows[1]['reason']);
        self::assertSame('Locked', $rows[2]['reason']);
        self::assertSame([], $rows[2]['remove']);
        self::assertSame([], $rows[3]['remove']);
    }

    public function testSaveOncePerCategoryKeepsPositionsAndConsumesToken(): void
    {
        $token = $this->preview()['token'];
        $this->resource->expects(self::once())->method('beginTransaction');
        $this->resource->expects(self::once())->method('commit');
        $positions = [];
        $this->resource->expects(self::exactly(2))->method('save')
            ->willReturnCallback(static function ($category) use (&$positions) {
                $positions[] = $category->getPostedProducts();
            });
        self::assertSame(['updated' => 2], $this->editor->apply($token, [1, 6]));
        self::assertSame([[2 => 42, 8 => 51, 1 => 0, 6 => 0], [3 => 15, 8 => 34]], $positions);
        $this->expectException(LocalizedException::class);
        $this->editor->apply($token, [1]);
    }

    public function testReorderingAnUntouchedLinkDoesNotBlockAnAddition(): void
    {
        $revision = $this->editor->load([1], 2)['revision'];
        $token = $this->editor->preview([1], 2, ['add' => [4]], $revision)['token'];
        $this->position++;
        $this->resource->expects(self::once())->method('save')->with(self::callback(
            static fn ($category) => $category->getPostedProducts() === [2 => 42, 8 => 51, 1 => 0]
        ));
        self::assertSame(['updated' => 1], $this->editor->apply($token, [1]));
    }

    public function testOnlyCheckedRowsAreValidatedAndSaved(): void
    {
        $token = $this->preview()['token'];
        unset($this->links[1]);
        $this->resource->expects(self::once())->method('save')->with(self::callback(
            static fn ($category) => $category->getPostedProducts() === [2 => 42, 8 => 51, 6 => 0]
        ));
        self::assertSame(['updated' => 1], $this->editor->apply($token, [6]));
    }

    #[DataProvider('invalidDrafts')]
    public function testRejectInvalidProposal(array $changes, bool $replaceSelection = false): void
    {
        $this->resource->expects(self::never())->method('save');
        $revision = $this->editor->load([1, 2], 2)['revision'];
        $this->expectException(LocalizedException::class);
        $this->editor->preview($replaceSelection ? [1, 3] : [1, 2], 2, $changes, $revision);
    }

    public static function invalidDrafts(): array
    {
        return [
            'other tree' => [['remove' => [99]]],
            'overlap' => [['add' => [4], 'remove' => [4]]],
            'empty' => [[]],
            'replace' => [['replace' => [5]]],
            'different products' => [['add' => [4]], true]
        ];
    }

    #[DataProvider('conflicts')]
    public function testRejectChangedOrUnreviewedRows(string $conflict): void
    {
        $token = $this->preview()['token'];
        $ids = [1, 6];
        switch ($conflict) {
            case 'locked':
                $ids[] = 3;
                break;
            case 'unchanged':
                $ids[] = 2;
                break;
            case 'reordered':
                $this->position++;
                break;
            case 'stale':
                $this->links[6][] = 99;
                break;
            case 'renamed':
                $this->names[4] = 'Boots 2';
                break;
            case 'deleted':
                unset($this->names[4]);
                break;
            case 'expired':
                $draft = $this->session->getData('mageos_category_bulk_preview');
                $draft['expires'] = time() - 1;
                $this->session->setData('mageos_category_bulk_preview', $draft);
                break;
            case 'replaced':
                $this->preview();
                break;
        }
        $this->resource->expects(self::never())->method('save');
        $this->expectException(LocalizedException::class);
        $this->editor->apply($token, $ids);
    }

    public static function conflicts(): array
    {
        return [
            ['locked'], ['unchanged'], ['reordered'], ['stale'], ['renamed'], ['deleted'], ['expired'], ['replaced']
        ];
    }

    public function testFailureRollsBackBatch(): void
    {
        $token = $this->preview()['token'];
        $this->resource->expects(self::once())->method('save')->willThrowException(new \RuntimeException());
        $this->resource->expects(self::once())->method('rollBack');
        $this->resource->expects(self::never())->method('commit');
        $this->expectException(\RuntimeException::class);
        $this->editor->apply($token, [1]);
    }
}
