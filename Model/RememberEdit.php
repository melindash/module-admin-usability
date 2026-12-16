<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminUsability\Model;

use Magento\Framework\App\Request\Http;
use Magento\Framework\Event\Observer;
use Magento\Framework\Event\ObserverInterface;

/** Record committed editor saves only, excluding background and mass updates. */
class RememberEdit implements ObserverInterface
{
    private const ACTIONS = [
        'catalog_product_save' => 'catalog_product',
        'catalog_category_save' => 'catalog_category',
        'customer_index_inlineedit' => 'customer',
        'cms_page_save' => 'cms_page',
        'cms_page_inlineedit' => 'cms_page',
        'cms_block_save' => 'cms_block',
        'cms_block_inlineedit' => 'cms_block'
    ];

    /**
     * @param Http $request
     * @param RecentEdits $history
     * @param EditorDrafts $drafts
     */
    public function __construct(
        private readonly Http $request,
        private readonly RecentEdits $history,
        private readonly EditorDrafts $drafts
    ) {
    }

    /**
     * @inheritdoc
     */
    public function execute(Observer $observer): void
    {
        $event = $observer->getEvent();
        $action = strtolower($this->request->getFullActionName());
        if ($action === 'customer_index_save' && $event->getName() === 'adminhtml_customer_save_after') {
            $this->finishDraft('customer');
            $this->history->remember('customer', (int)$event->getData('customer')->getId());
            return;
        }
        $type = self::ACTIONS[$action] ?? null;
        if (!$type || $event->getName() !== $type . '_save_commit_after') {
            return;
        }
        if (!str_ends_with($action, '_inlineedit')) {
            $this->finishDraft(str_replace('catalog_', '', $type));
        }
        $item = $event->getData('data_object');
        $store = str_starts_with($type, 'catalog_') ? (int)$item->getStoreId() : 0;
        $this->history->remember($type, (int)$item->getId(), $store);
    }

    /** Validation failures and unrelated saves leave the recovery copy intact. */
    private function finishDraft(string $type): void
    {
        $receipt = $this->request->getPostValue('mageos_draft');
        if (is_string($receipt)) {
            $this->drafts->finish($type, $receipt);
        }
    }
}
