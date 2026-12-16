<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminUsability\ViewModel;

use Magento\Framework\App\RequestInterface;
use Magento\Framework\View\Element\UiComponent\Control\ButtonProviderInterface;

/** Register the editor context and field tools in the active toolbar. */
class FindFieldButton implements ButtonProviderInterface
{
    public const COMPONENT = 'MageOS_AdminUsability/js/form/editor';

    /**
     * @param RequestInterface $request
     * @param string $form
     */
    public function __construct(
        private readonly RequestInterface $request,
        private readonly string $form = 'product_form.product_form'
    ) {
    }

    /**
     * @inheritdoc
     */
    public function getButtonData(): array
    {
        $type = explode('_form.', $this->form)[0];
        $param = ['cms_page' => 'page_id', 'cms_block' => 'block_id'][$type] ?? 'id';
        $context = [
            'form' => $this->form,
            'type' => $type,
            'recordId' => (int)$this->request->getParam($param),
            'storeId' => (int)$this->request->getParam('store')
        ];
        return [
            'label' => __('Find a field'),
            'class' => 'mageos-find-field',
            'on_click' => '',
            'sort_order' => 15,
            'data_attribute' => ['mage-init' => [self::COMPONENT => $context]]
        ];
    }
}
