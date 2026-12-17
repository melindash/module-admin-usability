/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'jquery',
    'ko',
    'mage/translate',
    'uiRegistry',
    './columns/escaped-text',
    'MageOS_AdminGrids/js/grid/cell-navigation',
    'MageOS_AdminQuickLook/js/grid/product-categories',
    'text!MageOS_AdminQuickLook/template/grid/quick-look.html',
    'text!MageOS_AdminQuickLook/template/grid/quick-edit.html'
], function ($, ko, $t, registry, plainText, navigation, productCategories, template, cellTemplate) {
    'use strict';

    /** Use visible column labels, never the unfiltered data source or a cell's active markup. */
    function displayValue(column, row) {
        var value = column.getLabel(row),
            fragment;

        if (value == null || typeof value === 'object') {
            return '';
        }
        if (column.bodyTmpl === 'ui/grid/cells/html') {
            fragment = document.createElement('template');
            fragment.innerHTML = String(value).replace(/<br\s*\/?\s*>/gi, ' ');

            return fragment.content.textContent.replace(/\s+/g, ' ').trim();
        }

        return String(value);
    }

    function editField(column, row, type) {
        var initial = String(type === 'text' ? column.getLabel(row) : row[column.index]),
            context = row.admin_quick_look && row.admin_quick_look[column.index],
            options = [];

        if ((type === 'price' || column.index === 'status') && !context) {
            return null;
        }
        if (type === 'text' && column.index === 'name') {
            initial = plainText(initial);
        }
        if (type === 'price') {
            initial = context.value;
        }

        if (type === 'select') {
            if (typeof column.flatOptions !== 'function') {
                return null;
            }
            options = column.flatOptions(column.options).map(function (option) {
                return {label: option.label, value: String(option.value)};
            });
            if (!options.some(function (option) {
                return option.value === initial;
            })) {
                return null;
            }
        }

        return {
            key: column.index,
            label: type === 'price' ? $t('Base price') : column.label,
            scope: context && context.scope,
            scopeId: context && context.id,
            decimal: type === 'price' ? context.decimal : null,
            initial: initial,
            value: ko.observable(type === 'price' ? initial.replace('.', context.decimal) : initial),
            options: options
        };
    }

    /** Build an independent draft. No changes reach the grid's row objects before Save. */
    function record(actions, listing, row, editable, expanded) {
        var fields = [],
            details = [],
            action = actions.recordAction(row),
            image, title;

        listing.visibleColumns.forEach(function (column) {
            var key = column.index,
                type = actions.quickEditFields[key],
                field, value;

            if (!column.label || column === actions || key === actions.indexField) {
                return;
            }
            if (column.bodyTmpl === 'ui/grid/cells/thumbnail') {
                image = column.getSrc(row);

                return;
            }
            if (key === actions.titleField) {
                title = displayValue(column, row);
                if (actions.ns === 'product_listing') {
                    title = plainText(title);
                }
            }
            if (editable && action.index === 'edit' && type && row[key] != null) {
                field = editField(column, row, type);
                if (field) {
                    fields.push(field);

                    return;
                }
            }
            if (key !== actions.titleField) {
                value = displayValue(column, row);
                if (value !== '') {
                    details.push({label: column.label, value: value});
                }
            }
        });

        return {
            id: row[actions.indexField],
            type: actions.recordType,
            title: title || row[actions.indexField],
            image: image,
            url: action.href,
            fields: fields,
            categories: editable && action.index === 'edit' && actions.categoryUrl && actions.categorySearchUrl &&
                row.admin_quick_look && row.admin_quick_look.categories && row.store_id != null ?
                productCategories(actions, row, expanded) : null,
            details: details
        };
    }

    /** Accept the admin decimal symbol only. A grouping separator must never change the amount. */
    function priceValue(field) {
        var parts = field.value().trim().split(field.decimal);

        if (parts.length > 2 || !/^[0-9]{1,14}$/.test(parts[0]) ||
            parts.length === 2 && !/^[0-9]{1,6}$/.test(parts[1])) {
            return null;
        }

        return parts.join('.').replace(/^0+(?=\d)/, '').replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
    }

    function changes(item) {
        var values = {}, delta;

        item.fields.forEach(function (field) {
            var value = field.decimal ? priceValue(field) : field.value();

            if (value !== field.initial) {
                values[field.key] = value === null ? null : value.trim();
            }
        });

        if (item.categories && item.categories.loaded()) {
            delta = item.categories.delta();

            if (delta.add.length || delta.remove.length) {
                values.category_ids = delta;
            }
        }

        return values;
    }

    function notify(text, warning) {
        $('body').notification('add', {
            message: text,
            error: warning,
            insertMethod: function (html) {
                $('.page-main-actions').after(html);
            }
        });
    }

    function scopeLabel(listing, store) {
        var filter = registry.get(listing.parentName + '.listing_top.listing_filters.store_id'),
            option = filter && filter.getOption && filter.getOption(String(store));

        if (!store) {
            return $t('All Store Views');
        }

        return option ? option.label.trim() : $t('Store view #%1').replace('%1', store);
    }

    /** Keep the input over its cell, including when the window scrolls or an error expands the form. */
    function anchorCell(dialog, opener) {
        var input = dialog.querySelector('input, select'),
            resize = new ResizeObserver(place);

        function place() {
            var cell = opener.getBoundingClientRect(),
                left = cell.left - input.offsetLeft,
                top = cell.top + (cell.height - input.offsetHeight) / 2 - input.offsetTop;

            dialog.style.left = Math.max(8, Math.min(left, window.innerWidth - dialog.offsetWidth - 8)) + 'px';
            dialog.style.top = Math.max(8, Math.min(top, window.innerHeight - dialog.offsetHeight - 8)) + 'px';
        }

        place();
        if (input.tagName === 'INPUT') {
            input.select();
        }
        resize.observe(dialog);
        window.addEventListener('scroll', place, true);
        window.addEventListener('resize', place);
        dialog.addEventListener('close', function () {
            resize.disconnect();
            window.removeEventListener('scroll', place, true);
            window.removeEventListener('resize', place);
        });
    }

    function openPanel(actions, listing, editor, row, opener, column, options) {
        var dialog = document.createElement('dialog'),
            source = actions.source(),
            grid = opener.closest('[data-role="grid"]'),
            store = Number(row.store_id),
            url = actions.quickSaveUrl || editor && editor.clientConfig.saveUrl,
            current = ko.observable(),
            saving = ko.observable(false),
            message = ko.observable(''),
            error = ko.observable(''),
            position = ko.observable(0),
            total = ko.observable(0),
            continuous = ko.observable(!!(options && options.continuous)),
            rows, field, destination,
            dirty = ko.pureComputed(function () {
                return Object.keys(changes(current())).length > 0;
            });

        function focusTargets() {
            if (!column) {
                return Array.from(grid.querySelectorAll('.action-quick-look'));
            }

            return navigation.column(grid, column.index);
        }

        function focusInput() {
            var control = dialog.querySelector('.grid-cell-value');

            control.focus();
            if (control.tagName === 'INPUT') {
                control.select();
            }
        }

        /** Never open a replacement row when a sort or filter removed the intended product. */
        function continueEditing() {
            var button = navigation.column(grid, destination.field).find(function (candidate) {
                    return candidate.dataset.recordId === destination.id;
                }),
                item = listing.rows.find(function (candidate) {
                    return String(candidate[actions.indexField]) === destination.id &&
                        Number(candidate.store_id) === store;
                }),
                nextColumn = listing.visibleColumns.find(function (candidate) {
                    return candidate.index === destination.field;
                });

            if (!button || !item || !nextColumn || !actions.canEditCell(nextColumn, item) || actions.isInlineEditing()) {
                return false;
            }
            navigation.focus(button);
            openPanel(actions, listing, null, item, button, nextColumn, {continuous: true});

            return true;
        }

        function show(item) {
            var previous = current() && current().categories,
                expanded = previous && previous.open();

            if (previous) {
                previous.dispose();
            }
            rows = listing.rows.filter(function (candidate) {
                return actions.recordAction(candidate) &&
                    (!actions.quickSaveUrl || Number(candidate.store_id) === store);
            });
            position(rows.indexOf(item));
            total(rows.length);
            message('');
            error('');
            current(record(actions, listing, item, !!url, expanded));
            dialog.querySelector('.quick-look-body').scrollTop = 0;
        }

        function canLeave() {
            return !saving() && (!dirty() || window.confirm($t('Discard your unsaved changes?')));
        }

        function move(step) {
            var next = rows[position() + step];

            if (next && canLeave()) {
                show(next);
            }
        }

        function close() {
            if (canLeave()) {
                dialog.close();
            }
        }

        function openRecord() {
            if (!canLeave()) {
                return false;
            }
            actions.rememberPosition(current().id);
            window.removeEventListener('beforeunload', beforeUnload);
            dialog.close();

            return true;
        }

        function beforeUnload(event) {
            if (dirty() || saving()) {
                event.preventDefault();
                event.returnValue = true;
            }
        }

        function refresh(id, nextId, nextCell) {
            source.storage().clearRequests();
            source.reload({refresh: true}).done(function () {
                // Sorting and filters can both change the row indices after saving.
                var find = function (recordId) {
                        return listing.rows.find(function (item) {
                            return item[actions.indexField] === recordId && actions.recordAction(item);
                        });
                    },
                    next = nextId !== undefined && find(nextId),
                    updated = next || find(id),
                    field;

                saving(false);
                if (column && (updated || nextCell)) {
                    destination = nextCell;
                    dialog.close();
                } else if (updated) {
                    show(updated);
                    if (next) {
                        message($t('Previous record saved.'));
                        field = dialog.querySelector('input, select');
                        if (field) {
                            field.focus();
                        }
                    } else {
                        message(nextId === undefined ? $t('Changes saved.') :
                            $t('Changes saved. The next record is no longer on this page.'));
                    }
                } else {
                    dialog.close();
                    notify($t('Changes saved. The record is no longer on this page.'), false);
                }
            }).fail(function () {
                saving(false);
                dialog.close();
                notify($t('Changes saved. Refresh the grid to see the updated record.'), true);
            });
        }

        function step(event) {
            var next;

            event.preventDefault();
            if (saving() || event.repeat) {
                return;
            }
            next = navigation.neighbor(opener, event.key, event.shiftKey);
            if (!dirty()) {
                destination = next;
                dialog.close();
            } else {
                save(false, next);
            }
        }

        function save(advance, nextCell) {
            var item = current(),
                next = !column && advance && rows[position() + 1],
                values = changes(item),
                original = {},
                payload = {items: {}, isAjax: true};

            if (saving() || !dirty()) {
                return;
            }
            message('');
            if (values.price === null) {
                error($t('Enter a non-negative base price with up to six decimal places and no grouping separators.'));

                return;
            }
            if (Object.values(values).some(function (value) {
                return !value;
            })) {
                error($t('Enter a value for each required field.'));

                return;
            }
            item.fields.forEach(function (field) {
                if (field.key in values) {
                    original[field.key] = field.initial;
                    if (field.scopeId) {
                        payload.scopes = payload.scopes || {};
                        payload.scopes[field.key] = field.scopeId;
                    }
                }
            });
            if (actions.quickSaveUrl) {
                payload.store = store;
                payload.original = original;
                if (values.category_ids) {
                    original.category_ids = item.categories.revision();
                }
            } else {
                payload.mageos_quick_look = original;
            }
            payload.items[item.id] = values;
            saving(true);
            error('');
            $.ajax({type: 'POST', url: url, data: payload, dataType: 'json'}).done(function (data) {
                if (data && data.error === false) {
                    if (data.indexWarning) {
                        notify($t('Product saved. The price index could not be refreshed. Check the indexers.'), true);
                    }
                    refresh(item.id, next ? next[actions.indexField] : undefined, column && nextCell);

                    return;
                }
                saving(false);
                if (column) {
                    focusInput();
                }
                error(data && Array.isArray(data.messages) && data.messages.join(' ') ||
                    $t('Could not save the changes. Check the record and try again.'));
            }).fail(function () {
                saving(false);
                if (column) {
                    focusInput();
                }
                error($t('Could not confirm the save. Check the record before retrying.'));
            });
        }

        if (column) {
            field = editField(column, row, actions.quickEditFields[column.index]);
            if (!field) {
                notify($t('Open the full record to edit this value.'), true);

                return;
            }
            // A status or price change can move this row outside the active filters.
            position(focusTargets().indexOf(opener));
            current({
                id: row[actions.indexField],
                title: actions.recordTitle ? actions.recordTitle(row) : row[actions.titleField],
                fields: [field]
            });
            dialog.className = 'grid-cell-editor';
            dialog.setAttribute('aria-label', opener.getAttribute('aria-label'));
            dialog.innerHTML = cellTemplate;
        } else {
            dialog.className = 'grid-quick-look';
            dialog.setAttribute('aria-label', $t('Quick look'));
            dialog.innerHTML = template;
            show(row);
        }
        document.body.appendChild(dialog);
        ko.applyBindings({
            $t: $t,
            current: current,
            position: position,
            total: total,
            saving: saving,
            dirty: dirty,
            message: message,
            error: error,
            close: close,
            move: move,
            openRecord: openRecord,
            continuous: continuous,
            focusInput: focusInput,
            save: save.bind(null, false, null),
            saveNext: save.bind(null, true),
            scope: actions.quickSaveUrl ? scopeLabel(listing, store) : ''
        }, dialog);

        window.addEventListener('beforeunload', beforeUnload);
        dialog.addEventListener('cancel', function (event) {
            event.preventDefault();
            close();
        });
        dialog.addEventListener('keydown', function (event) {
            if (event.isComposing || event.keyCode === 229) {
                return;
            }
            if (event.key === 'Escape' && event.target.closest('.category-picker') &&
                current().categories.query()) {
                event.preventDefault();
                current().categories.clear();
                dialog.querySelector('.category-picker-search').focus();

                return;
            }
            // WebKit consumes Escape in search fields without sending the dialog a cancel event.
            if (event.key === 'Escape' && event.target.matches('.category-picker-search')) {
                event.preventDefault();
                close();

                return;
            }
            if (column && continuous() && event.target.matches('.grid-cell-value') &&
                !event.ctrlKey && !event.metaKey && !event.altKey && ['Enter', 'Tab'].includes(event.key)) {
                step(event);
            } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's' ||
                column && event.key === 'Enter' && event.target.matches('input.grid-cell-value')) {
                event.preventDefault();
                if (!event.repeat) {
                    save();
                }
            } else if (!column && !event.target.matches('input, select, textarea') && !event.altKey &&
                !event.ctrlKey && !event.metaKey && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
                event.preventDefault();
                move(event.key === 'ArrowLeft' ? -1 : 1);
            }
        });
        dialog.addEventListener('click', function (event) {
            if (event.target === dialog) {
                close();
            }
        });
        dialog.addEventListener('close', function () {
            var buttons = focusTargets(),
                active = buttons.find(function (button) {
                    return button.dataset.recordId === String(current().id);
                });

            window.removeEventListener('beforeunload', beforeUnload);
            if (current().categories) {
                current().categories.dispose();
            }
            ko.removeNode(dialog);
            dirty.dispose();
            if (destination) {
                if (continueEditing()) {
                    return;
                }
                notify($t('Editing stopped. The next cell is no longer available on this page.'), false);
            }
            active = active || buttons[Math.min(position(), buttons.length - 1)] || opener;
            if (column && active.isConnected) {
                navigation.focus(active);
            } else {
                active.focus({preventScroll: true});
            }
        });
        dialog.showModal();
        if (column) {
            anchorCell(dialog, opener);
            if (options && options.replace) {
                field.value(options.replace);
                dialog.querySelector('.grid-cell-value').setSelectionRange(1, 1);
            }
        }
    }

    return openPanel;
});
