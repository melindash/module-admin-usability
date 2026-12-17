/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
var config = {
    // A return position can expire on an edit screen or the login page.
    deps: ['MageOS_AdminGrids/js/grid/return-position'],
    config: {
        mixins: {
            'Magento_Ui/js/grid/columns/column': {
                'MageOS_AdminGrids/js/mixin/column': true
            },
            'Magento_Ui/js/grid/controls/columns': {
                'MageOS_AdminGrids/js/mixin/columns': true
            },
            'Magento_Ui/js/grid/filters/chips': {
                'MageOS_AdminGrids/js/mixin/chips': true
            },
            'Magento_Ui/js/grid/filters/filters': {
                'MageOS_AdminGrids/js/mixin/filters': true
            },
            'Magento_Ui/js/grid/toolbar': {
                'MageOS_AdminGrids/js/mixin/toolbar': true
            }
        }
    }
};
