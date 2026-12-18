<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminGrids\Test\Unit\Plugin;

use Magento\Ui\Component\Listing\Columns\Column;
use MageOS\AdminGrids\Plugin\ActionsColumn;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class ActionsColumnTest extends TestCase
{
    private const QUICK_LOOK = 'MageOS_AdminQuickLook/js/grid/columns/quick-look';

    /**
     * @return array<string, array{0: ?string, 1: ?string, 2: ?string}>
     */
    public static function columns(): array
    {
        return [
            'core default' => ['Magento_Ui/js/grid/columns/actions', self::QUICK_LOOK, self::QUICK_LOOK],
            'definition not merged yet' => [null, self::QUICK_LOOK, self::QUICK_LOOK],
            'suite component layered' => [
                'MageOS_AdminGrids/js/grid/columns/actions', self::QUICK_LOOK, self::QUICK_LOOK
            ],
            'another extension' => ['Vendor_Grid/js/actions', self::QUICK_LOOK, 'Vendor_Grid/js/actions'],
            'grid without suite config' => ['Magento_Ui/js/grid/columns/actions', null,
                'Magento_Ui/js/grid/columns/actions'],
        ];
    }

    #[DataProvider('columns')]
    public function testOnlyReplacesCoreOrSuiteComponents(?string $current, ?string $suite, ?string $expected): void
    {
        $config = array_filter(['component' => $current, 'mageosComponent' => $suite, 'indexField' => 'id']);
        $column = (new \ReflectionClass(Column::class))->newInstanceWithoutConstructor();
        $column->setData('config', $config);

        (new ActionsColumn())->beforePrepare($column);

        self::assertSame($expected, $column->getData('config')['component'] ?? null);
        self::assertSame('id', $column->getData('config')['indexField']);
    }

    public function testColumnsWithoutConfigAreLeftAlone(): void
    {
        $column = (new \ReflectionClass(Column::class))->newInstanceWithoutConstructor();

        (new ActionsColumn())->beforePrepare($column);

        self::assertNull($column->getData('config'));
    }
}
