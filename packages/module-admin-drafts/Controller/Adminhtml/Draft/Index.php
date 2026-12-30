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
use Psr\Log\LoggerInterface;

/** Authenticated form-key protected draft operations. */
class Index extends Action implements HttpPostActionInterface
{
    /**
     * @param Context $context
     * @param JsonFactory $jsonFactory
     * @param EditorDrafts $drafts
     * @param LoggerInterface $logger
     */
    public function __construct(
        Context $context,
        private readonly JsonFactory $jsonFactory,
        private readonly EditorDrafts $drafts,
        private readonly LoggerInterface $logger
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
        $operation = $request->getParam('operation');
        if (!in_array($operation, ['extend', 'read', 'write'], true)) {
            return $result->setHttpResponseCode(400)->setData(['ok' => false]);
        }
        try {
            // A normal authenticated backend request already refreshes the session.
            $data = match ($operation) {
                'extend' => [],
                'read' => $this->drafts->read($this->text('type'), $this->text('scope')),
                'write' => ['accepted' => $this->drafts->write(
                    $this->text('type'),
                    $this->text('scope'),
                    $this->integer('record'),
                    $this->text('signature'),
                    $this->text('base'),
                    $this->text('writer'),
                    $this->integer('sequence'),
                    $this->text('fields')
                )]
            };
            return $result->setData(['ok' => true] + $data);
        } catch (\InvalidArgumentException) {
            return $result->setHttpResponseCode(400)->setData(['ok' => false]);
        } catch (\Throwable $exception) {
            $this->logger->warning('Admin draft request failed.', ['exception_type' => $exception::class]);
            return $result->setHttpResponseCode(503)->setData(['ok' => false]);
        }
    }

    /**
     * Read a required string parameter.
     *
     * @param string $name
     * @return string
     */
    private function text(string $name): string
    {
        $value = $this->getRequest()->getParam($name);
        if (!is_string($value)) {
            throw new \InvalidArgumentException();
        }
        return $value;
    }

    /**
     * Read a required integer parameter.
     *
     * @param string $name
     * @return int
     */
    private function integer(string $name): int
    {
        $value = filter_var($this->getRequest()->getParam($name), FILTER_VALIDATE_INT);
        if ($value === false) {
            throw new \InvalidArgumentException();
        }
        return $value;
    }
}
