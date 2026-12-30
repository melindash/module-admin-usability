<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminBulkEdit\Controller\Adminhtml\Category;

use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use MageOS\AdminCatalog\Model\Category\NavigationSearch;
use Magento\Framework\App\Action\HttpPostActionInterface;
use Magento\Framework\Controller\Result\Json;
use Magento\Framework\Controller\Result\JsonFactory;
use Magento\Framework\Exception\NoSuchEntityException;

/**
 * Search the current store tree for the bulk category picker.
 */
class Search extends Action implements HttpPostActionInterface
{
    public const ADMIN_RESOURCE = 'Magento_Catalog::categories';

    /**
     * @param Context $context
     * @param JsonFactory $jsonFactory
     * @param NavigationSearch $search
     */
    public function __construct(
        Context $context,
        private readonly JsonFactory $jsonFactory,
        private readonly NavigationSearch $search
    ) {
        parent::__construct($context);
    }

    /**
     * @inheritdoc
     */
    protected function _isAllowed(): bool
    {
        return parent::_isAllowed()
            && $this->_authorization->isAllowed('Magento_Catalog::products')
            && $this->_authorization->isAllowed('Magento_Catalog::update_attributes');
    }

    /**
     * @inheritdoc
     */
    public function execute(): Json
    {
        $query = $this->getRequest()->getPostValue('q');
        $result = $this->jsonFactory->create();
        try {
            return $result->setData($this->search->search(
                is_string($query) ? $query : '',
                (int)$this->getRequest()->getPostValue('store')
            ));
        } catch (NoSuchEntityException) {
            return $result->setHttpResponseCode(400)->setData([
                'error' => true,
                'message' => __('The selected store view no longer exists. Reload the page.')
            ]);
        }
    }
}
