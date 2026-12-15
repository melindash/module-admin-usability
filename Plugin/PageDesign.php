<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminUsability\Plugin;

use Magento\Cms\Api\PageRepositoryInterface;
use Magento\Cms\Controller\Adminhtml\Page\InlineEdit;

/** Preserve design values omitted from partial CMS page edits. */
class PageDesign
{
    /**
     * @param PageRepositoryInterface $pages
     */
    public function __construct(private readonly PageRepositoryInterface $pages)
    {
    }

    /**
     * Restore missing design fields before the controller supplies null defaults.
     *
     * @param InlineEdit $subject
     * @return void
     */
    public function beforeExecute(InlineEdit $subject): void
    {
        $request = $subject->getRequest();
        $items = $request->getParam('items');
        if (!$request->getParam('isAjax') || !is_array($items)) {
            return;
        }
        foreach ($items as $id => $changes) {
            if (is_array($changes) && (!array_key_exists('custom_theme', $changes)
                || !array_key_exists('custom_root_template', $changes))
            ) {
                $page = $this->pages->getById($id);
                $items[$id] += [
                    'custom_theme' => $page->getCustomTheme(),
                    'custom_root_template' => $page->getCustomRootTemplate()
                ];
            }
        }
        $request->setParam('items', $items);
    }
}
