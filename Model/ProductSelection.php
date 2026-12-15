<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminUsability\Model;

use Magento\Catalog\Ui\DataProvider\Product\ProductDataProvider;
use Magento\Framework\App\RequestInterface;
use Magento\Framework\Exception\LocalizedException;
use Magento\Ui\Component\MassAction\Filter;

/**
 * Resolve only the product listing, with the active grid filters and exclusions.
 */
class ProductSelection
{
    public const LIMIT = 200;

    /**
     * @param Filter $filter
     */
    public function __construct(private readonly Filter $filter)
    {
    }

    /**
     * Bound the query before materializing a Select All selection.
     *
     * @param RequestInterface $request
     * @return array
     * @throws LocalizedException
     */
    public function resolve(RequestInterface $request): array
    {
        $selected = $request->getParam('selected');
        $excluded = $request->getParam('excluded');
        $count = filter_var($request->getParam('count'), FILTER_VALIDATE_INT);
        if ($request->getParam('namespace') !== 'product_listing' || !$count || $count < 1
            || ($selected === null) === ($excluded === null)
        ) {
            throw new LocalizedException(__('Select products in the Products grid and try again.'));
        }
        if ($count > self::LIMIT) {
            throw new LocalizedException(__('Select up to %1 products per preview.', self::LIMIT));
        }
        $component = $this->filter->getComponent();
        if ($excluded === 'false') {
            // Core skips initializing the provider on Select All. Prepare the active filters explicitly.
            $this->filter->prepareComponent($component);
        } else {
            $this->ids($selected ?? $excluded);
            $this->filter->applySelectionOnTargetProvider();
        }
        $provider = $component->getContext()->getDataProvider();
        if (!$provider instanceof ProductDataProvider) {
            throw new LocalizedException(__('The product selection could not be verified.'));
        }
        $collection = $provider->getCollection();
        $filters = $request->getParam('filters');
        $store = filter_var($filters['store_id'] ?? 0, FILTER_VALIDATE_INT);
        if ($store === false || $store !== (int)$collection->getStoreId()) {
            throw new LocalizedException(__('Check your store view and refresh the grid.'));
        }
        $ids = array_map('intval', $collection->getAllIds(self::LIMIT + 1));
        if (count($ids) !== $count || ($selected !== null && array_diff($ids, $selected))) {
            throw new LocalizedException(__('The selection has changed. Refresh the grid and select products again.'));
        }
        sort($ids);
        return [$ids, $store];
    }

    /**
     * Reject invalid IDs and empty or duplicate selections.
     *
     * @param mixed $values
     * @return int[]
     * @throws LocalizedException
     */
    public function ids(mixed $values): array
    {
        if (!is_array($values) || !$values || !array_is_list($values)) {
            throw new LocalizedException(__('Select at least one product.'));
        }
        $ids = [];
        foreach ($values as $value) {
            $id = filter_var($value, FILTER_VALIDATE_INT);
            if (!$id || $id < 1 || isset($ids[$id])) {
                throw new LocalizedException(__('Check the product selection and try again.'));
            }
            $ids[$id] = $id;
        }
        return array_values($ids);
    }
}
