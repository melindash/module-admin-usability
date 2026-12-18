<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminCategories\Plugin;

use MageOS\AdminCategories\ViewModel\RecentCategories;
use Magento\Backend\Model\Session;
use Magento\Catalog\Controller\Adminhtml\Category\Edit;
use Magento\Framework\Controller\Result\JsonFactory;
use Magento\Framework\Controller\ResultInterface;
use Magento\Framework\View\Result\Page;

/** Use the original category controller and layout for in-place editor requests. */
class CategoryEditor
{
    /**
     * @param JsonFactory $jsonFactory
     * @param RecentCategories $recent
     * @param Session $session
     */
    public function __construct(
        private readonly JsonFactory $jsonFactory,
        private readonly RecentCategories $recent,
        private readonly Session $session
    ) {
    }

    /**
     * Keep normal layout and redirect handling intact for full page requests.
     *
     * @param Edit $subject
     * @param callable $proceed
     * @return ResultInterface
     */
    public function aroundExecute(Edit $subject, callable $proceed): ResultInterface
    {
        if ($subject->getRequest()->getHeader('X-Category-Editor') !== '1') {
            return $proceed();
        }

        // A failed save belongs to its full-page redirect, never to another category.
        $draft = $this->session->getData('category_data', true);
        try {
            $page = $proceed();
        } finally {
            if ($draft !== null) {
                $this->session->setData('category_data', $draft);
            }
        }
        if (!$page instanceof Page) {
            return $page;
        }
        $layout = $page->getLayout();
        $form = $layout->renderElement('category_form');
        $tree = $layout->getBlock('category.tree');
        $toolbar = $layout->getBlock('page.actions.toolbar');
        $edit = $layout->getBlock('category.edit');
        if (!$tree || !$form || !$toolbar || !$edit) {
            return $this->jsonFactory->create()->setHttpResponseCode(409)->setData(['error' => true]);
        }
        $category = $tree->getCategory();
        $title = $category->getName() . ' (ID: ' . $category->getId() . ')';
        $recent = [];
        foreach ($this->recent->getRecentCategories($tree) as $id => $name) {
            $recent[] = ['id' => $id, 'name' => $name];
        }

        return $this->jsonFactory->create()->setData([
            'id' => (int)$category->getId(),
            'store' => (int)$category->getStoreId(),
            'path' => $category->getPathIds(),
            'title' => $title,
            'form' => $form,
            'actions' => $toolbar->getChildHtml(),
            'switcher' => $layout->renderElement('category.store.switcher'),
            'refreshUrl' => $edit->getRefreshPathUrl(),
            'canAdd' => $tree->canAddSubCategory(),
            'recent' => $recent
        ]);
    }
}
