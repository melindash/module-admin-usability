/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'jquery',
    'ko',
    'mage/translate',
    'uiRegistry',
    'MageOS_AdminBulkEdit/js/grid/bulk-categories',
    'text!MageOS_AdminBulkEdit/template/grid/bulk-edit.html'
], function ($, ko, $t, registry, bulkCategories, template) {
    'use strict';

    /** Preserve the grid's selection across pages, including Select All with exceptions. */
    function selectionData(selection) {
        var data = $.extend(true, {}, selection.params);

        data.count = selection.total;
        if (selection.excludeMode) {
            data.excluded = selection.excluded.length ? selection.excluded.slice() : 'false';
        } else {
            data.selected = selection.selected.slice();
        }

        return data;
    }

    function open(url, selection, ids, searchUrl) {
        var dialog = document.createElement('dialog'),
            source = ids.source(),
            data = selectionData(selection),
            categoryMode = !!searchUrl,
            title = categoryMode ? $t('Edit categories') : $t('Bulk edit products'),
            picker = ko.observable(null),
            field = ko.observable('status'),
            value = ko.observable(''),
            preview = ko.observable(null),
            rows = ko.observableArray([]),
            busy = ko.observable(false),
            error = ko.observable(''),
            success = ko.observable(''),
            fields = [
                {key: 'status', label: $t('Status')},
                {key: 'visibility', label: $t('Visibility')},
                {key: 'price', label: $t('Base price')}
            ],
            options = ko.pureComputed(function () {
                var column = registry.get(ids.parentName + '.' + field());

                return field() === 'price' ? [] : column.flatOptions(column.options).map(function (option) {
                    return {value: String(option.value), label: option.label};
                });
            }),
            ready = ko.pureComputed(function () {
                var changes = picker() && picker().changes();

                return categoryMode ? !!changes && !!(changes.add.length || changes.remove.length) && !picker().over()
                    : !!value();
            }),
            checked = ko.pureComputed(function () {
                return rows().filter(function (row) {
                    return row.include();
                }).map(function (row) {
                    return row.id;
                });
            }),
            eligible = ko.pureComputed(function () {
                return rows().filter(function (row) {
                    return !row.reason;
                });
            }),
            all = ko.pureComputed({
                read: function () {
                    return eligible().length > 0 && checked().length === eligible().length;
                },
                write: function (include) {
                    eligible().forEach(function (row) {
                        row.include(include);
                    });
                }
            }),
            subscription = field.subscribe(function () {
                value('');
                error('');
            });

        function close() {
            if (!busy()) {
                dialog.close();
            }
        }

        function edit() {
            preview(null);
            rows([]);
            error('');
            if (!categoryMode || picker()) {
                dialog.querySelector(categoryMode ? '.bulk-category-search' : 'select').focus();
            }
        }

        function failed(message) {
            busy(false);
            edit();
            error(message);
        }

        function request(params, done) {
            busy(true);
            error('');
            $.ajax({
                type: 'POST',
                url: url,
                data: $.extend({isAjax: true}, params),
                dataType: 'json'
            }).done(function (result) {
                if (!result || result.error !== false) {
                    failed(result && result.message || $t('Could not verify the changes. Refresh the grid.'));

                    return;
                }
                done(result);
            }).fail(function () {
                failed(params.operation === 'apply' ?
                    $t('Could not confirm the update. Check the grid before trying again.') :
                    $t('Could not load the preview. Try again.'));
            });
        }

        function loadCategories() {
            request($.extend({}, data, {operation: 'load'}), function (result) {
                picker(bulkCategories(searchUrl, Number(selection.total), result));
                busy(false);
                dialog.querySelector('.bulk-category-search').focus();
            });
        }

        function review() {
            var proposal;

            if (busy() || !ready() || preview()) {
                return;
            }
            proposal = categoryMode ? {changes: picker().changes(), revision: picker().revision} :
                {field: field(), value: value()};
            request($.extend({}, data, {operation: 'preview'}, proposal), function (result) {
                var toggle;

                rows(result.rows.map(function (row) {
                    row.include = ko.observable(!row.reason);

                    return row;
                }));
                preview(result);
                busy(false);
                toggle = dialog.querySelector('thead input');
                ko.computed(function () {
                    toggle.indeterminate = checked().length > 0 && !all();
                }, null, {disposeWhenNodeIsRemoved: toggle});
                dialog.querySelector('.bulk-review').focus();
            });
        }

        function apply() {
            if (busy() || !preview() || !checked().length) {
                return;
            }
            request({operation: 'apply', token: preview().token, ids: checked()}, function (result) {
                var message = result.scheduled ?
                    $t('Category changes for %1 products are scheduled. Track them under System > Action Logs > Bulk Actions.')
                        .replace('%1', result.updated) :
                    $t('Products updated: %1').replace('%1', result.updated);

                success(message);
                preview(null);
                rows([]);
                ids.deselectAll();
                source.storage().clearRequests();
                source.reload({refresh: true}).fail(function () {
                    error($t('Refresh the grid to see the updated products.'));
                }).always(function () {
                    if (result.indexWarning) {
                        error($t('The price index could not be refreshed. Check the indexers.'));
                    }
                    busy(false);
                    dialog.querySelector('.bulk-done').focus();
                });
            });
        }

        dialog.className = 'mageos-bulk-edit' + (categoryMode ? ' mageos-bulk-categories' : '');
        dialog.setAttribute('aria-label', title);
        dialog.innerHTML = template;
        document.body.appendChild(dialog);
        ko.applyBindings({
            $t: $t,
            total: selection.total,
            title: title,
            categoryMode: categoryMode,
            picker: picker,
            ready: ready,
            retry: loadCategories,
            fields: fields,
            field: field,
            options: options,
            value: value,
            busy: busy,
            error: error,
            success: success,
            preview: preview,
            rows: rows,
            all: all,
            eligible: eligible,
            checked: checked,
            review: review,
            edit: edit,
            apply: apply,
            close: close
        }, dialog);
        dialog.addEventListener('keydown', function (event) {
            if (event.key !== 'Escape' || event.isComposing || event.keyCode === 229) {
                return;
            }
            if (picker() && !preview() && !success() && picker().lookup.query()) {
                event.preventDefault();
                picker().lookup.clear();
                dialog.querySelector('.bulk-category-search').focus();
            } else if (event.target.matches('.bulk-category-search')) {
                // WebKit consumes Escape in search fields without sending the dialog a cancel event.
                event.preventDefault();
                close();
            }
        });
        dialog.addEventListener('cancel', function (event) {
            event.preventDefault();
            close();
        });
        dialog.addEventListener('close', function () {
            subscription.dispose();
            ready.dispose();
            if (picker()) {
                picker().dispose();
            }
            ko.removeNode(dialog);
            all.dispose();
            eligible.dispose();
            checked.dispose();
            options.dispose();
        });
        dialog.showModal();
        if (categoryMode) {
            loadCategories();
        }
    }

    return open;
});
