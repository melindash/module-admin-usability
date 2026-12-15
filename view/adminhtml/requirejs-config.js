/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
var config = {
    config: {
        mixins: {
            'Magento_Ui/js/grid/columns/column': {
                'MageOS_AdminUsability/js/mixin/column': true
            },
            'Magento_Ui/js/grid/controls/columns': {
                'MageOS_AdminUsability/js/mixin/columns': true
            },
            'Magento_Ui/js/grid/filters/chips': {
                'MageOS_AdminUsability/js/mixin/chips': true
            },
            'Magento_Ui/js/grid/filters/filters': {
                'MageOS_AdminUsability/js/mixin/filters': true
            },
            'Magento_Ui/js/grid/toolbar': {
                'MageOS_AdminUsability/js/mixin/toolbar': true
            },
            'Magento_Catalog/catalog/category/assign-products': {
                'MageOS_AdminUsability/js/mixin/assign-products': true
            },
            'Magento_Catalog/catalog/category/form': {
                'MageOS_AdminUsability/js/mixin/category-form': true
            }
        }
    }
};
