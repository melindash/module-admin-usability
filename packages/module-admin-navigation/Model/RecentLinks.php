<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminNavigation\Model;

use Magento\Backend\Model\UrlInterface;
use Magento\Catalog\Api\CategoryRepositoryInterface;
use Magento\Catalog\Api\ProductRepositoryInterface;
use Magento\Cms\Api\BlockRepositoryInterface;
use Magento\Cms\Api\PageRepositoryInterface;
use Magento\Customer\Api\CustomerRepositoryInterface;
use Magento\Framework\AuthorizationInterface;
use Magento\Framework\Exception\NoSuchEntityException;
use Magento\Store\Model\StoreManagerInterface;

/** Generate current titles and signed edit links only when the history is requested. */
class RecentLinks
{
    private const EDITORS = [
        'catalog_product' => ['Magento_Catalog::products', 'catalog/product/edit', 'id'],
        'catalog_category' => ['Magento_Catalog::categories', 'catalog/category/edit', 'id'],
        'customer' => ['Magento_Customer::manage', 'customer/index/edit', 'id'],
        'cms_page' => ['Magento_Cms::save', 'cms/page/edit', 'page_id'],
        'cms_block' => ['Magento_Cms::block', 'cms/block/edit', 'block_id']
    ];

    /**
     * @param RecentEdits $history
     * @param AuthorizationInterface $authorization
     * @param UrlInterface $url
     * @param StoreManagerInterface $stores
     * @param ProductRepositoryInterface $products
     * @param CategoryRepositoryInterface $categories
     * @param PageRepositoryInterface $pages
     * @param BlockRepositoryInterface $blocks
     * @param CustomerRepositoryInterface $customers
     */
    public function __construct(
        private readonly RecentEdits $history,
        private readonly AuthorizationInterface $authorization,
        private readonly UrlInterface $url,
        private readonly StoreManagerInterface $stores,
        private readonly ProductRepositoryInterface $products,
        private readonly CategoryRepositoryInterface $categories,
        private readonly PageRepositoryInterface $pages,
        private readonly BlockRepositoryInterface $blocks,
        private readonly CustomerRepositoryInterface $customers
    ) {
    }

    /**
     * Check each editor's ACL before reading any record data.
     *
     * @return array
     */
    public function getLinks(): array
    {
        $links = [];
        foreach ($this->history->items() as ['type' => $type, 'id' => $id, 'store' => $store]) {
            if (!isset(self::EDITORS[$type])) {
                continue;
            }
            [$resource, $route, $param] = self::EDITORS[$type];
            if (!$this->authorization->isAllowed($resource)) {
                continue;
            }
            try {
                $link = $this->describe($type, $id, $store);
                if ($link) {
                    $params = [$param => $id] + ($store ? ['store' => $store] : []);
                    $links[] = $link + ['url' => $this->url->getUrl($route, $params)];
                }
            } catch (NoSuchEntityException) {
                // A record or its store view may have been removed since the edit.
                continue;
            }
        }
        return $links;
    }

    /**
     * Resolve the display name and context in the saved store view.
     *
     * @param string $type
     * @param int $id
     * @param int $store
     * @return array
     * @throws NoSuchEntityException
     */
    private function describe(string $type, int $id, int $store): array
    {
        $view = $store ? $this->stores->getStore($store) : null;
        $scope = $view ? $view->getName() : __('All Store Views');
        switch ($type) {
            case 'catalog_product':
                $item = $this->products->getById($id, true, $store);
                if ($view && !in_array($store, $item->getStoreIds())) {
                    return [];
                }
                $label = $item->getName();
                $detail = __('Product · %1 · %2', $item->getSku(), $scope);
                break;
            case 'catalog_category':
                $item = $this->categories->get($id, $store);
                if ($view && !in_array($view->getRootCategoryId(), $item->getPathIds())) {
                    return [];
                }
                $label = $item->getName();
                $detail = __('Category · %1', $scope);
                break;
            case 'customer':
                $item = $this->customers->getById($id);
                $label = trim($item->getFirstname() . ' ' . $item->getLastname());
                $detail = __('Customer');
                break;
            case 'cms_page':
                $item = $this->pages->getById($id);
                $label = $item->getTitle();
                $detail = __('Page · %1', $item->getIdentifier());
                break;
            default:
                $item = $this->blocks->getById($id);
                $label = $item->getTitle();
                $detail = __('Block · %1', $item->getIdentifier());
        }
        return ['title' => (string)$label, 'path' => $detail . ' · #' . $id];
    }
}
