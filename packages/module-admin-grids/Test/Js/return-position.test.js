/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'MageOS_AdminGrids/js/grid/return-position',
    'MageOS_AdminGrids/js/grid/columns/actions'
], function (position, Actions) {
    'use strict';

    describe('Grid row restoration', function () {
        var key = 'admin-grid-return', table, cell, link, column, previous;

        beforeEach(function () {
            previous = sessionStorage.getItem(key);
            sessionStorage.removeItem(key);
            table = document.createElement('table');
            table.innerHTML = '<tbody><tr><td><div class="grid-record-actions">' +
                '<a href="#" class="action-menu-item">Edit</a></div></td></tr></tbody>';
            cell = table.querySelector('div');
            link = cell.querySelector('a');
            document.body.appendChild(table);
            column = {ns: 'product_listing', indexField: 'entity_id'};
            Actions.prototype.initRow.call(column, {entity_id: 42}, cell);
            spyOn(window, 'scrollTo');
        });

        afterEach(function () {
            table.remove();
            if (previous === null) {
                sessionStorage.removeItem(key);
            } else {
                sessionStorage.setItem(key, previous);
            }
        });

        it('returns to the native record link without another action installed', function (done) {
            link.addEventListener('focus', function () {
                expect(document.activeElement).toBe(link);
                expect(sessionStorage.getItem(key)).toBeNull();
                expect(window.scrollTo).toHaveBeenCalled();
                done();
            });
            position.remember(column.ns, 42);
            position.restore(column.ns, cell);
        });

        it('ignores unrelated grids and records, then expires stale positions', function () {
            var saved;

            position.remember(column.ns, 42);
            saved = sessionStorage.getItem(key);
            position.restore('customer_listing', cell);
            position.restore(column.ns, {dataset: {recordId: '9'}});
            expect(sessionStorage.getItem(key)).toBe(saved);
            sessionStorage.setItem(key, JSON.stringify(Object.assign(JSON.parse(saved), {time: 1})));
            position.restore(column.ns, cell);
            expect(sessionStorage.getItem(key)).toBeNull();
            expect(window.scrollTo).not.toHaveBeenCalled();
        });

        it('leaves modified clicks and links to other tabs alone', function () {
            var action = {index: 'edit', recordId: 42},
                context = {
                    isHandlerRequired: function () {
                        return false;
                    },
                    getTarget: Actions.prototype.getTarget,
                    rememberPosition: jasmine.createSpy()
                },
                handler = Actions.prototype.getActionHandler.call(context, action);

            expect(handler(null, {ctrlKey: true})).toBeTrue();
            expect(context.rememberPosition).not.toHaveBeenCalled();
            expect(handler(null, {})).toBeTrue();
            expect(context.rememberPosition).toHaveBeenCalledWith(42);
            action.target = '_blank';
            expect(Actions.prototype.getActionHandler.call(context, action)).toBeUndefined();
        });
    });
});
