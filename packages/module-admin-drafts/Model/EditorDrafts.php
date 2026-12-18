<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminDrafts\Model;

use Magento\Backend\Model\Auth\Session;
use MageOS\AdminExperienceCore\Api\SaveListenerInterface;
use Magento\Framework\App\CacheInterface;
use Magento\Framework\App\Config\ScopeConfigInterface;
use Magento\Framework\AuthorizationInterface;
use Magento\Framework\Encryption\EncryptorInterface;
use Magento\Framework\Lock\LockManagerInterface;
use Magento\Framework\Serialize\Serializer\Json;
use Psr\Log\LoggerInterface;

/** Temporary, encrypted recovery copies. Never write to an entity or the form data persistor. */
class EditorDrafts implements SaveListenerInterface
{
    public const CACHE_TAG = 'MAGEOS_ADMIN_DRAFT';
    public const CUSTOMER_TAG = 'MAGEOS_ADMIN_DRAFT_CUSTOMER';

    private const ACCESS = [
        'product' => 'Magento_Catalog::products',
        'category' => 'Magento_Catalog::categories',
        'customer' => 'Magento_Customer::manage',
        'cms_page' => 'Magento_Cms::save',
        'cms_block' => 'Magento_Cms::block'
    ];
    private const CUSTOMER_ENABLED = 'admin/mageos_drafts/customer_enabled';
    private const TTL = 86400;
    private const FIELD_LIMIT = 49152;
    private const CMS_LIMIT = 1048576;

    /**
     * @param Session $session
     * @param AuthorizationInterface $authorization
     * @param CacheInterface $cache
     * @param EncryptorInterface $encryptor
     * @param Json $json
     * @param LockManagerInterface $locks
     * @param ScopeConfigInterface $config
     * @param LoggerInterface $logger
     */
    public function __construct(
        private readonly Session $session,
        private readonly AuthorizationInterface $authorization,
        private readonly CacheInterface $cache,
        private readonly EncryptorInterface $encryptor,
        private readonly Json $json,
        private readonly LockManagerInterface $locks,
        private readonly ScopeConfigInterface $config,
        private readonly LoggerInterface $logger
    ) {
    }

    /**
     * Check account and editor access again on every request, including reads.
     *
     * @param string $type
     * @param int $owner
     * @return bool
     */
    public function allowed(string $type, int $owner): bool
    {
        return $owner > 0 && $owner === (int)$this->session->getUser()?->getId()
            && $this->enabled($type) && $this->authorization->isAllowed(self::ACCESS[$type]);
    }

    /**
     * Customer contact details require a separate site-wide opt-in.
     *
     * @param string $type
     * @return bool
     */
    private function enabled(string $type): bool
    {
        return isset(self::ACCESS[$type])
            && ($type !== 'customer' || $this->config->isSetFlag(self::CUSTOMER_ENABLED));
    }

    /**
     * A client-provided scope can never select another admin's cache entries.
     *
     * @param string $type
     * @param string $scope
     * @return string
     */
    private function key(string $type, string $scope): string
    {
        if (!preg_match('/^[a-f0-9]{64}$/D', $scope) || !$this->enabled($type)) {
            throw new \InvalidArgumentException();
        }
        return 'mageos_draft_' . hash('sha256', $this->session->getUser()->getId() . ':' . $type . ':' . $scope);
    }

    /**
     * Keep values out of HTML, URLs and browser storage.
     *
     * @param string $type
     * @param string $scope
     * @return array
     */
    public function read(string $type, string $scope): array
    {
        $encrypted = $this->cache->load($this->key($type, $scope));
        if ($encrypted) {
            $draft = $this->json->unserialize($this->encryptor->decrypt($encrypted));
            if ($draft['time'] > time() - self::TTL) {
                return $draft;
            }
        }
        return ['version' => '', 'time' => 0, 'fields' => []];
    }

