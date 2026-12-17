/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
var config = {
    config: {
        mixins: {
            'Magento_PageBuilder/js/form/element/wysiwyg': {
                'MageOS_AdminCategories/js/mixin/stage': true
            },
            'Magento_Catalog/js/components/url-key-handle-changes': {
                'MageOS_AdminCategories/js/mixin/url-key': true
            },
            'Magento_Ui/js/form/form': {
                'MageOS_AdminCategories/js/mixin/form-events': true
            },
            'Magento_Ui/js/lib/view/utils/dom-observer': {
                'MageOS_AdminCategories/js/mixin/observer': true
            },
            'Magento_Ui/js/form/element/image-uploader': {
                'MageOS_AdminCategories/js/mixin/field-events': true
            },
            'Magento_Ui/js/form/element/wysiwyg': {
                'MageOS_AdminCategories/js/mixin/field-events': true
            },
            'Magento_Catalog/catalog/category/assign-products': {
                'MageOS_AdminCategories/js/mixin/assign-products': true
            },
            'Magento_Catalog/catalog/category/form': {
                'MageOS_AdminCategories/js/mixin/category-form': true
            }
        }
    }
};
