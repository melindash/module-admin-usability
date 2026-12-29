<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminDrafts\Cron;

use MageOS\AdminDrafts\Model\ResourceModel\Draft;

/** Hourly removal of expired drafts. */
class DeleteExpired
{
    /**
     * @param Draft $storage
     */
    public function __construct(private readonly Draft $storage)
    {
    }

    /**
     * Delete expired drafts.
     *
     * @return void
     */
    public function execute(): void
    {
        $this->storage->deleteExpired();
    }
}
