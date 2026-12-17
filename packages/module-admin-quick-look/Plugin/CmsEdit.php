<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminQuickLook\Plugin;

use Magento\Cms\Controller\Adminhtml\Block\InlineEdit as BlockEdit;
use Magento\Cms\Controller\Adminhtml\Page\InlineEdit as PageEdit;
use Magento\Cms\Model\ResourceModel\Block;
use Magento\Cms\Model\ResourceModel\Page;
use Magento\Framework\Controller\Result\Json;
use Magento\Framework\Controller\Result\JsonFactory;
use Magento\Framework\Controller\ResultInterface;

/** Compare the edited CMS fields under a row lock held through the native save. */
class CmsEdit
{
    /**
     * @param Page $pages
     * @param Block $blocks
     * @param JsonFactory $json
     */
    public function __construct(
        private readonly Page $pages,
        private readonly Block $blocks,
        private readonly JsonFactory $json
    ) {
    }

    /**
     * Only Quick Look sends an original-value map. Leave other inline editors unchanged.
     *
     * @param PageEdit|BlockEdit $subject
     * @param callable $proceed
     * @return ResultInterface
     */
    public function aroundExecute(PageEdit|BlockEdit $subject, callable $proceed): ResultInterface
    {
        $request = $subject->getRequest();
        $original = $request->getParam('mageos_quick_look');
        if ($original === null) {
            return $proceed();
        }
        $items = $request->getParam('items');
        if (!is_array($items) || count($items) !== 1 || !is_array($original)) {
            return $this->conflict();
        }
        $id = array_key_first($items);
        $changes = $items[$id];
        if (!is_int($id) || $id < 1 || !is_array($changes) || !$changes
            || array_diff(array_keys($changes), ['title', 'is_active'])
        ) {
            return $this->conflict();
        }

        $resource = $subject instanceof PageEdit ? $this->pages : $this->blocks;
        $connection = $resource->getConnection();
        $select = $connection->select()->from($resource->getMainTable(), ['title', 'is_active'])
            ->where($resource->getIdFieldName() . ' = ?', $id)->forUpdate(true);
        $committed = false;
        $connection->beginTransaction();
        try {
            $current = $connection->fetchRow($select);
            foreach ($changes as $field => $value) {
                if (!$current || !is_string($value) || ($original[$field] ?? null) !== (string)$current[$field]) {
                    return $this->conflict();
                }
            }
            $result = $proceed();
            $connection->commit();
            $committed = true;
            return $result;
        } finally {
            if (!$committed) {
                $connection->rollBack();
            }
        }
    }

    /**
     * Keep the proposed text in the open panel for review.
     *
     * @return Json
     */
    private function conflict(): Json
    {
        return $this->json->create()->setData([
            'error' => true,
            'messages' => [__('This record changed. Copy your edits and refresh the grid to review the latest values.')]
        ]);
    }
}
