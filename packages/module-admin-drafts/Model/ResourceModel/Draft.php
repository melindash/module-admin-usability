<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminDrafts\Model\ResourceModel;

use Magento\Framework\App\ResourceConnection;

/** Encrypted draft rows, one per admin account and editor scope. */
class Draft
{
    public const LIFETIME = 86400;
    private const TABLE = 'mageos_admin_draft';

    /**
     * @param ResourceConnection $resource
     */
    public function __construct(private readonly ResourceConnection $resource)
    {
    }

    /**
     * Load an unexpired payload.
     *
     * @param int $userId
     * @param string $key
     * @return string|null
     */
    public function load(int $userId, string $key): ?string
    {
        $connection = $this->resource->getConnection();
        $select = $connection->select()
            ->from($this->resource->getTableName(self::TABLE), 'payload')
            ->where('user_id = ?', $userId)
            ->where('draft_key = ?', $key)
            ->where('updated_at > ?', $this->expiry());
        return $connection->fetchOne($select) ?: null;
    }

    /**
     * Insert or replace a payload.
     *
     * @param int $userId
     * @param string $key
     * @param string $type
     * @param int|null $recordId
     * @param string $payload
     * @return void
     */
    public function save(int $userId, string $key, string $type, ?int $recordId, string $payload): void
    {
        $this->resource->getConnection()->insertOnDuplicate(
            $this->resource->getTableName(self::TABLE),
            [
                'user_id' => $userId,
                'draft_key' => $key,
                'type' => $type,
                'entity_id' => $recordId,
                'payload' => $payload,
                'updated_at' => gmdate('Y-m-d H:i:s')
            ],
            ['entity_id', 'payload', 'updated_at']
        );
    }

    /**
     * Delete drafts of one editor type, or every draft.
     *
     * @param string|null $type
     * @return void
     */
    public function purge(?string $type = null): void
    {
        $this->delete($type === null ? [] : ['type = ?' => $type]);
    }

    /**
     * Delete every admin's drafts of one record.
     *
     * @param string $type
     * @param int $recordId
     * @return void
     */
    public function deleteRecord(string $type, int $recordId): void
    {
        $this->delete(['type = ?' => $type, 'entity_id = ?' => $recordId]);
    }

    /**
     * Delete drafts past their lifetime.
     *
     * @return void
     */
    public function deleteExpired(): void
    {
        $this->delete(['updated_at <= ?' => $this->expiry()]);
    }

    /**
     * Delete matching rows.
     *
     * @param array $where
     * @return void
     */
    private function delete(array $where): void
    {
        $this->resource->getConnection()->delete($this->resource->getTableName(self::TABLE), $where);
    }

    /**
     * Magento database sessions run in UTC.
     *
     * @return string
     */
    private function expiry(): string
    {
        return gmdate('Y-m-d H:i:s', time() - self::LIFETIME);
    }
}
