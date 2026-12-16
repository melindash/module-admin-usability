<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminCategories\Controller\Adminhtml\Category;

use Magento\Backend\App\Action\Context;
use Magento\Backend\Model\Auth\Session;
use Magento\Catalog\Block\Adminhtml\Category\AssignProducts;
use Magento\Catalog\Controller\Adminhtml\Category;
use Magento\Cms\Model\Wysiwyg\Config;
use Magento\Framework\App\Action\HttpGetActionInterface;
use Magento\Framework\Controller\Result\Json;
use Magento\Framework\Controller\ResultFactory;
use Magento\Framework\Registry;
use Magento\Framework\View\LayoutFactory;
use Magento\Store\Model\StoreManagerInterface;

/**
 * Render the initial assignment grid only when the editor opens Products in Category.
 */
class Products extends Category implements HttpGetActionInterface
{
    /**
     * @param Context $context
     * @param LayoutFactory $layoutFactory
     * @param StoreManagerInterface $storeManager
     * @param Registry $registry
     * @param Config $wysiwyg
     * @param Session $authSession
     */
    public function __construct(
        Context $context,
        private readonly LayoutFactory $layoutFactory,
        StoreManagerInterface $storeManager,
        Registry $registry,
        Config $wysiwyg,
        Session $authSession
    ) {
        parent::__construct($context, null, $storeManager, $registry, $wysiwyg, $authSession);
    }

    /**
     * @inheritdoc
     */
    public function execute(): Json
    {
        /** @var Json $result */
        $result = $this->resultFactory->create(ResultFactory::TYPE_JSON);
        $category = $this->_initCategory();
        if (!$category || !$category->getId()) {
            return $result->setHttpResponseCode(404)->setData(['error' => true]);
        }

        $block = $this->layoutFactory->create()->createBlock(AssignProducts::class);
        return $result->setData(['html' => $block->toHtml()]);
    }
}
