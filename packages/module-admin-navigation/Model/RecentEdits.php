<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminNavigation\Model;

use Magento\Backend\Model\Auth\Session;
use MageOS\AdminExperienceCore\Api\SaveListenerInterface;

/** Keep a bounded history of identifiers in the authenticated backend session. */
class RecentEdits implements SaveListenerInterface
{
    private const LIMIT = 10;

    /**
     * @param Session $session
     */
    public function __construct(private readonly Session $session)
    {
    }

    /**
     * Move the saved record and its latest store context to the top.
     *
     * @param string $type
     * @param int $id
     * @param int $store
     */
    public function remember(string $type, int $id, int $store = 0): void
    {
        if ($id < 1) {
            return;
        }
        $key = $type . ':' . $id;
        $items = [$key => ['type' => $type, 'id' => $id, 'store' => $store]] + $this->items();
        $this->session->setData('mageos_recent_edits', array_slice($items, 0, self::LIMIT, true));
    }

    /**
     * Return newest first.
     *
     * @return array<string, array{type:string,id:int,store:int}>
     */
    public function items(): array
    {
        return (array)$this->session->getData('mageos_recent_edits');
    }

    /**
     * @inheritdoc
     */
    public function afterSave(string $type, int $id, int $store, ?string $receipt): void
    {
        $this->remember($type, $id, $store);
    }
}
