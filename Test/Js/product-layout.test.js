/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'ko', 'uiRegistry', 'MageOS_AdminUsability/js/form/layout'
], function (ko, registry, init) {
    'use strict';

    describe('Personal product layout', function () {
        var trigger, panel, adminContext, form, details, first, second, modal, hidden,
            order = 'mageos.admin.test-layout.product.order',
            defaults = 'mageos.admin.test-layout.product.layout';

        function section(id, opened) {
            return {
                index: id, label: id, collapsible: true, visible: ko.observable(true),
                opened: ko.observable(opened), error: ko.observable(false),
                open: function () {
                    this.opened(true);
                },
                close: function () {
                    this.opened(false);
                }
            };
        }

        function start() {
            init({form: 'personal.form'}, trigger);
            trigger.previousElementSibling.click();
            panel = document.querySelector('dialog.mageos-layout');
        }

        beforeEach(function () {
            adminContext = document.createElement('div');
            adminContext.id = 'mageos-admin-context';
            adminContext.dataset.preferenceScope = 'test-layout';
            trigger = document.createElement('button');
            document.body.append(adminContext, trigger);
            first = section('Content', false);
            second = section('SEO', false);
            hidden = section('Internal', false);
            hidden.visible(false);
            modal = {index: 'dialog'};
            details = {index: 'details', value: ko.observable('draft')};
            form = {
                elems: ko.observableArray([details, first, modal, hidden, second]),
                insertChild: function (moves) {
                    var list = this.elems().slice();

                    moves.forEach(function (move) {
                        list.splice(list.indexOf(move.elem), 1);
                        list.splice(move.position ? list.indexOf(move.position.after) + 1 : 0, 0, move.elem);
                    });
                    this.elems(list);
                }
            };
            registry.set('personal.form', form);
        });

        afterEach(function () {
            ko.removeNode(trigger);
            adminContext.remove();
            registry.remove('personal.form');
            localStorage.removeItem(order);
            localStorage.removeItem(defaults);
        });

        it('reorders only eligible sections and keeps keyboard focus after the collection updates', function () {
            start();
            expect(panel.querySelectorAll('li').length).toBe(2);
            panel.querySelector('.move-down').click();
            ko.tasks.runEarly();
            expect(form.elems()).toEqual([details, second, modal, hidden, first]);
            expect(document.activeElement).toBe(panel.querySelector('li:last-child .move-up'));
            expect(JSON.parse(localStorage.getItem(order))).toEqual(['SEO', 'Content']);
            expect(details.value()).toBe('draft');
        });

        it('applies saved choices and restores original order, spacing and expansion on reset', function () {
            localStorage.setItem(order, JSON.stringify(['SEO', 'Missing', 'Content']));
            localStorage.setItem(defaults, JSON.stringify(['open:SEO', 'compact']));
            start();
            expect(form.elems()[1]).toBe(second);
            expect(document.body.classList.contains('mageos-compact-form')).toBeTrue();
            expect(second.opened()).toBeTrue();
            panel.querySelector('footer button').click();
            expect(document.body.classList.contains('mageos-compact-form')).toBeFalse();
            expect(form.elems()).toEqual([details, first, modal, hidden, second]);
            expect(second.opened()).toBeFalse();
            expect(details.value()).toBe('draft');
        });

        it('keeps error sections open and does not save automatic expansions as defaults', function () {
            start();
            panel.querySelector('li input').click();
            expect(first.opened()).toBeTrue();
            first.error(true);
            panel.querySelector('li input').click();
            expect(first.opened()).toBeTrue();
            expect(JSON.parse(localStorage.getItem(defaults))).toEqual(['closed:Content']);
            second.open();
            expect(JSON.parse(localStorage.getItem(defaults))).toEqual(['closed:Content']);
        });

        it('uses defaults for newly available sections without reopening manually collapsed ones', function () {
            localStorage.setItem(defaults, JSON.stringify(['open:SEO', 'open:Internal']));
            start();
            second.close();
            hidden.visible(true);
            ko.tasks.runEarly();
            expect(hidden.opened()).toBeTrue();
            expect(second.opened()).toBeFalse();
            expect(panel.querySelectorAll('li').length).toBe(3);
        });
    });
});
