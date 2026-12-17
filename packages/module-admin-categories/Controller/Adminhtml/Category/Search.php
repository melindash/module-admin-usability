<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminCategories\Controller\Adminhtml\Category;

use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use MageOS\AdminCatalog\Model\Category\NavigationSearch;
use Magento\Framework\App\Action\HttpPostActionInterface;
use Magento\Framework\Controller\Result\Json;
use Magento\Framework\Controller\Result\JsonFactory;

/**
 * Search for an editable category in the current store view.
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
    public function execute(): Json
    {
        $query = $this->getRequest()->getPostValue('q');
        return $this->jsonFactory->create()->setData($this->search->search(
            is_string($query) ? $query : '',
            (int)$this->getRequest()->getPostValue('store')
        ));
    }
}
