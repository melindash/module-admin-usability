/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
var config = {
    config: {
        mixins: {
            'Magento_Catalog/catalog/category/assign-products': {
                'MageOS_AdminCategories/js/mixin/assign-products': true
            },
            'Magento_Catalog/catalog/category/form': {
                'MageOS_AdminCategories/js/mixin/category-form': true
            }
        }
    }
};
