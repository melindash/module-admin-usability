<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminCategories\Plugin;

use Magento\Catalog\Block\Adminhtml\Category\AbstractCategory;
use Magento\Catalog\Model\Category;

/** Use the existing category path when deciding whether to show the save action. */
class StoreRoot
{
    /**
     * Delegate new category checks to the core block.
     *
     * @param AbstractCategory $subject
     * @param callable $proceed
     * @return bool
     */
    public function aroundHasStoreRootCategory(AbstractCategory $subject, callable $proceed): bool
    {
        $category = $subject->getCategory();
        if (!$category || !$category->getId()) {
            return $proceed();
        }
        $store = $subject->getStore();
        $rootId = $store->getId() ? $store->getRootCategoryId() : Category::TREE_ROOT_ID;
        return in_array($rootId, $category->getPathIds());
    }
}
