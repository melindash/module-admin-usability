<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminUsability\ViewModel;

use Magento\Framework\View\Element\UiComponent\Control\ButtonProviderInterface;

/**
 * Register the finder in the active editor toolbar.
 */
class FindFieldButton implements ButtonProviderInterface
{
    /**
     * @param string $form
     */
    public function __construct(private readonly string $form = 'product_form.product_form')
    {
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
                    'MageOS_AdminUsability/js/form/editor' => ['form' => $this->form]
                ]
            ]
        ];
    }
}
