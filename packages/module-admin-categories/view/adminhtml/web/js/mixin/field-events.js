/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['jquery', 'mage/adminhtml/events'], function ($, events) {
    'use strict';

    // Magento binds anonymous functions and returns no subscription token. Compare
    // identities only across this field's synchronous initialization.
    function listeners() {
        var handlers = typeof $._data === 'function' && $._data(window, 'events') || {};

        return (handlers.fileDeleted || []).filter(function (item) {
            return item.namespace === 'mediabrowser';
        }).concat(events.arrEvents.wysiwygEditorInitialized || []);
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
                (this.categoryListeners || []).forEach(function (item) {
                    if (item.handler) {
                        $(window).off('fileDeleted.mediabrowser', item.handler);
                    } else {
                        events.removeEventHandler('wysiwygEditorInitialized', item.method);
                    }
                });

                return this._super();
            }
        });
    };
});
