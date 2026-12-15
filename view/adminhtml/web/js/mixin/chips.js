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

                if (this.template === 'ui/grid/filters/chips') {
                    this.template = 'MageOS_AdminUsability/grid/filters/chips';
                }

                return this;
            }
        });
    };
});
