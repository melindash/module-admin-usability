<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminUsability\Controller\Adminhtml\Product;

use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Catalog\Api\ProductRepositoryInterface;
use Magento\Framework\App\Action\HttpGetActionInterface;
use Magento\Framework\Controller\Result\Json;
use Magento\Framework\Controller\Result\JsonFactory;
use Magento\Framework\Exception\LocalizedException;
use MageOS\AdminUsability\Model\ProductCategories;
use Psr\Log\LoggerInterface;

/**
 * Load direct category links only when the product panel requests them.
 */
class Categories extends Action implements HttpGetActionInterface
{
    public const ADMIN_RESOURCE = 'Magento_Catalog::products';

    /**
     * @param Context $context
     * @param JsonFactory $json
     * @param ProductRepositoryInterface $products
     * @param ProductCategories $categories
     * @param LoggerInterface $logger
     */
    public function __construct(
        Context $context,
        private readonly JsonFactory $json,
        private readonly ProductRepositoryInterface $products,
        private readonly ProductCategories $categories,
        private readonly LoggerInterface $logger
    ) {
        parent::__construct($context);
    }

    /**
     * @inheritdoc
     */
    public function execute(): Json
    {
        $result = $this->json->create();
        try {
            $id = filter_var($this->getRequest()->getParam('id'), FILTER_VALIDATE_INT);
            $store = filter_var($this->getRequest()->getParam('store'), FILTER_VALIDATE_INT);
            if (!$id || $id < 1 || $store === false || $store < 0) {
                throw new LocalizedException(__('Choose a product and store view.'));
            }
            $product = $this->products->getById($id, true, $store);
            return $result->setData($this->categories->load($product, $store));
        } catch (LocalizedException $exception) {
            return $result->setData(['error' => true, 'message' => $exception->getMessage()]);
        } catch (\Exception $exception) {
            $this->logger->critical($exception);
            return $result->setData(['error' => true, 'message' => __('Could not load categories.')]);
        }
    }
}
