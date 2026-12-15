/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'jquery',
    'uiRegistry',
    'MageOS_AdminUsability/js/grid/bulk-edit'
], function ($, registry, open) {
    'use strict';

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
