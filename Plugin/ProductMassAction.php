<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminUsability\Plugin;

use Magento\Catalog\Ui\Component\Product\MassAction;

/**
 * Follow the product grid's existing mass attribute permissions.
 */
class ProductMassAction
{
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
        return $allowed && ($actionType !== 'mageos_bulk_edit' || $subject->isActionAllowed('attributes'));
    }
}
