/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['Magento_Ui/js/grid/tree-massactions'], function (MassActions) {
    'use strict';

    return MassActions.extend({
        initObservable: function () {
            this._super();

            // Bind directly to this menu. A replacement component never receives inert actions.
            if (typeof this.openBulkEdit === 'function') {
                (this.mageosBulkActions || []).forEach(function (action) {
                    this.addAction(Object.assign({}, action, {callback: this.openBulkEdit.bind(this)}));
                }, this);
            }

            return this;
        },

        openBulkEdit: function (action, selections) {
            var ids = this.selections(),
                searchUrl = action.categorySearchUrl;

            require(['MageOS_AdminBulkEdit/js/grid/bulk-edit'], function (open) {
                open(action.url, selections, ids, searchUrl);
            });
        }
    });
});
