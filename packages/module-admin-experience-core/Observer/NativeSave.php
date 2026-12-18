<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminExperienceCore\Observer;

use Magento\Framework\App\Request\Http;
use Magento\Framework\Event\Observer;
use Magento\Framework\Event\ObserverInterface;
use Magento\Framework\ObjectManager\ResetAfterRequestInterface;
use MageOS\AdminExperienceCore\Model\EditorSaves;

/** Match native admin save requests to their successful persistence events. */
class NativeSave implements ObserverInterface, ResetAfterRequestInterface
{
    private const ACTIONS = [
        'catalog_product_save' => 'catalog_product',
        'catalog_category_save' => 'catalog_category',
        'customer_index_save' => 'customer',
        'customer_index_inlineedit' => 'customer',
        'cms_page_save' => 'cms_page',
        'cms_page_inlineedit' => 'cms_page',
        'cms_block_save' => 'cms_block',
        'cms_block_inlineedit' => 'cms_block'
    ];

    /** @var array<string, bool> */
    private array $reported = [];

    /**
     * @param Http $request
     * @param EditorSaves $saves
     */
    public function __construct(
        private readonly Http $request,
        private readonly EditorSaves $saves
    ) {
    }

    /**
     * @inheritdoc
     */
    public function execute(Observer $observer): void
    {
        $action = strtolower($this->request->getFullActionName());
        $type = self::ACTIONS[$action] ?? null;
        if (!$type) {
            return;
        }
        $event = $observer->getEvent();
        [$expected, $field] = match ($action) {
            'customer_index_save' => ['adminhtml_customer_save_after', 'customer'],
            // Configurable children commit before their parent, so a commit event cannot identify the edited product.
            'catalog_product_save' => ['controller_action_catalog_product_save_entity_after', 'product'],
            default => [$type . '_save_commit_after', 'data_object']
        };
        if ($event->getName() !== $expected) {
            return;
        }
        $item = $event->getData($field);
        $id = (int)$item?->getId();
        // A form may also save store copies or duplicate the record. Inline requests can edit several rows.
        $inline = str_ends_with($action, '_inlineedit');
        $key = $inline ? $action . ':' . $id : $action;
        if ($id < 1 || isset($this->reported[$key])) {
            return;
        }
        $this->reported[$key] = true;
        $store = str_starts_with($type, 'catalog_') ? (int)$item->getStoreId() : 0;
        $receipt = $inline ? null : $this->request->getPostValue('mageos_draft');
        $this->saves->notify($type, $id, $store, is_string($receipt) ? $receipt : null);
    }

    /**
     * @inheritdoc
     */
    public function _resetState(): void
    {
        $this->reported = [];
    }
}
