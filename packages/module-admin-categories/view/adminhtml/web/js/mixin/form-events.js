/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['mageUtils'], function (utils) {
    'use strict';

    var bus = 'Magento_PageBuilder/js/events';

    return function (Form) {
        return Form.extend({
            initialize: function (config) {
                var events, on, ns;

                // Page Builder is optional. Its form mixin registers one anonymous listener
                // during initialization. Give it an instance namespace for events.off().
                if (!config || config.name !== 'category_form.category_form' || !require.defined(bus)) {
                    return this._super();
                }
                events = require(bus);
                if (typeof events.on !== 'function' || typeof events.off !== 'function') {
                    return this._super();
                }
                ns = this.categoryRegistration = utils.uniqueid();
                on = events.on;
                events.on = function (name, fn, scope) {
                    return on.call(this, name, fn, name === 'pagebuilder:register' && !scope ? ns : scope);
                };
                try {
                    return this._super();
                } finally {
                    events.on = on;
                }
            },

            destroy: function () {
                if (this.categoryRegistration) {
                    require(bus).off(this.categoryRegistration);
                }

                return this._super();
            }
        });
    };
});
