<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminUsability\Model;

use Magento\Catalog\Helper\Data as CatalogHelper;
use Magento\Framework\Locale\FormatInterface;
use Magento\Store\Model\StoreManagerInterface;

/**
 * Describe the effective catalog attribute scopes both when loading a row and when saving it.
 */
class ProductEditContext
{
    /**
     * @param StoreManagerInterface $stores
     * @param CatalogHelper $catalog
     * @param FormatInterface $format
     */
    public function __construct(
        private readonly StoreManagerInterface $stores,
        private readonly CatalogHelper $catalog,
        private readonly FormatInterface $format
    ) {
    }

    /**
     * Return the labels and scope identifiers for a product grid store filter.
     *
     * @param int $storeId
     * @return array
     */
    public function forStore(int $storeId): array
    {
        $store = $this->stores->getStore($storeId);
        $currency = $store->getBaseCurrencyCode();
        $global = ['id' => 'global', 'scope' => (string)__('All websites')];
        if ($this->stores->hasSingleStore()) {
            $status = $global;
        } elseif ($storeId) {
            $website = $store->getWebsite();
            $status = [
                'id' => 'website:' . $website->getId(),
                'scope' => (string)__('Website: %1', $website->getName())
            ];
        } else {
            $status = ['id' => 'default', 'scope' => (string)__('Default for websites without overrides')];
        }

        $price = $this->catalog->isPriceGlobal() ? $global : $status;
        $price['id'] .= ':' . $currency;
        $price['scope'] = $currency . ' · ' . $price['scope'];
        $price['decimal'] = $this->format->getPriceFormat()['decimalSymbol'] ?? '.';
        return ['price' => $price, 'status' => $status];
    }

    /**
     * Only offer a standalone base price that can round-trip through the decimal attribute backend.
     *
     * @param string $type
     * @param mixed $value
     * @return string|null
     */
    public function basePrice(string $type, mixed $value): ?string
    {
        return in_array($type, ['simple', 'virtual', 'downloadable'], true) ? $this->amount($value) : null;
    }

    /**
     * Normalize decimal values for comparisons without rounding the proposed price.
     *
     * @param mixed $value
     * @return string|null
     */
    public function amount(mixed $value): ?string
    {
        if (!is_numeric($value) || !preg_match('/^[0-9]{1,14}(?:\.[0-9]{1,6})?$/D', (string)$value)) {
            return null;
        }
        $parts = explode('.', (string)$value);
        $fraction = rtrim($parts[1] ?? '', '0');
        $whole = ltrim($parts[0], '0') ?: '0';
        $price = $whole . ($fraction === '' ? '' : '.' . $fraction);
        $fixed = $whole . '.' . str_pad($fraction, 6, '0');
        return number_format((float)$price, 6, '.', '') === $fixed ? $price : null;
    }
}
