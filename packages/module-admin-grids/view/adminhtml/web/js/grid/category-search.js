/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['jquery', 'ko', 'mage/translate'], function ($, ko, $t) {
    'use strict';

    /** Keep category search behaviour consistent across individual and bulk edits. */
    return function (url, store, remember) {
        var query = ko.observable(''),
            results = ko.observableArray([]),
            hint = ko.observable(''),
            timer, searching, disposed;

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
                    type: 'POST',
                    url: url,
                    data: {q: term, store: store, form_key: window.FORM_KEY, isAjax: true},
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

        var subscription = query.subscribe(search);

        return {
            query: query,
            results: results,
            hint: hint,
            scope: store ? $t('Showing this store’s tree. Assignments apply across store views.') :
                $t('Assignments apply across store views.'),
            clear: function () {
                query('');
            },
            dispose: function () {
                disposed = true;
                subscription.dispose();
                stopSearch();
            }
        };
    };
});
