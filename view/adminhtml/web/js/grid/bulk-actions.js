/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['Magento_Ui/js/grid/tree-massactions'], function (MassActions) {
    'use strict';

    return MassActions.extend({
        openBulkEdit: function (action, selections) {
            var ids = this.selections(),
                searchUrl = action.type === 'mageos_bulk_categories' && this.categorySearchUrl;

            require(['MageOS_AdminUsability/js/grid/bulk-edit'], function (open) {
                open(action.url, selections, ids, searchUrl);
            });
        }
    });
});
