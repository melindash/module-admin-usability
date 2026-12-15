/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['jquery', 'ko', 'mage/translate'], function ($, ko, $t) {
    'use strict';

    /** Each product owns its requests and draft, even when Save and Next reloads the grid. */
    return function (actions, row, expanded) {
        var store = Number(row.store_id),
            open = ko.observable(!!expanded),
            loaded = ko.observable(false),
            error = ko.observable(''),
            query = ko.observable(''),
            results = ko.observableArray([]),
            hint = ko.observable(''),
            selected = ko.observableArray([]),
            categories = new Map(),
            original = [],
            revision, timer, loading, searching, disposed,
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
                if (query().trim()) {
                    return results();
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

        function stopSearch() {
            clearTimeout(timer);
            if (searching && searching.state() === 'pending') {
                searching.abort();
                searching = null;
            }
        }

        function search(value) {
            var term = value.trim();

            stopSearch();
            results([]);
            hint('');
            if (!term) {
                return;
            }
            if (term.length < 2 && !/^\d+$/.test(term)) {
                hint($t('Type at least two characters or enter a category ID.'));

                return;
            }
            hint($t('Searching…'));
            timer = setTimeout(function () {
                searching = $.ajax({
                    type: 'GET',
                    url: actions.categorySearchUrl,
                    data: {q: term, store: store, isAjax: true},
                    dataType: 'json'
                }).done(function (data) {
                    if (disposed || query().trim() !== term) {
                        return;
                    }
                    if (!data || !Array.isArray(data.items)) {
                        hint($t('Could not search categories. Try again.'));

                        return;
                    }
                    remember(data.items);
                    results(data.items);
                    hint(data.more ? $t('Showing the first 10 matches. Narrow your search for more.') :
                        data.items.length ? '' : $t('No matching categories.'));
                }).fail(function (xhr, status) {
                    if (status !== 'abort' && query().trim() === term) {
                        hint($t('Could not search categories. Try again.'));
                    }
                });
            }, 250);
        }

        query.subscribe(search);
        if (open()) {
            load();
        }

        return {
            open: open,
            loaded: loaded,
            error: error,
            query: query,
            selected: selected,
            shown: shown,
            hint: hint,
            scope: store ? $t('Showing this store’s tree. Assignments apply across store views.') :
                $t('Assignments apply across store views.'),
            toggle: function () {
                open(!open());
                if (open() && !loading) {
                    load();
                }
            },
            retry: load,
            clear: function () {
                query('');
            },
            delta: delta,
            revision: function () {
                return revision;
            },
            dispose: function () {
                disposed = true;
                stopSearch();
                if (loading && loading.state() === 'pending') {
                    loading.abort();
                }
                delta.dispose();
                shown.dispose();
            }
        };
    };
});
