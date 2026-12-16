<?php
/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
declare(strict_types=1);

namespace MageOS\AdminUsability\ViewModel;

use Magento\Framework\View\Element\UiComponent\Control\ButtonProviderInterface;

/**
 * Register the finder in the existing sticky product form toolbar.
 */
class FindFieldButton implements ButtonProviderInterface
{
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
                    'MageOS_AdminUsability/js/form/find-field' => ['form' => 'product_form.product_form'],
                    'MageOS_AdminUsability/js/form/changes' => ['form' => 'product_form.product_form'],
                    'MageOS_AdminUsability/js/form/layout' => ['form' => 'product_form.product_form'],
                    'MageOS_AdminUsability/js/form/validation' => ['form' => 'product_form.product_form']
                ]
            ]
        ];
    }
}
