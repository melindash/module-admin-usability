<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminCatalog\Test\Unit\Model\Category;

use Magento\Framework\Exception\LocalizedException;
use MageOS\AdminCatalog\Model\Category\AssignmentChanges;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class AssignmentChangesTest extends TestCase
{
    public function testNormalizesPostedIdsAndPreservesOperationOrder(): void
    {
        $parser = new AssignmentChanges();

        self::assertSame([[8, 4], [5]], $parser->parseDraft(['remove' => ['5'], 'add' => ['8', 4]]));
        self::assertSame([[], [7]], $parser->parseDraft(['remove' => [7]]));
        self::assertSame([[2], []], $parser->parseDraft(['add' => ['2']]));
        self::assertCount(20, array_merge(...$parser->parseDraft(['add' => range(2, 11), 'remove' => range(12, 21)])));
    }

    #[DataProvider('invalidChanges')]
    public function testRejectsInvalidAssignmentChanges(array $changes): void
    {
        $this->expectException(LocalizedException::class);
        (new AssignmentChanges())->parseDraft($changes);
    }

    public static function invalidChanges(): array
    {
        return [
            'empty' => [[]],
            'unknown operation' => [['add' => [4], 'replace' => [8]]],
            'duplicate' => [['add' => ['4', 4]]],
            'overlap' => [['add' => [4], 'remove' => ['4']]],
            'non-list' => [['remove' => ['category' => 5]]],
            'root' => [['remove' => ['1']]],
            'malformed ID' => [['add' => ['3abc']]],
            'over the limit' => [['add' => range(2, 12), 'remove' => range(13, 22)]]
        ];
    }
}
