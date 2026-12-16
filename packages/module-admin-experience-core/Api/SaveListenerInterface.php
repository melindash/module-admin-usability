<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminExperienceCore\Api;

/** Receives a successful single-record edit without loading the saved model. */
interface SaveListenerInterface
{
    /**
     * React to a committed change. Only full forms can supply a recovery receipt.
     *
     * @param string $type
     * @param int $id
     * @param int $store
     * @param string|null $receipt
     * @return void
     */
    public function afterSave(string $type, int $id, int $store, ?string $receipt): void;
}
