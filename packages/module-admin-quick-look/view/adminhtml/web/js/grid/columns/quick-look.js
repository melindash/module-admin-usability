/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'MageOS_AdminGrids/js/grid/columns/actions',
    'mage/translate',
    'uiRegistry',
    './escaped-text',
    'MageOS_AdminGrids/js/grid/cell-navigation',
    'MageOS_AdminQuickLook/js/grid/quick-look'
], function (Actions, $t, registry, plainText, navigation, openPanel) {
    'use strict';

    return Actions.extend({
        defaults: {
            extraActionsTmpl: 'MageOS_AdminQuickLook/grid/cells/quick-look',
            quickEditFields: {}
        },

        initialize: function () {
            this._super();

            // Apply the enhancement only when this actions component actually owns the grid.
            if (this.ns === 'product_listing' && this.quickSaveUrl) {
                Object.keys(this.quickEditFields).forEach(function (key) {
                    registry.get(this.parentName + '.' + key, this.enableCell.bind(this));
                }, this);
            }

            return this;
        },

        enableCell: function (column) {
            var select = ['status', 'visibility'].includes(column.index),
                component = 'Magento_Ui/js/grid/columns/' + (select ? 'select' : 'column'),
                template = column.index === 'name' ? 'Magento_Catalog/grid/cells/preserved' : 'ui/grid/cells/text';

            if (column.component === component && column.getBody() === template) {
                column.bodyTmpl = 'MageOS_AdminQuickLook/grid/cells/quick-edit';
                column.fieldClass['grid-editable-cell'] = true;
            }
        },

        recordTitle: function (row) {
            var title = this._super(row);

            return this.ns === 'product_listing' ? plainText(title) : title;
        },

        cellLabel: function (column, row) {
            var value = column.getLabel(row);

            return column.index === 'name' ? plainText(value) : value;
        },

        isInlineEditing: function () {
            var listing = registry.get(this.parentName),
                editor = registry.get(listing.editorConfig.name);

            return !!editor && editor.hasActive();
        },

        quickLookLabel: function (row) {
            return $t('Quick look at %1').replace('%1', this.recordTitle(row));
        },

        keyboardHint: $t('Arrow keys to move · Enter or F2 to edit · Shift+Enter to keep editing'),

        editCellLabel: function (column, row) {
            var label = $t('Edit %1 for %2').replace('%1', column.label).replace('%2', this.recordTitle(row));

            return column.index === this.titleField ? label : label + ', ' + column.getLabel(row);
        },

        canEditCell: function (column, row) {
            var action = this.recordAction(row);

            return !!(action && action.index === 'edit' && this.quickSaveUrl &&
                this.quickEditFields[column.index] && row[column.index] != null && row.store_id != null &&
                (!['price', 'status'].includes(column.index) || row.admin_quick_look && row.admin_quick_look[column.index]));
        },

        moveCell: function (column, row, data, event) {
            var key = event.key,
                type = this.quickEditFields[column.index];

            if (!navigation.keydown(event)) {
                return false;
            }
            if (event.altKey || event.ctrlKey || event.metaKey || navigation.composing(event)) {
                return true;
            }
            if (key === 'F2' || key === 'Enter') {
                if (!event.repeat && !(event.originalEvent && event.originalEvent.repeat)) {
                    this.editCell(column, row, data, event, {continuous: key === 'Enter' && event.shiftKey});
                }
            } else if ((type === 'text' || type === 'price') && key && key.length === 1 && key !== ' ') {
                this.editCell(column, row, data, event, {replace: key});
            } else {
                return true;
            }

            return false;
        },

        editCell: function (column, row, data, event, options) {
            if (this.canEditCell(column, row) && !this.isInlineEditing()) {
                openPanel(this, registry.get(this.parentName), null, row, event.currentTarget, column, options);
            }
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
