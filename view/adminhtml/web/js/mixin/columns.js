/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([], function () {
    'use strict';

    return function (Component) {
        return Component.extend({
            initConfig: function () {
                this._super();

                if (this.template === 'ui/grid/controls/columns') {
                    this.template = 'MageOS_AdminUsability/grid/controls/columns';
                }

                return this;
            },

            getPinControl: function () {
                return this.elems().find(function (column) {
                    return typeof column.getPinOptions === 'function';
                });
            },

            reset: function () {
                var control = this.getPinControl();

                this._super();
                if (control) {
                    control.applyState('default', 'pinnedColumn');
                }

                return this;
            },

            cancel: function () {
                var control = this.getPinControl();

                this._super();
                if (control) {
                    control.applyState('', 'pinnedColumn');
                }

                return this;
            }
        });
    };
});
