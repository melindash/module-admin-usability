<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminCategories\ViewModel;

use Magento\Backend\Model\Auth\Session;
use Magento\Catalog\Block\Adminhtml\Category\Tree;
use Magento\Catalog\Model\Category;
use Magento\Catalog\Model\ResourceModel\Category\CollectionFactory;
use Magento\Framework\View\Element\Block\ArgumentInterface;

/** Share store-scoped recent links between full and partial category renders. */
class RecentCategories implements ArgumentInterface
{
    /**
     * @param Session $session
     * @param CollectionFactory $collections
     */
    public function __construct(
        private readonly Session $session,
        private readonly CollectionFactory $collections
    ) {
    }

    /**
     * Remember the last four editor IDs per store view in this admin session.
     *
     * Resolve labels from the loaded tree, fetching only missing deep categories.
     *
     * @param Tree $tree
     * @return array<int, string>
     */
    public function getRecentCategories(Tree $tree): array
    {
        $store = $tree->getStore();
        $key = 'recent_categories_' . (int)$store->getId();
        $current = (int)$tree->getCategoryId();
        $recent = array_diff((array)$this->session->getData($key), [$current]);
        $recent = array_slice($recent, 0, 3);
        $loaded = $tree->getCategoryCollection();
        $categories = $loaded->isLoaded() ? $loaded->getItems() : [];
        $missing = array_values(array_filter($recent, static fn ($id) => !isset($categories[$id])));
        if ($missing) {
            $collection = $this->collections->create();
            $collection->setStoreId($store->getId());
            $collection->addIdFilter($missing);
            $collection->addAttributeToSelect('name');
            $categories = $collection->getItems() + $categories;
        }

        $links = [];
        foreach ($recent as $id) {
            if (isset($categories[$id])
                && (!$store->getId() || in_array($store->getRootCategoryId(), $categories[$id]->getPathIds()))
            ) {
                $links[$id] = (string)$categories[$id]->getName();
            }
        }
        $ids = array_keys($links);
        if ($current > Category::TREE_ROOT_ID) {
            array_unshift($ids, $current);
        }
        $this->session->setData($key, $ids);
        return $links;
    }
}
