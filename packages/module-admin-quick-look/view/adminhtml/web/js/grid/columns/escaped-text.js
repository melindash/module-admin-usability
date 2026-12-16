/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'underscore',
    'Magento_Ui/js/grid/columns/column'
], function (_, Column) {
    'use strict';

    return Column.extend({
        /** Product listing attributes arrive escaped by Magento's PHP escaper. Bind only as text. */
        getLabel: function (row) {
            var value = this._super(row);

            // PHP and Underscore use different numeric references for apostrophes.
            return typeof value === 'string' ? _.unescape(value.replace(/&#039;/g, '&#x27;')) : value;
        }
    });
});
