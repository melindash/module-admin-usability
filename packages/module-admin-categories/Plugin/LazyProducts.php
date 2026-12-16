<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminCategories\Plugin;

use Magento\Catalog\Block\Adminhtml\Category\AssignProducts;

/** Defer only the original assignment block on existing category edit pages. */
class LazyProducts
{
    /**
     * Leave custom templates and the assignment endpoint untouched.
     *
     * @param AssignProducts $subject
     * @return void
     */
    public function beforeToHtml(AssignProducts $subject): void
    {
        if ($subject->getRequest()->getFullActionName() === 'catalog_category_edit'
            && $subject->getTemplate() === 'Magento_Catalog::catalog/category/edit/assign_products.phtml'
            && $subject->getCategory()?->getId()
        ) {
            $subject->setTemplate('MageOS_AdminCategories::category/products.phtml');
        }
    }
}
