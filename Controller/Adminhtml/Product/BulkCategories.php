<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminUsability\Controller\Adminhtml\Product;

use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpPostActionInterface;
use Magento\Framework\Controller\Result\Json;
use Magento\Framework\Controller\Result\JsonFactory;
use Magento\Framework\Exception\LocalizedException;
use MageOS\AdminUsability\Model\ProductBulkCategories;
use MageOS\AdminUsability\Model\ProductSelection;
use Psr\Log\LoggerInterface;

/**
 * Preview and apply product grid changes within the authenticated admin session.
 */
class BulkCategories extends Action implements HttpPostActionInterface
{
    public const ADMIN_RESOURCE = 'Magento_Catalog::update_attributes';

    /**
     * @param Context $context
     * @param JsonFactory $json
     * @param ProductSelection $selection
     * @param ProductBulkCategories $editor
     * @param LoggerInterface $logger
     */
    public function __construct(
        Context $context,
        private readonly JsonFactory $json,
        private readonly ProductSelection $selection,
        private readonly ProductBulkCategories $editor,
        private readonly LoggerInterface $logger
    ) {
        parent::__construct($context);
    }

    /**
     * @inheritdoc
     */
    protected function _isAllowed()
    {
        return parent::_isAllowed()
            && $this->_authorization->isAllowed('Magento_Catalog::categories')
            && $this->_authorization->isAllowed('Magento_Catalog::products');
    }

    /**
     * @inheritdoc
     */
    public function execute(): Json
    {
        $result = $this->json->create();
        $request = $this->getRequest();
        try {
            $operation = $request->getParam('operation');
            $token = $request->getParam('token');
            if ($operation === 'load' || $operation === 'preview') {
                [$ids, $store] = $this->selection->resolve($request);
                $data = $operation === 'load'
                    ? $this->editor->load($ids, $store)
                    : $this->editor->preview(
                        $ids,
                        $store,
                        $request->getParam('changes'),
                        $request->getParam('revision')
                    );
            } elseif ($operation === 'apply' && is_string($token)) {
                $data = $this->editor->apply($token, $this->selection->ids($request->getParam('ids')));
            } else {
                throw new LocalizedException(__('Check your selection and preview the changes again.'));
            }
            return $result->setData(['error' => false] + $data);
        } catch (LocalizedException $exception) {
            return $result->setData(['error' => true, 'message' => $exception->getMessage()]);
        } catch (\Exception $exception) {
            $this->logger->critical($exception);
            return $result->setData(['error' => true, 'message' => __('Check the grid before trying again.')]);
        }
    }
}
