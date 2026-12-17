/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'ko',
    'rjsResolver',
    'MageOS_AdminGrids/js/grid/return-position',
    'MageOS_AdminGrids/js/grid/columns/actions'
], function (ko, resolver, position, Actions) {
    'use strict';

    describe('Grid row restoration', function () {
        var key = 'admin-grid-return', table, cell, link, column, row, previous, context;

        beforeEach(function () {
            previous = sessionStorage.getItem(key);
            sessionStorage.removeItem(key);
            context = document.createElement('span');
            context.id = 'mageos-admin-context';
            context.dataset.preferenceScope = 'first';
            document.body.appendChild(context);
            table = document.createElement('table');
            table.innerHTML = '<tbody><tr><td><div class="grid-record-actions">' +
                '<a href="#" class="action-menu-item">Edit</a></div></td></tr></tbody>';
            cell = table.querySelector('div');
            link = cell.querySelector('a');
            document.body.appendChild(table);
            column = {ns: 'product_listing', indexField: 'entity_id'};
            row = ko.observable({entity_id: 42});
            Actions.prototype.initRow.call(column, row, cell);
            spyOn(window, 'scrollTo');
        });

        afterEach(function () {
            context.remove();
            ko.removeNode(table);
            if (previous === null) {
                sessionStorage.removeItem(key);
            } else {
                sessionStorage.setItem(key, previous);
            }
        });

        it('discards a previous admin’s position even on an unrelated grid', function () {
            position.remember(column.ns, 42);
            context.dataset.preferenceScope = 'second';
            position.restore('customer_listing', cell);
            expect(sessionStorage.getItem(key)).toBeNull();
            expect(window.scrollTo).not.toHaveBeenCalled();
        });

        it('ignores a matching row when the admin changes before deferred focus', function (done) {
            position.remember(column.ns, 42);
            position.restore(column.ns, cell);
            context.dataset.preferenceScope = 'second';
            resolver(function () {
                window.requestAnimationFrame(function () {
                    expect(document.activeElement).not.toBe(link);
                    expect(window.scrollTo).not.toHaveBeenCalled();
                    done();
                });
            });
        });

        it('clears unscoped positions and skips storage without an admin', function () {
            sessionStorage.setItem(key, JSON.stringify({grid: column.ns, id: '42', time: Date.now()}));
            position.restore('customer_listing', cell);
            expect(sessionStorage.getItem(key)).toBeNull();
            context.remove();
            position.remember(column.ns, 42);
            expect(sessionStorage.getItem(key)).toBeNull();
        });

        it('clears the position when the sign-out link is used', function () {
            link.className = 'account-signout';
            link.addEventListener('click', function (event) {
                event.preventDefault();
            });
            position.remember(column.ns, 42);
            link.click();
            expect(sessionStorage.getItem(key)).toBeNull();
        });

        it('expires a position without waiting for a matching grid', function () {
            jasmine.clock().install();
            try {
                jasmine.clock().mockDate();
                position.remember(column.ns, 42);
                jasmine.clock().tick(30 * 60 * 1000);
                expect(sessionStorage.getItem(key)).toBeNull();
            } finally {
                jasmine.clock().uninstall();
            }
        });

        it('leaves navigation available if storage is blocked', function () {
            var storage = spyOnProperty(window, 'sessionStorage', 'get').and.throwError('blocked');

            try {
                position.remember(column.ns, 42);
                position.restore(column.ns, cell);
                expect(window.scrollTo).not.toHaveBeenCalled();
            } finally {
                storage.and.callThrough();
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

        it('restores horizontal scrolling within a wide grid independently of window scrolling', function (done) {
            var wrapper = document.createElement('div');

            wrapper.dataset.role = 'grid-wrapper';
            wrapper.style.cssText = 'width: 160px; overflow-x: auto';
            table.style.width = '640px';
            table.before(wrapper);
            wrapper.appendChild(table);
            wrapper.scrollLeft = 120;
            position.remember(column.ns, 42);
            wrapper.scrollLeft = 0;
            link.addEventListener('focus', function () {
                expect(wrapper.scrollLeft).toBe(120);
                wrapper.replaceWith(table);
                done();
            });
            position.restore(column.ns, cell);
        });

        it('tracks the current record when a filter or page change reuses the action cell', function () {
            row({entity_id: 11});
            expect(cell.dataset.recordId).toBe('11');
            row({entity_id: 34});
            expect(cell.dataset.recordId).toBe('34');
            position.remember(column.ns, 11);
            expect(sessionStorage.getItem(key)).toBeNull();
            position.remember(column.ns, 34);
            expect(JSON.parse(sessionStorage.getItem(key)).id).toBe('34');
            ko.removeNode(cell);
            expect(row.getSubscriptionsCount()).toBe(0);
        });

        it('skips deferred focus if the grid replaces the record before the next frame', function (done) {
            position.remember(column.ns, 42);
            position.restore(column.ns, cell);
            row({entity_id: 65});
            resolver(function () {
                window.requestAnimationFrame(function () {
                    expect(document.activeElement).not.toBe(link);
                    expect(window.scrollTo).not.toHaveBeenCalled();
                    done();
                });
            });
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
