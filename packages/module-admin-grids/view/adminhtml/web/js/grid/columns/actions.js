/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'ko',
    'Magento_Ui/js/grid/columns/actions',
    'mage/translate',
    'uiRegistry',
    '../cell-navigation',
    '../return-position'
], function (ko, Actions, $t, registry, navigation, position) {
    'use strict';

    return Actions.extend({
        defaults: {
            bodyTmpl: 'MageOS_AdminGrids/grid/cells/actions',
            extraActionsTmpl: null,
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
            if ((index === 'edit' || index === 'view') && !action.post) {
                this.rememberPosition(id);
            }

            return this._super(index, id, action);
        },

        getActionHandler: function (action) {
            var handler = this._super(action);

            if (handler || this.getTarget(action) !== '_self' || !['edit', 'view'].includes(action.index)) {
                return handler;
            }

            return function (data, event) {
                if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
                    this.rememberPosition(action.recordId);
                }

                return true;
            }.bind(this);
        },

        /** Magento reuses the same action cell when the record at a row index changes. */
        initRow: function (row, element) {
            element.dataset.gridName = this.ns;
            ko.computed(function () {
                var record = ko.unwrap(row);

                if (record) {
                    element.dataset.recordId = record[this.indexField];
                    position.restore(this.ns, element);
                }
            }, this, {disposeWhenNodeIsRemoved: element});
        },

        moveRow: function (data, event) {
            return navigation.moveRow(event);
        },

        recordTitle: function (row) {
            var column = registry.get(this.parentName + '.' + this.titleField);

            return (column ? column.getLabel(row) : row[this.titleField]) || row[this.indexField];
        }
    });
});
