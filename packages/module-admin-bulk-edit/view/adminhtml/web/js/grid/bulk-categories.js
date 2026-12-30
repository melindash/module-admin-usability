/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'ko',
    'mage/translate',
    'MageOS_AdminGrids/js/grid/category-search'
], function (ko, $t, categorySearch) {
    'use strict';

    ko.bindingHandlers.mageosMixedCategory = {
        update: function (element, valueAccessor) {
            element.indeterminate = ko.unwrap(valueAccessor());
        }
    };

    /** Leave mixed assignments alone unless the user explicitly checks or clears them. */
    function choice(item, total) {
        var count = item.count || 0,
            change = ko.observable(''),
            mixed = count > 0 && count < total;

        return {
            id: item.id,
            name: item.name,
            path: item.path,
            count: $t('%1 of %2 assigned').replace('%1', count).replace('%2', total),
            change: change,
            mixed: ko.pureComputed(function () {
                return mixed && !change();
            }),
            checked: ko.pureComputed({
                read: function () {
                    return change() ? change() === 'add' : count === total;
                },
                write: function (checked) {
                    change(checked ? (count === total ? '' : 'add') : (count ? 'remove' : ''));
                }
            }),
            actionLabel: ko.pureComputed(function () {
                return change() ? $t('Undo') : $t('Remove from all');
            }),
            toggleChange: function (item, event) {
                var row = event.currentTarget.closest('li'),
                    search = row.closest('.bulk-categories').querySelector('.bulk-category-search');

                change(change() ? '' : 'remove');
                // A mixed row keeps the same button. Other rows lose it, or disappear on Undo.
                if (!mixed) {
                    (row.isConnected ? row.querySelector('input') : search).focus();
                }
            }
        };
    }

    return function (url, total, data) {
        var categories = new Map(),
            choices = ko.observableArray([]),
            lookup = categorySearch(url, data.store, remember),
            changes = ko.pureComputed(function () {
                var result = {add: [], remove: []};

                choices().forEach(function (item) {
                    if (item.change()) {
                        result[item.change()].push(item.id);
                    }
                });

                return result;
            }),
            over = ko.pureComputed(function () {
                return changes().add.length + changes().remove.length > data.limit;
            }),
            assigned = data.items.map(function (item) {
                return item.id;
            });

        function remember(items) {
            items.forEach(function (item) {
                if (!categories.has(item.id)) {
                    categories.set(item.id, choice(item, total));
                    choices.push(categories.get(item.id));
                }
            });
        }

        remember(data.items);

        return {
            revision: data.revision,
            lookup: lookup,
            changes: changes,
            over: over,
            limitMessage: $t('Change up to %1 categories at a time.').replace('%1', data.limit),
            shown: ko.pureComputed(function () {
                if (lookup.query().trim()) {
                    return lookup.results().map(function (item) {
                        return categories.get(item.id);
                    });
                }

                return changes().add.filter(function (id) {
                    return !assigned.includes(id);
                }).concat(assigned).map(function (id) {
                    return categories.get(id);
                });
            }),
            dispose: function () {
                lookup.dispose();
                changes.dispose();
                over.dispose();
                this.shown.dispose();
            }
        };
    };
});
