/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['jquery', 'mage/adminhtml/events'], function ($, events) {
    'use strict';

    // Magento binds anonymous functions and returns no subscription token. Compare
    // identities only across this field's synchronous initialization.
    function listeners() {
        var handlers = typeof $._data === 'function' && $._data(window, 'events') || {},
            registered = events.arrEvents && events.arrEvents.wysiwygEditorInitialized;

        return (handlers.fileDeleted || []).filter(function (item) {
            return item.namespace === 'mediabrowser';
        }).concat(Array.isArray(registered) ? registered : []);
    }

    return function (Field) {
        return Field.extend({
            initialize: function (config) {
                var before, result;

                if (!config || !config.name || !config.name.startsWith('category_form.category_form.')) {
                    return this._super();
                }
                before = listeners();
                result = this._super();
                this.categoryListeners = listeners().filter(function (item) {
                    return !before.includes(item);
                });

                return result;
            },

            destroy: function () {
                // Cleanup relies on core internals; a failure there must not stop core's own destroy.
                try {
                    (this.categoryListeners || []).forEach(function (item) {
                        if (item.handler) {
                            $(window).off('fileDeleted.mediabrowser', item.handler);
                        } else if (typeof events.removeEventHandler === 'function') {
                            events.removeEventHandler('wysiwygEditorInitialized', item.method);
                        }
                    });
                } catch (error) {
                    // The retiring field keeps a handler until the next full page load.
                }

                return this._super();
            }
        });
    };
});
