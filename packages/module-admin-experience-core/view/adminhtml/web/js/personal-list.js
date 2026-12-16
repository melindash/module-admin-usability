/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([], function () {
    'use strict';

    /** Resolve the scope when a list opens, independently of any optional feature. */
    function currentScope() {
        var context = document.getElementById('mageos-admin-context'),
            scope = context && context.dataset.preferenceScope;

        return scope && scope !== '0' ? scope : null;
    }

    /** A key builder lets consumers preserve their existing per-admin storage format. */
    function create(name, user = currentScope()) {
        var key = user && (typeof name === 'function' ? name(user) : 'mageos.admin.' + user + '.' + name),
            items = [];

        try {
            items = key && JSON.parse(localStorage.getItem(key));
        } catch (error) {
            items = [];
        }
        items = Array.isArray(items) ? Array.from(new Set(items.filter(function (item) {
            return typeof item === 'string' && item.length > 0;
        }))) : [];

        return {
            read: function () {
                return items.slice();
            },
            write: function (values) {
                items = values.slice();
                try {
                    if (key) {
                        localStorage.setItem(key, JSON.stringify(items));

                        return true;
                    }
                } catch (error) {
                    // Keep the current page functional even when storage is blocked.
                }

                return false;
            }
        };
    }

    /** Swap two visible entries without moving preferences for absent attributes or sections. */
    function swap(values, first, second) {
        var a = values.indexOf(first), b = values.indexOf(second);

        if (a !== -1 && b !== -1) {
            values[a] = second;
            values[b] = first;
        }

        return values;
    }

    return {create: create, swap: swap};
});
