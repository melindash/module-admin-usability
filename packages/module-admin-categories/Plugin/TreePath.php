<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminCategories\Plugin;

use Magento\Catalog\Model\ResourceModel\Category\Tree;
use Magento\Framework\App\Request\Http;

/** Avoid loading ancestor children twice on the category editor. */
class TreePath
{
    /**
     * @param Http $request
     */
    public function __construct(private readonly Http $request)
    {
    }

    /**
     * Keep deep branch loading intact outside the editor and beyond the loaded depth.
     *
     * @param Tree $subject
     * @param callable $proceed
     * @param mixed $category
     * @param mixed $rootNode
     * @return void
     */
    public function aroundLoadEnsuredNodes(Tree $subject, callable $proceed, $category, $rootNode): void
    {
        if ($this->request->getFullActionName() === 'catalog_category_edit') {
            $node = $subject->getNodeById($category->getId());
            if ($node && ($node->hasChildren() || !$node->getChildrenCount())) {
                return;
            }
        }
        $proceed($category, $rootNode);
    }
}
