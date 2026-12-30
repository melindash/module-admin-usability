<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminCatalog\Model\Category;

use Magento\Framework\Exception\LocalizedException;

/**
 * Parse explicit category changes before checking them against the current product and store.
 */
class AssignmentChanges
{
    /**
     * Each changed category is saved separately, with URL rewrites and indexing, so keep one request bounded.
     */
    public const LIMIT = 20;

    /**
     * Validate the explicit category operations shared by Quick Look and the mass action.
     *
     * @param mixed $draft
     * @return array
     * @throws LocalizedException
     */
    public function parseDraft(mixed $draft): array
    {
        if (!is_array($draft) || array_diff(array_keys($draft), ['add', 'remove'])) {
            throw new LocalizedException(__('Check the category selection.'));
        }
        $add = $this->ids($draft['add'] ?? []);
        $remove = $this->ids($draft['remove'] ?? []);
        if ((!$add && !$remove) || array_intersect($add, $remove)) {
            throw new LocalizedException(__('Choose categories to add or remove.'));
        }
        if (count($add) + count($remove) > self::LIMIT) {
            throw new LocalizedException(__('Change up to %1 categories at a time.', self::LIMIT));
        }
        return [$add, $remove];
    }

    /**
     * Validate posted IDs before passing them to the catalog service.
     *
     * @param mixed $values
     * @return int[]
     * @throws LocalizedException
     */
    private function ids(mixed $values): array
    {
        if (!is_array($values) || !array_is_list($values)) {
            throw new LocalizedException(__('Check the category selection.'));
        }
        $ids = [];
        foreach ($values as $value) {
            $id = filter_var($value, FILTER_VALIDATE_INT);
            if (!$id || $id <= 1 || isset($ids[$id])) {
                throw new LocalizedException(__('Check the category selection.'));
            }
            $ids[$id] = $id;
        }
        return array_values($ids);
    }
}
