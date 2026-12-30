/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'jquery', 'ko',
    'uiRegistry',
    'MageOS_AdminBulkEdit/js/grid/bulk-actions',
    'MageOS_AdminBulkEdit/js/grid/bulk-edit'
], function ($, ko, registry, BulkActions, open) {
    'use strict';

    describe('Product mass action menu', function () {
        function menu(handler) {
            var Menu = BulkActions.extend({openBulkEdit: handler});

            return new Menu({
                name: 'test.menu',
                actions: [{type: 'attributes'}],
                mageosBulkActions: [{type: 'mageos_bulk_edit', url: '/bulk'}]
            });
        }

        it('keeps native actions available without a preview handler', function () {
            var grid = menu(null);

            expect(grid.actions().length).toBe(1);
            expect(grid.getAction('attributes').type).toBe('attributes');
        });

        it('exposes only the authorized bulk commands and restores focus before activation', function () {
            var grid = menu(jasmine.createSpy()),
                wrap = document.createElement('div'),
                trigger, native, item;

            wrap.innerHTML = '<button data-bind="click: toggleOpened">Actions</button>' +
                '<ul data-bind="foreach: actions"><li><span class="action-menu-item" ' +
                'data-bind="click: $parent.applyAction.bind($parent, type)"></span></li></ul>';
            document.body.append(wrap);
            spyOn(grid, 'getSelections').and.returnValue({total: 1});
            ko.applyBindings(grid, wrap);
            try {
                trigger = wrap.querySelector('button');
                native = wrap.querySelector('span');
                item = wrap.querySelectorAll('span')[1];
                trigger.click();
                expect(native.hasAttribute('tabindex')).toBeFalse();
                expect(item.tabIndex).toBe(0);
                expect(item.getAttribute('role')).toBe('button');
                trigger.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowDown', bubbles: true}));
                expect(document.activeElement).toBe(item);
                item.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
                expect(document.activeElement).toBe(trigger);
                expect(grid.opened()).toBeFalse();
                expect(item.hasAttribute('tabindex')).toBeFalse();
                trigger.click();
                item.focus();
                item.dispatchEvent(new KeyboardEvent('keydown', {key: ' ', bubbles: true}));
                expect(grid.openBulkEdit).toHaveBeenCalledTimes(1);
                expect(document.activeElement).toBe(trigger);
                expect(trigger.getAttribute('aria-expanded')).toBe('false');
                trigger.click();
                item.focus();
                item.click();
                expect(document.activeElement).toBe(trigger);
                expect(grid.openBulkEdit).toHaveBeenCalledTimes(2);
            } finally {
                ko.removeNode(wrap);
            }
        });

        it('binds authorized actions to the menu that owns the selection', function () {
            var handler = jasmine.createSpy(),
                grid = menu(handler),
                action = grid.getAction('mageos_bulk_edit'),
                selection = {selected: [3]};

            action.callback(action, selection);
            expect(handler).toHaveBeenCalledWith(action, selection);
            expect(handler.calls.first().object).toBe(grid);
        });
    });

    describe('Product bulk edit', function () {
        var dialog, ids, source, preview, apply, selection;

        function start() {
            var input;

            open('/bulk/', selection, ids);
            dialog = document.querySelector('dialog.mageos-bulk-edit[open]');
            input = dialog.querySelectorAll('select')[1];
            input.value = '2';
            input.dispatchEvent(new Event('change', {bubbles: true}));
            dialog.querySelector('.bulk-preview').click();
        }

        function review() {
            preview.resolve({
                error: false,
                token: 'one-time',
                scope: 'Website: Main Website',
                proposed: 'Disabled',
                rows: [
                    {id: 1, name: '<em>One</em>', sku: 'A', before: 'Enabled', reason: ''},
                    {id: 2, name: 'Two', sku: 'B', before: 'Disabled', reason: 'Already set'},
                    {id: 3, name: 'Three', sku: 'C', before: 'Enabled', reason: ''}
                ]
            });
        }

        beforeEach(function () {
            source = {
                storage: function () {
                    return {clearRequests: jasmine.createSpy()};
                },
                reload: jasmine.createSpy().and.returnValue($.Deferred().resolve())
            };
            ids = {
                parentName: 'test.products',
                source: function () {
                    return source;
                },
                deselectAll: jasmine.createSpy()
            };
            registry.set('test.products.status', {
                flatOptions: function () {
                    return [{value: 1, label: 'Enabled'}, {value: 2, label: 'Disabled'}];
                }
            });
            selection = {
                total: 3,
                params: {namespace: 'product_listing', filters: {store_id: '2'}},
                selected: ['1', '2', '3']
            };
            preview = $.Deferred();
            apply = $.Deferred();
            spyOn($, 'ajax').and.returnValues(preview, apply);
        });

        afterEach(function (done) {
            registry.remove('test.products.status');
            dialog.addEventListener('close', done.bind(null, undefined));
            dialog.close();
        });

        function categories(limit) {
            var load = $.Deferred();

            $.ajax.and.returnValues(load, preview, apply);
            open('/bulkCategories/', selection, ids, '/find/');
            dialog = document.querySelector('dialog.mageos-bulk-edit[open]');
            expect($.ajax.calls.first().args[0].data.operation).toBe('load');
            load.resolve({
                error: false, revision: 'selection', store: 2, limit: limit || 20,
                items: [
                    {id: 5, name: 'Boots', path: 'Shoes', count: 1},
                    {id: 8, name: 'Bags', path: 'Accessories', count: 3}
                ]
            });

            return dialog.querySelectorAll('.bulk-categories input[type=checkbox]');
        }

        it('leaves partial assignments alone and lets the user undo either direction', function () {
            var checks = categories(),
                next = dialog.querySelector('.bulk-preview');

            expect(next.disabled).toBeTrue();
            expect(checks[0].indeterminate).toBeTrue();
            expect(checks[1].checked).toBeTrue();
            checks[0].click();
            expect(checks[0].checked).toBeTrue();
            expect(next.disabled).toBeFalse();
            checks[0].click();
            expect(checks[0].checked).toBeFalse();
            expect(next.disabled).toBeFalse();
            dialog.querySelector('li .bulk-category-undo').click();
            expect(checks[0].indeterminate).toBeTrue();
            expect(next.disabled).toBeTrue();
            checks[1].click();
            next.click();
            expect($.ajax.calls.mostRecent().args[0].data.changes).toEqual({add: [], remove: [8]});
        });

        it('blocks Preview and explains why when too many categories change at once', function () {
            var checks = categories(1),
                next = dialog.querySelector('.bulk-preview'),
                message = dialog.querySelector('.bulk-categories .bulk-message');

            checks[0].click();
            expect(next.disabled).toBeFalse();
            expect(message.style.display).toBe('none');
            checks[1].click();
            expect(next.disabled).toBeTrue();
            expect(message.style.display).not.toBe('none');
            expect(message.textContent).toBe('Change up to 1 categories at a time.');
            checks[1].click();
            expect(next.disabled).toBeFalse();
        });

        it('keeps focus and the visible label on the mixed row action in both directions', function () {
            var checks = categories(),
                action = dialog.querySelector('li button');

            action.focus();
            expect(action.getAttribute('aria-label')).toBe('Remove from all · Boots');
            action.click();
            expect(document.activeElement).toBe(action);
            expect(action.textContent).toBe('Undo');
            expect(action.getAttribute('aria-label')).toBe('Undo · Boots');
            action.click();
            expect(document.activeElement).toBe(action);
            expect(action.textContent).toBe('Remove from all');
            expect(checks[0].indeterminate).toBeTrue();
            checks[1].click();
            action = dialog.querySelector('li:nth-child(2) button');
            action.focus();
            action.click();
            expect(document.activeElement).toBe(checks[1]);
        });

        it('reviews individual category differences and sends only the checked products on Apply', function () {
            var checks = categories(), rows;

            checks[0].click();
            checks[1].click();
            dialog.querySelector('.bulk-preview').click();
            expect($.ajax.calls.mostRecent().args[0].data).toEqual({
                operation: 'preview', count: 3, selected: ['1', '2', '3'], revision: 'selection',
                changes: {add: [5], remove: [8]}, namespace: 'product_listing', filters: {store_id: '2'}, isAjax: true
            });
            preview.resolve({
                error: false, token: 'categories',
                categories: {
                    5: {id: 5, name: '<em>Boots</em>', path: 'Shoes'},
                    8: {id: 8, name: 'Bags', path: 'Accessories'}
                },
                rows: [
                    {id: 1, name: 'One', sku: 'A', add: [5], remove: [8], reason: ''},
                    {id: 2, name: 'Two', sku: 'B', add: [], remove: [8], reason: ''},
                    {id: 3, name: 'Three', sku: 'C', add: [], remove: [], reason: 'Locked'}
                ]
            });
            expect(dialog.querySelector('tbody em')).toBeNull();
            expect(dialog.querySelector('tbody').textContent).toContain('<em>Boots</em>');
            rows = dialog.querySelectorAll('tbody input');
            expect(rows[2].disabled).toBeTrue();
            rows[0].click();
            dialog.querySelector('.bulk-apply').click();
            expect($.ajax.calls.mostRecent().args[0].data).toEqual({
                operation: 'apply', ids: [2], token: 'categories', isAjax: true
            });
            apply.resolve({error: false, scheduled: 2, updated: 1});
            expect(ids.deselectAll).toHaveBeenCalledTimes(1);
            expect(dialog.querySelector('.bulk-message[role=status]').textContent).toBe(
                'Category changes for 1 products are scheduled. Track them under System > Action Logs > Bulk Actions.'
            );
        });

        it('handles Escape in an empty category search without a native cancel event', function () {
            var input, escape = new KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true});

            categories();
            input = dialog.querySelector('.bulk-category-search');
            input.focus();
            input.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true, isComposing: true}));
            expect(dialog.open).toBeTrue();
            input.dispatchEvent(escape);
            expect(escape.defaultPrevented).toBeTrue();
            expect(dialog.open).toBeFalse();
        });

        it('retains new category choices across searches and Back', function () {
            var input, checkbox;

            categories();
            jasmine.clock().install();
            try {
                input = dialog.querySelector('.bulk-category-search');
                input.value = '#9';
                input.dispatchEvent(new Event('input', {bubbles: true}));
                jasmine.clock().tick(250);
                expect($.ajax.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({
                    type: 'POST',
                    url: '/find/',
                    data: {q: '#9', store: 2, form_key: window.FORM_KEY, isAjax: true}
                }));
                preview.resolve({items: [{id: 9, name: 'Sale', path: 'Outlet'}]});
                checkbox = dialog.querySelector('li input');
                checkbox.click();
                checkbox.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
                expect(input.value).toBe('');
                expect(dialog.querySelector('li input').checked).toBeTrue();
                dialog.querySelector('.bulk-preview').click();
                expect($.ajax.calls.mostRecent().args[0].data.changes).toEqual({add: [9], remove: []});
                apply.resolve({error: false, token: 'example', rows: []});
                dialog.querySelector('footer .action-secondary').click();
                expect(dialog.querySelector('li input').checked).toBeTrue();
                expect(ids.deselectAll).not.toHaveBeenCalled();
            } finally {
                jasmine.clock().uninstall();
            }
        });

        it('keeps preview read-only and submits only checked eligible IDs with the preview token', function () {
            var checks, toggle, save;

            start();
            expect($.ajax.calls.first().args[0].data).toEqual({
                operation: 'preview', count: 3, selected: ['1', '2', '3'], field: 'status', value: '2',
                namespace: 'product_listing', filters: {store_id: '2'}, isAjax: true
            });
            review();
            expect(dialog.querySelector('em')).toBeNull();
            expect(dialog.textContent).toContain('<em>One</em>');
            expect(dialog.textContent).toContain('Website: Main Website');
            expect(ids.deselectAll).not.toHaveBeenCalled();
            expect(source.reload).not.toHaveBeenCalled();
            checks = dialog.querySelectorAll('tbody input');
            toggle = dialog.querySelector('thead input');
            save = dialog.querySelector('.bulk-apply');
            expect(checks[1].disabled).toBeTrue();
            toggle.click();
            expect(save.disabled).toBeTrue();
            toggle.click();
            expect(checks[1].checked).toBeFalse();
            checks[0].click();
            expect(toggle.indeterminate).toBeTrue();
            save.click();
            save.click();
            expect($.ajax).toHaveBeenCalledTimes(2);
            expect($.ajax.calls.mostRecent().args[0].data).toEqual({
                operation: 'apply', ids: [3], token: 'one-time', isAjax: true
            });
            apply.resolve({error: false, updated: 1});
            expect(ids.deselectAll).toHaveBeenCalledTimes(1);
            expect(source.reload).toHaveBeenCalledWith({refresh: true});
        });

        it('preserves exclusions across pages and keeps the grid selection after a conflict', function () {
            selection.excludeMode = true;
            selection.excluded = ['6'];
            start();
            expect($.ajax.calls.first().args[0].data.excluded).toEqual(['6']);
            expect($.ajax.calls.first().args[0].data.selected).toBeUndefined();
            review();
            dialog.querySelector('.bulk-apply').click();
            apply.resolve({error: true, message: 'Changed product'});
            expect(dialog.querySelector('[role=alert]').textContent).toBe('Changed product');
            expect(dialog.querySelector('.bulk-review')).toBeNull();
            expect(ids.deselectAll).not.toHaveBeenCalled();
            expect(source.reload).not.toHaveBeenCalled();
        });

        it('keeps Select All filters and discards the preview on Back', function () {
            selection.excludeMode = true;
            selection.excluded = [];
            start();
            expect($.ajax.calls.first().args[0].data.excluded).toBe('false');
            expect($.ajax.calls.first().args[0].data.filters).toEqual({store_id: '2'});
            review();
            dialog.querySelector('.action-secondary').click();
            dialog.querySelector('.bulk-apply').click();
            expect($.ajax).toHaveBeenCalledTimes(1);
            expect(dialog.querySelector('.bulk-review')).toBeNull();
        });
    });
});
