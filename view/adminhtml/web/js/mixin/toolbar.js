/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([], function () {
    'use strict';

    return function (Component) {
        return Component.extend({
            updateTableScroll: function () {
                this._super();
                this.$stickyTable.style.setProperty('--grid-scroll-left', this.$tableContainer.scrollLeft +
                    this._wScrollLeft);

                return this;
            },

            updateRightCap: function () {
                var overflow = Math.max(0, (this._tableWidth || 0) - this._toolbarWidth);

                this._super();
                this.$rightCap.style.translate = overflow + 'px';

                return this;
            },

            onTableWidthChange: function () {
                this._super();
                this.updateRightCap();
            }
        });
    };
});
