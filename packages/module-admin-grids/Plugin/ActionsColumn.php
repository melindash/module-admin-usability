<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminGrids\Plugin;

use Magento\Ui\Component\Listing\Columns\Column;

/**
 * Applies the suite's actions column component where no other module has replaced it.
 */
class ActionsColumn
{
    /**
     * Any other component came from another extension, which keeps its column.
     */
    private const REPLACEABLE = [
        'Magento_Ui/js/grid/columns/actions',
        'MageOS_AdminGrids/js/grid/columns/actions',
    ];

    /**
     * Swap the component before the column registers its configuration.
     *
     * @param Column $subject
     * @return void
     */
    public function beforePrepare(Column $subject): void
    {
        $config = $subject->getData('config');
        if (!is_array($config) || !is_string($config['mageosComponent'] ?? null)) {
            return;
        }
        if (!in_array($config['component'] ?? self::REPLACEABLE[0], self::REPLACEABLE, true)) {
            return;
        }
        $config['component'] = $config['mageosComponent'];
        $subject->setData('config', $config);
    }
}
