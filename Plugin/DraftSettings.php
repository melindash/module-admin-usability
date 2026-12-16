<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminUsability\Plugin;

use Magento\Backend\Model\Auth\Session;
use Magento\Backend\Model\UrlInterface;
use Magento\Framework\App\Config\ScopeConfigInterface;
use Magento\Framework\App\RequestInterface;
use MageOS\AdminUsability\Model\EditorDrafts;
use MageOS\AdminUsability\ViewModel\FindFieldButton;

/** Contribute recovery to editor mounts independently of field search. */
class DraftSettings
{
    /**
     * @param RequestInterface $request
     * @param Session $session
     * @param UrlInterface $url
     * @param ScopeConfigInterface $config
     * @param EditorDrafts $drafts
     */
    public function __construct(
        private readonly RequestInterface $request,
        private readonly Session $session,
        private readonly UrlInterface $url,
        private readonly ScopeConfigInterface $config,
        private readonly EditorDrafts $drafts
    ) {
    }

    /**
     * Add a separate initializer only for authorized editors.
     *
     * @param FindFieldButton $subject
     * @param array $result
     * @return array
     */
    public function afterGetButtonData(FindFieldButton $subject, array $result): array
    {
        $context = $result['data_attribute']['mage-init'][FindFieldButton::COMPONENT] ?? null;
        $owner = (int)$this->session->getUser()?->getId();
        if (!$context || !$this->drafts->allowed($context['type'], $owner)) {
            return $result;
        }
        $result['data_attribute']['mage-init']['MageOS_AdminUsability/js/form/draft'] = $context + [
            'draft' => $this->settings($context, $owner)
        ];
        return $result;
    }

    /**
     * Keep the original cache identity for existing records and new-form contexts.
     *
     * @param array $context
     * @param int $owner
     * @return array
     */
    private function settings(array $context, int $owner): array
    {
        $type = $context['type'];
        $id = $context['recordId'];
        $identity = [$id, $context['storeId']];
        if (!$id) {
            $identity[] = (int)$this->request->getParam('parent');
            $identity[] = (int)$this->request->getParam('set');
            $identity[] = $this->request->getParam('type');
        }
        $scope = hash('sha256', json_encode($identity, JSON_THROW_ON_ERROR));
        $settings = [
            'type' => $type,
            'owner' => $owner,
            'scope' => $scope,
            'url' => $this->url->getUrl('adminusability/draft/index'),
            'lifetime' => (int)$this->config->getValue(Session::XML_PATH_SESSION_LIFETIME),
            'writer' => bin2hex(random_bytes(16))
        ];
        try {
            $draft = $this->drafts->read($type, $scope);
            $settings['base'] = $draft['version'];
            $settings['pending'] = (bool)$draft['fields'];
        } catch (\Exception) {
            $settings['unavailable'] = true;
        }
        return $settings;
    }
}
