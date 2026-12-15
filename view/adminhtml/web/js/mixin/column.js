/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([], function () {
    'use strict';

    return function (Component) {
        return Component.extend({
            initObservable: function () {
                return this._super().observe('pinned');
            },

            initFieldClass: function () {
                this._super();
                this.fieldClass._pinned = this.pinned;

                return this;
            },

            getHeader: function () {
                var template = this._super();

                return template === 'ui/grid/columns/text' && this.pinned() ?
                    'MageOS_AdminUsability/grid/columns/text' : template;
            }
        });
    };
});
