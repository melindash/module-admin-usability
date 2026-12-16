<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminUsability\ViewModel;

use Magento\Backend\Model\Auth\Session;
use Magento\Backend\Model\UrlInterface;
use Magento\Framework\App\Config\ScopeConfigInterface;
use Magento\Framework\App\RequestInterface;
use MageOS\AdminUsability\Model\EditorDrafts;
use Magento\Framework\View\Element\UiComponent\Control\ButtonProviderInterface;

/**
 * Register the finder in the active editor toolbar.
 */
class FindFieldButton implements ButtonProviderInterface
{
    /**
     * @param RequestInterface $request
     * @param Session $session
     * @param UrlInterface $url
     * @param ScopeConfigInterface $config
     * @param EditorDrafts $drafts
     * @param string $form
     */
    public function __construct(
        private readonly RequestInterface $request,
        private readonly Session $session,
        private readonly UrlInterface $url,
        private readonly ScopeConfigInterface $config,
        private readonly EditorDrafts $drafts,
        private readonly string $form = 'product_form.product_form'
    ) {
    }

    /**
     * @inheritdoc
     */
    public function getButtonData(): array
    {
        return [
            'label' => __('Find a field'),
            'class' => 'mageos-find-field',
            'on_click' => '',
            'sort_order' => 15,
            'data_attribute' => [
                'mage-init' => [
                    'MageOS_AdminUsability/js/form/editor' => ['form' => $this->form, 'draft' => $this->draft()]
                ]
            ]
        ];
    }

    /** Only pass metadata to the editor. Load private values on explicit review. */
    private function draft(): array
    {
        $type = explode('_form.', $this->form)[0];
        $owner = (int)$this->session->getUser()?->getId();
        if (!$this->drafts->allowed($type, $owner)) {
            return [];
        }
        $param = ['cms_page' => 'page_id', 'cms_block' => 'block_id'][$type] ?? 'id';
        $id = (int)$this->request->getParam($param);
        $identity = [$id, (int)$this->request->getParam('store')];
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
