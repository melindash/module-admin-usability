/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'Magento_Ui/js/grid/filters/filters'
], function (Filter) {
    'use strict';

    describe('Magento_Ui/js/grid/filters/filters', function () {
        var filterObj;

        beforeEach(function () {
            filterObj = new Filter({
                name: 'filter'
            });
        });
        it('matches visible labels without changing the draft', function () {
            var field = {
                label: 'Product Name',
                visible: function () {
                    return true;
                }
            };

            filterObj.setData({sku: 'ABC'});
            filterObj.filterQuery = ' NAME ';
            expect(filterObj.matchesFilter(field)).toBeTrue();
            filterObj.filterQuery = 'status';
            expect(filterObj.matchesFilter(field)).toBeFalse();
            expect(filterObj.filters.sku).toBe('ABC');
            filterObj.cancel();
            expect(filterObj.filterQuery).toBe('');
        });

        it('remembers the three most recent field names and ignores unchanged values', function () {
            filterObj.setData({sku: 'ABC', price: {from: 0}, name: 'Boots'});
            filterObj.apply();
            filterObj.setData({status: '1'}, true);
            filterObj.apply();
            expect(filterObj.recentFilters.slice()).toEqual(['status', 'sku', 'price']);
        });

    });
});
