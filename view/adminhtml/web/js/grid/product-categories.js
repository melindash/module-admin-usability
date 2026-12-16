/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'jquery',
    'ko',
    'mage/translate',
    'MageOS_AdminUsability/js/grid/category-search'
], function ($, ko, $t, categorySearch) {
    'use strict';

    /** Each product owns its requests and draft, even when Save and Next reloads the grid. */
    return function (actions, row, expanded) {
        var store = Number(row.store_id),
            open = ko.observable(!!expanded),
            loaded = ko.observable(false),
            error = ko.observable(''),
            lookup = categorySearch(actions.categorySearchUrl, store, remember),
            selected = ko.observableArray([]),
            categories = new Map(),
            original = [],
            revision, loading, disposed,
            delta = ko.pureComputed(function () {
                var ids = selected();

                return {
                    add: ids.filter(function (id) {
                        return !original.includes(id);
                    }),
                    remove: original.filter(function (id) {
                        return !ids.includes(id);
                    })
                };
            }),
            shown = ko.pureComputed(function () {
                if (lookup.query().trim()) {
                    return lookup.results();
                }

                return delta().add.concat(original).map(function (id) {
                    return categories.get(id);
                });
            });

        function remember(items) {
            items.forEach(function (item) {
                categories.set(item.id, item);
            });
        }

        function load() {
            error('');
            loading = $.ajax({
                type: 'GET',
                url: actions.categoryUrl,
                data: {id: row[actions.indexField], store: store, isAjax: true},
                cache: false,
                dataType: 'json'
            }).done(function (data) {
                if (disposed) {
                    return;
                }
                if (!data || !Array.isArray(data.items) || !data.revision) {
                    error(data && data.message || $t('Could not load categories.'));

                    return;
                }
                remember(data.items);
                revision = data.revision;
                original = data.items.map(function (item) {
                    return item.id;
                });
                selected(original.slice());
                loaded(true);
            }).fail(function (xhr, status) {
                if (status !== 'abort') {
                    error($t('Could not load categories.'));
                }
            });
        }

        if (open()) {
            load();
        }

        return {
            open: open,
            loaded: loaded,
            error: error,
            query: lookup.query,
            selected: selected,
            shown: shown,
            hint: lookup.hint,
            scope: lookup.scope,
            toggle: function () {
                open(!open());
                if (open() && !loading) {
                    load();
                }
            },
            retry: load,
            clear: lookup.clear,
            delta: delta,
            revision: function () {
                return revision;
            },
            dispose: function () {
                disposed = true;
                lookup.dispose();
                if (loading && loading.state() === 'pending') {
                    loading.abort();
                }
                delta.dispose();
                shown.dispose();
            }
        };
    };
});
