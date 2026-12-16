<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminNavigation\Controller\Adminhtml\Recent;

use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpGetActionInterface;
use Magento\Framework\Controller\Result\Json;
use Magento\Framework\Controller\Result\JsonFactory;
use MageOS\AdminNavigation\Model\RecentLinks;

/** Return only the current session's accessible editors. */
class Index extends Action implements HttpGetActionInterface
{
    /**
     * @param Context $context
     * @param JsonFactory $jsonFactory
     * @param RecentLinks $links
     */
    public function __construct(
        Context $context,
        private readonly JsonFactory $jsonFactory,
        private readonly RecentLinks $links
    ) {
        parent::__construct($context);
    }

    /**
     * @inheritdoc
     */
    protected function _isAllowed(): bool
    {
        return $this->_auth->isLoggedIn();
    }

    /**
     * @inheritdoc
     */
    public function execute(): Json
    {
        $result = $this->jsonFactory->create();
        $result->setHeader('Cache-Control', 'no-store, private', true);
        return $result->setData(['items' => $this->links->getLinks()]);
    }
}
