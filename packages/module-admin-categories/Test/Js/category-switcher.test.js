/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'jquery',
    'uiRegistry',
    'MageOS_AdminCategories/js/category-editor',
    'MageOS_AdminCategories/js/category-switcher',
    'MageOS_AdminCategories/js/category-products-loader',
    'MageOS_AdminExperienceCore/js/editor-lifecycle'
], function ($, registry, initEditor, initSwitcher, loadProducts, lifecycle) {
    'use strict';

    describe('Category editor navigation', function () {
        var element, input, results, request;

        function search(value) {
            input.value = value;
            input.dispatchEvent(new Event('input'));
        }

        beforeEach(function () {
            jasmine.clock().install();
            element = document.createElement('div');
            element.dataset.editUrl = '/category/edit/key/current/';
            element.dataset.searchUrl = '/category/search/';
            element.dataset.store = '2';
            element.dataset.current = '7';
            element.innerHTML = '<input type="search"><div role="status"></div><ul id="category-results"></ul>' +
                '<div class="category-recent"><ul><li><a>Recent</a></li></ul></div>';
            document.body.appendChild(element);
            input = element.querySelector('input');
            results = element.querySelector('ul');
            request = $.Deferred();
            request.abort = jasmine.createSpy('abort').and.callFake(function () {
                request.reject(null, 'abort');
            });
            spyOn($, 'ajax').and.returnValue(request);
            initSwitcher(element);
        });

        afterEach(function () {
            element.remove();
            jasmine.clock().uninstall();
        });

        it('waits for a pause and cancels the outstanding search on clear', function () {
            search('B');
            jasmine.clock().tick(300);
            expect($.ajax).not.toHaveBeenCalled();
            search('Bo');
            search('Boots');
            jasmine.clock().tick(300);
            expect($.ajax).toHaveBeenCalledTimes(1);
            expect($.ajax.calls.first().args[0]).toEqual(jasmine.objectContaining({
                type: 'POST',
                url: '/category/search/',
                data: {q: 'Boots', store: 2, form_key: window.FORM_KEY, isAjax: true}
            }));
            search('');
            expect(request.abort).toHaveBeenCalled();
            expect(element.querySelector('.category-recent').hidden).toBeFalse();
        });

        it('accepts one-digit IDs and keeps navigation in the current store and tab', function () {
            search('9');
            jasmine.clock().tick(300);
            request.resolve({items: [{id: 9, name: '<Boots>', path: 'Women › Shoes'}]});
            expect(results.querySelector('a').getAttribute('href')).toBe('/category/edit/key/current/store/2/id/9/');
            expect(results.querySelector('a').target).toBe('');
            expect(results.querySelector('small').textContent).toBe('Women › Shoes');
            expect(results.querySelector('boots')).toBeNull();
            expect(results.textContent).toContain('<Boots>');
        });

        it('returns focus to search when replacing a focused result or recent category', function () {
            search('Sale');
            jasmine.clock().tick(300);
            request.resolve({items: [{id: 9, name: 'Sale', path: 'Shoes'}]});
            results.querySelector('a').focus();
            $(element).trigger('categoryChanged', [{id: 9, recent: [{id: 7, name: 'Shoes'}]}]);
            expect(document.activeElement).toBe(input);
            element.querySelector('.category-recent a').focus();
            $(element).trigger('categoryChanged', [{id: 7, recent: []}]);
            expect(document.activeElement).toBe(input);
        });

        it('leaves focus outside the switcher alone when the category changes', function () {
            var tree = document.createElement('button');

            document.body.appendChild(tree);
            tree.focus();
            $(element).trigger('categoryChanged', [{id: 9, recent: []}]);
            expect(document.activeElement).toBe(tree);
            tree.remove();
        });

        it('marks the open category and lets Escape bring back recent categories', function () {
            search('Shoes');
            jasmine.clock().tick(300);
            request.resolve({items: [{id: 7, name: 'Shoes', path: 'Women'}]});
            expect(results.querySelector('a')).toBeNull();
            expect(results.querySelector('[aria-current]')).not.toBeNull();
            input.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
            expect(results.hidden).toBeTrue();
            expect(input.value).toBe('');
            expect(element.querySelector('.category-recent').hidden).toBeFalse();
        });
    });

    describe('Switching the active category', function () {
        var fixture, switcher, editor, navigate, select, form;

        function createFixture() {
            var root = document.createElement('div'),
                input = document.createElement('input');

            root.innerHTML = '<div class="page-main-actions"><div class="page-actions-buttons"></div></div>' +
                '<div id="category-editor"></div>' +
                '<div data-store="2" data-current="7"><span role="status"></span></div>';

            // WebKit can reuse a live input value when parsing the same fixture markup again.
            input.defaultValue = 'Draft';
            root.querySelector('#category-editor').appendChild(input);

            return root;
        }

        beforeEach(function () {
            fixture = createFixture();
            document.body.appendChild(fixture);
            editor = fixture.querySelector('#category-editor');
            switcher = fixture.lastElementChild;
            select = jasmine.createSpy('select');
            form = {delegate: jasmine.createSpy('delegate').and.returnValue([false])};
            spyOn(registry, 'get').and.returnValue(form);
            spyOn(window, 'fetch');
            spyOn(window, 'addEventListener');
            spyOn(window.history, 'replaceState');
            spyOn(window.history, 'go');
            spyOn(window, 'confirm').and.returnValue(false);
            spyOn(lifecycle, 'disposeWithin').and.callThrough();
            navigate = initEditor(switcher, function (id) {
                return '/edit/store/2/id/' + id + '/';
            }, select);
        });

        afterEach(function () {
            fixture.remove();
        });

        it('starts a fresh editor with its own value after a focused edit', function () {
            var input = editor.querySelector('input');

            input.focus();
            input.value = 'Unsaved edit';
            fixture.remove();
            fixture = createFixture();
            document.body.appendChild(fixture);

            expect(fixture.querySelector('input').value).toBe('Draft');
        });

        it('restores the original selection when discarding changes is canceled', async function () {
            form.delegate.and.returnValue([false, true]);
            await navigate(9);
            expect(window.confirm).toHaveBeenCalled();
            expect(window.fetch).not.toHaveBeenCalled();
            expect(lifecycle.disposeWithin).not.toHaveBeenCalled();
            expect(select).toHaveBeenCalledWith(7, []);
        });

        it('protects text still in focus when the user presses Back', async function () {
            var input = editor.querySelector('input');

            input.focus();
            input.value = 'In progress';
            await navigate(9, -1);
            expect(window.history.go).toHaveBeenCalledWith(1);
            expect(window.fetch).not.toHaveBeenCalled();
            expect(input.value).toBe('In progress');
        });

        it('retains the previous form and actions after a mismatched response', async function () {
            window.fetch.and.resolveTo({
                ok: true,
                json: function () {
                    return {id: 9, store: 3, form: 'Magento_Ui/js/core/app', actions: 'wrong'};
                }
            });
            await navigate(9);
            expect(select).toHaveBeenCalledWith(7, []);
            expect(editor.querySelector('input').value).toBe('Draft');
            expect(editor.inert).toBeFalse();
            expect(lifecycle.disposeWithin).not.toHaveBeenCalled();
            expect(fixture.querySelector('.page-actions-buttons').textContent).toBe('');
            expect(switcher.textContent).toContain('Could not load');
        });
    });

    describe('Products in Category', function () {
        it('leaves assignments out of the form until a successful load and supports retry', function () {
            var element = document.createElement('div'),
                first = $.Deferred(),
                retry = $.Deferred();

            element.dataset.url = '/products/';
            element.innerHTML = '<span role="status"></span><button hidden></button>';
            spyOn($, 'getJSON').and.returnValues(first, retry);
            document.body.appendChild(element);
            loadProducts({}, element);
            expect(element.querySelector('input')).toBeNull();
            first.reject();
            expect(element.querySelector('button').hidden).toBeFalse();
            expect(element.querySelector('input')).toBeNull();
            element.querySelector('button').click();
            retry.resolve({html: '<input type="hidden" name="category_products" data-form-part="category_form">'});
            expect($.getJSON).toHaveBeenCalledTimes(2);
            expect(element.querySelector('[name="category_products"]')).not.toBeNull();
            expect(element.querySelector('button')).toBeNull();
            element.remove();
        });
    });
});
