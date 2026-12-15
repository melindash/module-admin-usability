<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminUsability\Plugin;

use Magento\Catalog\Ui\DataProvider\Product\ProductDataProvider;
use Magento\Framework\AuthorizationInterface;
use MageOS\AdminUsability\Model\ProductEditContext;

/**
 * Capture base prices before the listing column converts them to rounded currency labels.
 */
class ProductGrid
{
    /**
     * @param ProductEditContext $context
     * @param AuthorizationInterface $authorization
     */
    public function __construct(
        private readonly ProductEditContext $context,
        private readonly AuthorizationInterface $authorization
    ) {
    }

    /**
     * Use only data already loaded by the product listing.
     *
     * @param ProductDataProvider $subject
     * @param array $result
     * @return array
     */
    public function afterGetData(ProductDataProvider $subject, array $result): array
    {
        if ($subject->getName() !== 'product_listing_data_source') {
            return $result;
        }

        $categories = $this->authorization->isAllowed('Magento_Catalog::categories');
        $contexts = [];
        foreach ($result['items'] ?? [] as $index => $row) {
            if (!isset($row['store_id'])) {
                continue;
            }
            $storeId = (int)$row['store_id'];
            $fields = $contexts[$storeId] ??= $this->context->forStore($storeId);
            $fields['categories'] = $categories;
            $price = $this->context->basePrice($row['type_id'] ?? '', $row['price'] ?? null);
            if ($price === null) {
                unset($fields['price']);
            } else {
                $fields['price']['value'] = $price;
            }
            $result['items'][$index]['admin_usability'] = $fields;
        }
        return $result;
    }
}
