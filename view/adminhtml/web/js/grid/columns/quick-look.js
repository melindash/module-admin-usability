/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'Magento_Ui/js/grid/columns/actions',
    'mage/translate',
    'uiRegistry',
    'MageOS_AdminUsability/js/grid/return-position',
    'MageOS_AdminUsability/js/grid/quick-look'
], function (Actions, $t, registry, position, openPanel) {
    'use strict';

    return Actions.extend({
        defaults: {
            bodyTmpl: 'MageOS_AdminUsability/grid/cells/quick-look',
            quickEditFields: {},
            pinnedColumn: '${ $.titleField }',
            tracks: {
                pinnedColumn: true
            },
            statefull: {
                pinnedColumn: true
            },
            listens: {
                '${ $.parentName }:elems': 'updatePin',
                pinnedColumn: 'updatePin'
            }
        },

        /** Keep the grid's actual destination, including the selected store and admin key. */
        recordAction: function (row) {
            return this.getVisibleActions(row._rowIndex).find(function (action) {
                return (action.index === 'edit' || action.index === 'view') &&
                    action.href && !action.post && !action.confirm && !action.callback;
            });
        },

        /** Keep the pin with its field when columns are reordered or hidden. */
        updatePin: function () {
            var listing = registry.get(this.parentName);

            if (listing) {
                listing.elems().forEach(function (column) {
                    if (typeof column.pinned === 'function') {
                        column.pinned(column.index === this.pinnedColumn);
                    }
                }, this);
            }
        },

        getPinOptions: function () {
            var options = registry.get(this.parentName).elems().filter(function (column) {
                return column.headerTmpl === 'ui/grid/columns/text' && column.label &&
                    (column.visible || column.index === this.pinnedColumn) && column !== this;
            }, this);

            return [{index: '', label: $t('None')}].concat(options);
        },

        rememberPosition: function (id) {
            position.remember(this.ns, id);
        },

        /** The grid delegates row clicks here, while ordinary Edit and View links navigate directly. */
        defaultCallback: function (index, id, action) {
            if (index === 'edit' || index === 'view') {
                this.rememberPosition(id);
            }

            return this._super(index, id, action);
        },

        getActionHandler: function (action) {
            var handler = this._super(action);

            if (handler || !['edit', 'view'].includes(action.index)) {
                return handler;
            }

            return function (data, event) {
                if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
                    this.rememberPosition(action.recordId);
                }

                return true;
            }.bind(this);
        },

        restorePosition: function (button) {
            position.restore(this.ns, button);
        },

        isInlineEditing: function () {
            var listing = registry.get(this.parentName),
                editor = registry.get(listing.editorConfig.name);

            return !!editor && editor.hasActive();
        },

        recordTitle: function (row) {
            var column = registry.get(this.parentName + '.' + this.titleField);

            return (column ? column.getLabel(row) : row[this.titleField]) || row[this.indexField];
        },

        quickLookLabel: function (row) {
            return $t('Quick look at %1').replace('%1', this.recordTitle(row));
        },

        editCellLabel: function (column, row) {
            var label = $t('Edit %1 for %2').replace('%1', column.label).replace('%2', this.recordTitle(row));

            return column.index === this.titleField ? label : label + ', ' + column.getLabel(row);
        },

        canEditCell: function (column, row) {
            var action = this.recordAction(row);

            return !!(action && action.index === 'edit' && this.quickSaveUrl &&
                this.quickEditFields[column.index] && row[column.index] != null && row.store_id != null &&
                (!['price', 'status'].includes(column.index) || row.admin_usability && row.admin_usability[column.index]));
        },

        /** Move along one editable column without capturing keys inside a form control. */
        moveCell: function (data, event) {
            var button = event.currentTarget,
                cells, next;

            if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
                !['ArrowUp', 'ArrowDown'].includes(event.key)) {
                return true;
            }
            cells = Array.from(button.closest('[data-role="grid"]').querySelectorAll('.grid-cell-edit:enabled'))
                .filter(function (cell) {
                    return cell.dataset.field === button.dataset.field;
                });
            next = cells[cells.indexOf(button) + (event.key === 'ArrowDown' ? 1 : -1)];
            if (next) {
                next.focus();
            }

            return false;
        },

        editCell: function (column, row, data, event) {
            if (this.canEditCell(column, row) && !this.isInlineEditing()) {
                openPanel(this, registry.get(this.parentName), null, row, event.currentTarget, column);
            }
        },

        openBulkEdit: function (action, selections) {
            var ids = registry.get(this.parentName + '.ids');

            require(['MageOS_AdminUsability/js/grid/bulk-edit'], function (open) {
                open(action.url, selections, ids);
            });
        },

        openQuickLook: function (row, data, event) {
            var listing = registry.get(this.parentName),
                editor = registry.get(listing.editorConfig.name);

            if (editor && editor.hasActive()) {
                return;
            }

            openPanel(this, listing, editor, row, event.currentTarget);
        }
    });
});
