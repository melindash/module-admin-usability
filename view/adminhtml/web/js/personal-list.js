/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([], function () {
    'use strict';

    /** Store identifiers only. Never share a fallback key across unsigned or unknown users. */
    function create(name, user) {
        var header = document.querySelector('.menu-shortcuts[data-user-id]'),
            id = user || header && header.dataset.userId,
            key = id && 'mageos.admin.' + id + '.' + name,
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
