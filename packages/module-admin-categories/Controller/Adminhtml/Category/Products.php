<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);
namespace MageOS\AdminCategories\Controller\Adminhtml\Category;

use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Catalog\Api\CategoryRepositoryInterface;
use Magento\Catalog\Block\Adminhtml\Category\AssignProducts;
use Magento\Framework\App\Action\HttpGetActionInterface;
use Magento\Framework\Controller\Result\Json;
use Magento\Framework\Controller\ResultFactory;
use Magento\Framework\Exception\NoSuchEntityException;
use Magento\Framework\Registry;
use Magento\Framework\View\LayoutFactory;
use Magento\Store\Model\StoreManagerInterface;

/**
 * Render the initial assignment grid only when the editor opens Products in Category.
 */
class Products extends Action implements HttpGetActionInterface
{
    public const ADMIN_RESOURCE = 'Magento_Catalog::categories';

    /**
     * @param Context $context
     * @param LayoutFactory $layoutFactory
     * @param CategoryRepositoryInterface $categories
     * @param StoreManagerInterface $storeManager
     * @param Registry $registry
     */
    public function __construct(
        Context $context,
        private readonly LayoutFactory $layoutFactory,
        private readonly CategoryRepositoryInterface $categories,
        private readonly StoreManagerInterface $storeManager,
        private readonly Registry $registry
    ) {
        parent::__construct($context);
    }

    /**
     * @inheritdoc
     */
    public function execute(): Json
    {
        /** @var Json $result */
        $result = $this->resultFactory->create(ResultFactory::TYPE_JSON);
        $id = (int)$this->getRequest()->getParam('id');
        $store = (int)$this->getRequest()->getParam('store');
        $category = $root = null;
        try {
            $category = $id ? $this->categories->get($id, $store) : null;
            $root = $store ? (int)$this->storeManager->getStore($store)->getRootCategoryId() : null;
        } catch (NoSuchEntityException) {
            $category = null;
        }
        if (!$category || ($root !== null && !in_array($root, array_map('intval', $category->getPathIds()), true))) {
            return $result->setHttpResponseCode(404)->setData(['error' => true]);
        }

        // The core assignment block reads the category from the registry.
        $this->registry->unregister('category');
        $this->registry->unregister('current_category');
        $this->registry->register('category', $category);
        $this->registry->register('current_category', $category);
        $block = $this->layoutFactory->create()->createBlock(AssignProducts::class);
        return $result->setData(['html' => $block->toHtml()]);
    }
}
