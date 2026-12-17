<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminBulkEdit\Plugin;

use Magento\Catalog\Ui\Component\Product\MassAction;
use Magento\Framework\AuthorizationInterface;

/**
 * Follow the product grid's existing mass attribute permissions.
 */
class ProductMassAction
{
    /**
     * @param AuthorizationInterface $authorization
     */
    public function __construct(private readonly AuthorizationInterface $authorization)
    {
    }

    /**
     * Only enhance the native product menu, after all listing XML has been merged.
     *
     * @param MassAction $subject
     * @return void
     */
    public function beforePrepare(MassAction $subject): void
    {
        $actions = $subject->getData('mageosBulkActions');
        $config = $subject->getConfiguration();
        if (!$actions || ($config['component'] ?? null) !== 'Magento_Ui/js/grid/tree-massactions') {
            return;
        }

        foreach ($actions as $type => $action) {
            if ($subject->isActionAllowed($type)) {
                $config['mageosBulkActions'][] = ['type' => $type] + $action;
            }
        }
        if (!empty($config['mageosBulkActions'])) {
            $config['component'] = 'MageOS_AdminBulkEdit/js/grid/bulk-actions';
            $subject->setData('config', $config);
        }
    }

    /**
     * Show the additional option only when Update Attributes is available.
     *
     * @param MassAction $subject
     * @param bool $allowed
     * @param string $actionType
     * @return bool
     */
    public function afterIsActionAllowed(MassAction $subject, bool $allowed, string $actionType): bool
    {
        if (!$allowed || !in_array($actionType, ['mageos_bulk_edit', 'mageos_bulk_categories'], true)) {
            return $allowed;
        }
        return $subject->isActionAllowed('attributes')
            && ($actionType !== 'mageos_bulk_categories'
                || $this->authorization->isAllowed('Magento_Catalog::categories'));
    }
}
