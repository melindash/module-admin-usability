/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['MageOS_AdminNavigation/js/menu-shortcuts'], function (init) {
    'use strict';

    describe('MageOS_AdminNavigation/js/menu-shortcuts', function () {
        var fixture, control, trigger, dialog, input, list, shortcut,
            key = 'mageos.admin.test.menu.favorites';

        function start() {
            init({}, control);
            trigger.click();
        }

        function search(query) {
            input.value = query;
            input.dispatchEvent(new Event('input'));
        }

        function press(target, value, ctrlKey) {
            target.dispatchEvent(new KeyboardEvent('keydown', {
                key: value,
                ctrlKey: ctrlKey,
                bubbles: true,
                cancelable: true
            }));
        }

        beforeEach(function () {
            var add = document.addEventListener.bind(document);

            spyOn(document, 'addEventListener').and.callFake(function (type, handler, options) {
                if (type === 'keydown') {
                    shortcut = handler;
                }
                add(type, handler, options);
            });
            fixture = document.createElement('div');
            fixture.innerHTML = '<ul id="nav">' +
                '<li data-ui-id="dashboard"><a href="/home">Dashboard</a></li>' +
                '<li data-ui-id="catalog"><a href="#">Catálogo</a><ul><li class="column"><ul>' +
                '<li data-ui-id="inventory"><strong class="submenu-group-title">Inventory</strong><ul>' +
                '<li data-ui-id="products"><a href="/products/key/current/" target="_blank">Products</a></li>' +
                '</ul></li></ul></li></ul></li>' +
                '<li data-ui-id="custom"><a href="/custom" onclick="return false">Custom</a></li>' +
                '<li data-ui-id="reports"><a href="/reports">Product Reports</a></li></ul>' +
                '<span hidden id="mageos-admin-context" data-preference-scope="test"></span>' +
                '<div><button class="menu-shortcuts-trigger" hidden><kbd></kbd></button>' +
                '<dialog><button class="menu-shortcuts-close"></button><input type="search">' +
                '<div role="status"></div><ul></ul><template><li><a><strong></strong><small></small></a>' +
                '<button></button></li></template></dialog></div>';
            document.body.appendChild(fixture);
            control = fixture.lastElementChild;
            trigger = control.querySelector('button');
            dialog = control.querySelector('dialog');
            input = dialog.querySelector('input');
            list = dialog.querySelector('ul');
        });

        afterEach(function () {
            document.removeEventListener('keydown', shortcut);
            fixture.remove();
            localStorage.removeItem(key);
        });

        it('loads signed links on demand and filters the current history as text', async function () {
            var recent = document.createElement('button'),
                pages = document.createElement('button'),
                help = document.createElement('div');

            recent.className = 'shortcuts-recent';
            recent.dataset.url = '/edits';
            pages.className = 'shortcuts-pages';
            help.className = 'menu-shortcuts-help';
            help.append(document.createElement('span'));
            dialog.append(recent, pages, help);
            spyOn(window, 'fetch').and.resolveTo({
                ok: true,
                json: function () {
                    return {items: [{title: '<em>Hat</em>', path: 'Product · H-2', url: '/edit'}]};
                }
            });
            start();
            expect(window.fetch).not.toHaveBeenCalled();
            recent.click();
            search('h-2');
            await new Promise(function (resolve) {
                setTimeout(resolve, 0);
            });
            expect(list.querySelector('strong').textContent).toBe('<em>Hat</em>');
            expect(list.querySelector('em')).toBeNull();
            expect(list.querySelector('a').getAttribute('href')).toBe('/edit');
            expect(list.querySelector('button')).toBeNull();
            pages.click();
            expect(list.children.length).toBe(3);
        });

        it('matches words anywhere in a localized path and uses the rendered destination', function () {
            start();
            expect(list.children.length).toBe(3);
            search('PROD   catalog');

            expect(list.children.length).toBe(1);
            expect(list.querySelector('small').textContent).toBe('Catálogo › Inventory');
            expect(list.querySelector('a').getAttribute('href')).toContain('/products/key/current/');
            expect(list.querySelector('a').target).toBe('_blank');
        });

        it('uses only current menu links and favors exact page names over saved destinations', function () {
            localStorage.setItem(key, JSON.stringify(['revoked', 'reports']));
            start();
            expect(list.children.length).toBe(3);
            expect(list.querySelector('strong').textContent).toBe('Product Reports');
            search('products');
            expect(list.querySelector('strong').textContent).toBe('Products');
            search('revoked');
            expect(list.children.length).toBe(0);
            expect(dialog.querySelector('[role="status"]').textContent).toBeTruthy();
        });

        it('saves only IDs and keeps focus while toggling a favorite', function () {
            var star;

            start();
            search('products');
            star = list.querySelector('button');
            star.focus();
            star.click();
            expect(document.activeElement).toBe(star);
            expect(star.getAttribute('aria-pressed')).toBe('true');
            expect(JSON.parse(localStorage.getItem(key))).toEqual(['products']);
            search('');
            expect(list.querySelector('strong').textContent).toBe('Products');
            star.click();
            expect(JSON.parse(localStorage.getItem(key))).toEqual([]);
        });

        it('works when the browser blocks storage', function () {
            spyOn(Storage.prototype, 'getItem').and.throwError('blocked');
            spyOn(Storage.prototype, 'setItem').and.throwError('blocked');
            start();
            list.querySelector('button').click();
            search('reports');
            expect(list.querySelector('strong').textContent).toBe('Product Reports');
        });

        it('respects text editing and supports keyboard navigation and dismissal', function () {
            var editor = document.createElement('textarea');

            fixture.appendChild(editor);
            init({}, control);
            press(editor, 'k', true);
            expect(dialog.open).toBeFalse();
            press(document.body, 'k', true);
            expect(document.activeElement).toBe(input);
            press(input, 'ArrowDown');
            expect(document.activeElement).toBe(list.querySelector('a'));
            press(document.activeElement, 'ArrowUp');
            expect(document.activeElement).toBe(input);
            search('dashboard');
            press(input, 'Escape');
            expect(dialog.open).toBeFalse();
        });

        it('opens the best match on Enter and does nothing with an empty result', function () {
            var click;

            start();
            search('reports');
            click = spyOn(list.querySelector('a'), 'click');
            press(input, 'Enter');
            search('no such page');
            press(input, 'Enter');
            expect(click).toHaveBeenCalledTimes(1);
        });
    });
});