    /**
     * Restrict the recovery payload independently of the browser's field checks.
     *
     * @param string $type
     * @param string $payload
     * @return array
     */
    private function fields(string $type, string $payload): array
    {
        $cms = in_array($type, ['cms_page', 'cms_block'], true);
        if (strlen($payload) > ($cms ? self::CMS_LIMIT : self::FIELD_LIMIT)) {
            throw new \InvalidArgumentException();
        }
        $fields = $this->json->unserialize($payload);
        if (!is_array($fields) || !array_is_list($fields) || count($fields) > 150) {
            throw new \InvalidArgumentException();
        }
        $standard = [];
        $hasContent = false;
        foreach ($fields as $row) {
            if (!is_array($row) || count($row) !== 3 || !is_string($row['key'] ?? null)
                || !preg_match('/^data\.[a-zA-Z0-9_.-]{1,180}$/D', $row['key'])
                || preg_match('/password|passwd|secret|token|form_key|api_key|private_key/i', $row['key'])
                || ($type === 'customer'
                    && !preg_match(
                        '/^data\.customer\.(firstname|middlename|lastname|prefix|suffix|email)$/D',
                        $row['key']
                    ))
            ) {
                throw new \InvalidArgumentException();
            }
            if ($cms && $row['key'] === 'data.content') {
                if ($hasContent || !is_string($row['before'] ?? null) || !is_string($row['after'] ?? null)) {
                    throw new \InvalidArgumentException();
                }
                $hasContent = true;
                continue;
            }
            $standard[] = $row;
            foreach (['before', 'after'] as $name) {
                if (!array_key_exists($name, $row) || ($row[$name] !== null && !is_scalar($row[$name]))) {
                    throw new \InvalidArgumentException();
                }
            }
        }
        if ($cms && strlen($this->json->serialize($standard)) > self::FIELD_LIMIT) {
            throw new \InvalidArgumentException();
        }
        return $fields;
    }

    /**
     * Compare versions under a lock across admin sessions.
     *
     * Sequence numbers order requests that can arrive after a newer edit or a confirmed save.
     *
     * @param string $type
     * @param string $scope
     * @param string $base
     * @param string $writer
     * @param int $sequence
     * @param string $payload
     * @return bool
     */
    public function write(
        string $type,
        string $scope,
        string $base,
        string $writer,
        int $sequence,
        string $payload
    ): bool {
        $key = $this->key($type, $scope);
        if (!preg_match('/^[a-f0-9]{32}$/D', $writer) || $sequence < 1) {
            throw new \InvalidArgumentException();
        }
        $fields = $this->fields($type, $payload);
        $lock = substr($key, 0, 48);
        if (!$this->locks->lock($lock, 2)) {
            throw new \RuntimeException();
        }
        try {
            $version = $this->read($type, $scope)['version'];
            if (str_starts_with($version, $writer . ':')) {
                if ($sequence <= (int)substr($version, 33)) {
                    return false;
                }
            } elseif ($version !== $base) {
                return false;
            }
            $data = ['version' => $writer . ':' . $sequence, 'fields' => $fields, 'time' => time()];
            $encrypted = $this->encryptor->encrypt($this->json->serialize($data));
            $tags = [self::CACHE_TAG];
            if ($type === 'customer') {
                $tags[] = self::CUSTOMER_TAG;
            }
            if (!$this->cache->save($encrypted, $key, $tags, self::TTL)) {
                throw new \RuntimeException();
            }
            return true;
        } finally {
            $this->locks->unlock($lock);
        }
    }

    /**
     * Finalize only this editor's draft after a successful native save.
     *
     * @param string $type
     * @param string $receipt
     * @return void
     */
    public function finish(string $type, string $receipt): void
    {
        if (!preg_match('/^([a-f0-9]{64})\.([a-f0-9]{32})\.([a-f0-9]{32}:\d+|)$/D', $receipt, $parts)) {
            return;
        }
        try {
            $this->write($type, $parts[1], $parts[3], $parts[2], PHP_INT_MAX, '[]');
        } catch (\Exception $exception) {
            // Cache failure must never turn a successful entity save into a failed one.
            $this->logger->warning('Admin draft could not be cleared after save.', [
                'exception_type' => $exception::class
            ]);
        }
    }

    /**
     * @inheritdoc
     */
    public function afterSave(string $type, int $id, int $store, ?string $receipt): void
    {
        if ($receipt !== null) {
            $this->finish(str_replace('catalog_', '', $type), $receipt);
        }
    }
}
