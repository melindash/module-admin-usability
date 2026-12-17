<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminQuickLook\Test\Unit\Model;

use Magento\Catalog\Api\CategoryLinkManagementInterface;
use Magento\Catalog\Model\Product;
use Magento\Framework\App\ResourceConnection;
use Magento\Framework\AuthorizationInterface;
use Magento\Framework\DB\Adapter\AdapterInterface;
use Magento\Framework\Exception\LocalizedException;
use MageOS\AdminCatalog\Model\Category\AssignmentChanges;
use MageOS\AdminCatalog\Model\Category\AssignmentPositions;
use MageOS\AdminCatalog\Model\Category\NavigationSearch;
use MageOS\AdminQuickLook\Model\ProductCategories;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class ProductCategoriesTest extends TestCase
{
    /** @var int[] */
    private array $ids = [8, 4, 26];

    /** @var int */
    private int $position = 10;

    /** @var Product */
    private Product $product;

    /** @var CategoryLinkManagementInterface */
    private CategoryLinkManagementInterface $links;

    /** @var AdapterInterface */
    private AdapterInterface $connection;

    /** @var ProductCategories */
    private ProductCategories $editor;

    protected function setUp(): void
    {
        $this->product = $this->createStub(Product::class);
        $this->product->method('getId')->willReturn(7);
        $this->product->method('getSku')->willReturn('ITEM-1');
        $this->product->method('getStoreIds')->willReturn([2]);
        $this->links = $this->createMock(CategoryLinkManagementInterface::class);
        $this->connection = $this->createMock(AdapterInterface::class);
        $resources = $this->createStub(ResourceConnection::class);
        $resources->method('getConnection')->willReturn($this->connection);
        $auth = $this->createStub(AuthorizationInterface::class);
        $auth->method('isAllowed')->willReturn(true);
        $search = $this->createStub(NavigationSearch::class);
        $search->method('byIds')->willReturnCallback(static function ($ids, $store) {
            self::assertSame(2, $store);
            return array_map(static fn ($id) => ['id' => $id], array_intersect($ids, [4, 5, 8]));
        });
        $positions = $this->createStub(AssignmentPositions::class);
        $positions->method('forProducts')->willReturnCallback(
            fn () => [7 => array_fill_keys($this->ids, $this->position)]
        );
        $this->editor = new ProductCategories(
            $auth,
            $search,
            $this->links,
            $resources,
            new AssignmentChanges(),
            $positions
        );
    }

    public function testMixedEditPreservesLinksOutsideTheSelectedTree(): void
    {
        $snapshot = $this->editor->load($this->product, 2);
        self::assertSame([8, 4], array_column($snapshot['items'], 'id'));
        $this->ids = [4, 8, 26];
        $this->connection->expects(self::once())->method('beginTransaction');
        $this->connection->expects(self::once())->method('commit');
        $this->links->expects(self::once())->method('assignProductToCategories')
            ->with('ITEM-1', [8, 26, 5])->willReturn(true);
        $attributesSaved = false;
        $this->editor->save(
            $this->product,
            2,
            ['add' => ['5'], 'remove' => ['4']],
            $snapshot['revision'],
            static function () use (&$attributesSaved) {
                $attributesSaved = true;
            }
        );
        self::assertTrue($attributesSaved);
    }

    public function testReorderedProductBlocksCategoryAndAttributeChanges(): void
    {
        $snapshot = $this->editor->load($this->product, 2);
        $this->position++;
        $this->connection->expects(self::once())->method('rollBack');
        $this->links->expects(self::never())->method('assignProductToCategories');
        $this->expectException(LocalizedException::class);
        $this->editor->save(
            $this->product,
            2,
            ['remove' => [4]],
            $snapshot['revision'],
            static fn () => self::fail('Unexpected attribute write')
        );
    }

    public function testAttributeFailureRollsBackCategoryChanges(): void
    {
        $this->ids = [4];
        $snapshot = $this->editor->load($this->product, 2);
        $this->connection->expects(self::once())->method('rollBack');
        $this->connection->expects(self::never())->method('commit');
        $this->links->expects(self::once())->method('assignProductToCategories')
            ->with('ITEM-1', [])->willReturn(true);
        $this->expectException(\RuntimeException::class);
        $this->editor->save(
            $this->product,
            2,
            ['remove' => ['4']],
            $snapshot['revision'],
            static fn () => throw new \RuntimeException('Attribute update failed')
        );
    }

    #[DataProvider('rejected')]
    public function testInvalidOrStaleDraftDoesNotWrite(mixed $draft, bool $conflict = false): void
    {
        $revision = $this->editor->load($this->product, 2)['revision'];
        if ($conflict) {
            $this->ids[] = 38;
        }
        $this->connection->expects(self::never())->method('commit');
        $this->links->expects(self::never())->method('assignProductToCategories');
        $this->expectException(LocalizedException::class);
        $this->editor->save($this->product, 2, $draft, $revision, static fn () => self::fail('Unexpected write'));
    }

    public static function rejected(): array
    {
        return [
            'other tree' => [['remove' => ['26']]],
            'nonexistent category' => [['add' => ['99']]],
            'already linked' => [['add' => ['4']]],
            'not linked' => [['remove' => ['5']]],
            'duplicate' => [['add' => ['5', '5']]],
            'root' => [['add' => ['1']]],
            'mixed operations' => [['add' => ['5'], 'remove' => ['5']]],
            'wrong shape' => [['add' => '5']],
            'invalid id' => [['add' => ['5foo']]],
            'missing draft' => [null],
            'stale' => [['add' => ['5']], true]
        ];
    }

    public function testPermissionIsRequiredForReadingAndSaving(): void
    {
        $this->connection->expects(self::never())->method('beginTransaction');
        $this->links->expects(self::never())->method('assignProductToCategories');
        $auth = $this->createMock(AuthorizationInterface::class);
        $auth->expects(self::exactly(2))->method('isAllowed')->with('Magento_Catalog::categories')->willReturn(false);
        $editor = new ProductCategories(
            $auth,
            $this->createStub(NavigationSearch::class),
            $this->links,
            $this->createStub(ResourceConnection::class),
            new AssignmentChanges(),
            $this->createStub(AssignmentPositions::class)
        );
        try {
            $editor->load($this->product, 2);
            self::fail('Unexpected category access');
        } catch (LocalizedException $e) {
            self::assertStringContainsString('cannot edit', $e->getMessage());
        }
        $this->expectException(LocalizedException::class);
        $editor->save($this->product, 2, ['add' => [5]], '', static fn () => self::fail('Unexpected write'));
    }
}
