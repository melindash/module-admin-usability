/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'jquery',
    'ko',
    'mage/translate',
    'uiRegistry',
    'text!MageOS_AdminUsability/template/grid/bulk-edit.html'
], function ($, ko, $t, registry, template) {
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

    function open(url, selection, ids) {
        var dialog = document.createElement('dialog'),
            source = ids.source(),
            data = selectionData(selection),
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
            dialog.querySelector('select').focus();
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

        function review() {
            if (busy() || !value() || preview()) {
                return;
            }
            request($.extend({}, data, {operation: 'preview', field: field(), value: value()}), function (result) {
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
                var message = $t('Products updated: %1').replace('%1', result.updated);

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

        dialog.className = 'mageos-bulk-edit';
        dialog.setAttribute('aria-label', $t('Bulk edit products'));
        dialog.innerHTML = template;
        document.body.appendChild(dialog);
        ko.applyBindings({
            $t: $t,
            total: selection.total,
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
        dialog.addEventListener('cancel', function (event) {
            event.preventDefault();
            close();
        });
        dialog.addEventListener('close', function () {
            subscription.dispose();
            ko.removeNode(dialog);
            all.dispose();
            eligible.dispose();
            checked.dispose();
            options.dispose();
        });
        dialog.showModal();
    }

    return open;
});
