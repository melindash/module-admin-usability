<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminExperienceCore\Model;

use MageOS\AdminExperienceCore\Api\SaveListenerInterface;
use Psr\Log\LoggerInterface;

/** Deliver a successful save independently to each enabled admin feature. */
class EditorSaves
{
    /**
     * @param LoggerInterface $logger
     * @param SaveListenerInterface[] $listeners
     */
    public function __construct(
        private readonly LoggerInterface $logger,
        private readonly array $listeners = []
    ) {
    }

    /**
     * Notify listeners only after the write has succeeded.
     *
     * @param string $type
     * @param int $id
     * @param int $store
     * @param string|null $receipt
     */
    public function notify(string $type, int $id, int $store = 0, ?string $receipt = null): void
    {
        if ($id < 1 || $store < 0 || $type === '') {
            return;
        }
        foreach ($this->listeners as $name => $listener) {
            try {
                $listener->afterSave($type, $id, $store, $receipt);
            } catch (\Throwable $error) {
                // Exception messages and traces can contain private form data.
                try {
                    $this->logger->warning('Admin save listener failed.', [
                        'listener' => $name,
                        'exception_type' => $error::class
                    ]);
                } catch (\Throwable) {
                    // A log outage must not suppress the remaining post-commit work.
                    continue;
                }
            }
        }
    }
}
