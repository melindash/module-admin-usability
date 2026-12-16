<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminDrafts\Controller\Adminhtml\Draft;

use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpPostActionInterface;
use Magento\Framework\Controller\Result\Json;
use Magento\Framework\Controller\Result\JsonFactory;
use MageOS\AdminDrafts\Model\EditorDrafts;

/** Authenticated form-key protected draft operations. */
class Index extends Action implements HttpPostActionInterface
{
    /**
     * @param Context $context
     * @param JsonFactory $jsonFactory
     * @param EditorDrafts $drafts
     */
    public function __construct(
        Context $context,
        private readonly JsonFactory $jsonFactory,
        private readonly EditorDrafts $drafts
    ) {
        parent::__construct($context);
    }

    /**
     * @inheritdoc
     */
    protected function _isAllowed(): bool
    {
        $type = $this->getRequest()->getParam('type');
        $owner = $this->getRequest()->getParam('owner');
        return is_string($type) && is_scalar($owner) && $this->drafts->allowed($type, (int)$owner);
    }

    /**
     * @inheritdoc
     */
    public function execute(): Json
    {
        $request = $this->getRequest();
        $result = $this->jsonFactory->create();
        $result->setHeader('Cache-Control', 'no-store, private', true);
        $type = $request->getParam('type');
        $scope = $request->getParam('scope');
        try {
            // A normal authenticated backend request already refreshes the session.
            $data = match ($request->getParam('operation')) {
                'extend' => [],
                'read' => $this->drafts->read($type, $scope),
                'write' => ['accepted' => $this->drafts->write(
                    $type,
                    $scope,
                    $request->getParam('base'),
                    $request->getParam('writer'),
                    (int)$request->getParam('sequence'),
                    $request->getParam('fields')
                )],
                default => throw new \InvalidArgumentException()
            };
            return $result->setData(['ok' => true] + $data);
        } catch (\InvalidArgumentException | \TypeError) {
            return $result->setHttpResponseCode(400)->setData(['ok' => false]);
        } catch (\Exception) {
            return $result->setHttpResponseCode(503)->setData(['ok' => false]);
        }
    }
}
