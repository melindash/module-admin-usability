/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['ko', 'uiRegistry', 'MageOS_AdminForms/js/form/changes'], function (ko, registry, init) {
    'use strict';

    describe('Unsaved product field changes', function () {
        var form, trigger, toggle, panel, name, price;

        function field(code, value) {
            return {
                label: code, index: code, uid: 'change-' + code, inputName: 'product[' + code + ']',
                initialValue: value, value: ko.observable(value), disabled: ko.observable(false),
                visible: ko.observable(true), elementTmpl: 'ui/form/element/input'
            };
        }

        beforeEach(function () {
            name = field('name', 'Original');
            price = field('price', '12.00');
            form = {elems: ko.observableArray([name, price])};
            registry.set('changes.form', form);
            trigger = document.createElement('button');
            document.body.append(trigger);
            init({form: 'changes.form'}, trigger);
            toggle = trigger.previousElementSibling;
            panel = document.querySelector('dialog.mageos-changes');
        });

        afterEach(function () {
            registry.remove('changes.form');
            ko.removeNode(trigger);
        });

        it('restores the original value after repeated edits while preserving unrelated changes', function () {
            expect(toggle.hidden).toBeTrue();
            name.value('First draft');
            name.value('<em>Second draft</em>');
            price.value('0');
            toggle.click();
            expect(panel.querySelector('ins').textContent).toBe('<em>Second draft</em>');
            expect(panel.querySelector('em')).toBeNull();
            expect(panel.querySelectorAll('li').length).toBe(2);
            panel.querySelector('.undo-field').click();
            expect(name.value()).toBe('Original');
            expect(price.value()).toBe('0');
            expect(panel.querySelectorAll('li').length).toBe(1);
            price.value('12.00');
            expect(toggle.hidden).toBeTrue();
        });

        it('ignores an empty initial value on a linked inventory control', function () {
            var qty = field('qty', 0),
                linked = field('qty', '');

            linked.value(0);
            form.elems.push(qty, linked);
            expect(toggle.hidden).toBeTrue();
            qty.value('5');
            linked.value('5');
            toggle.click();
            expect(panel.querySelectorAll('li').length).toBe(1);
            panel.querySelector('.undo-field').click();
            expect(qty.value()).toBe(0);
            expect(toggle.hidden).toBeTrue();
        });

        it('deduplicates linked controls and omits hidden, disabled or inherited fields', function () {
            var copy = field('price', '12.00');

            form.elems.push(copy);
            price.value('90');
            copy.value('90');
            name.disabled(true);
            name.value('Changed');
            toggle.click();
            expect(panel.querySelectorAll('li').length).toBe(1);
            price.visible(false);
            copy.disabled(true);
            expect(toggle.hidden).toBeTrue();
            name.isUseDefault = ko.observable(true);
            name.disabled(false);
            expect(toggle.hidden).toBeTrue();
        });

        it('does not offer undo for editors, collections or passwords', function () {
            price.elementTmpl = 'ui/content/content';
            name.inputType = 'password';
            form.elems([price, name, field('links', [])]);
            price.value('rich text');
            name.value('sensitive');
            form.elems()[2].value(['link']);
            expect(toggle.hidden).toBeTrue();
        });

        it('uses select labels and avoids counting a type-only change', function () {
            var select = field('visibility', 1);

            select.elementTmpl = 'ui/form/element/select';
            select.indexedOptions = {1: {label: 'Hidden'}, 2: {label: 'Catalog'}};
            form.elems.push(select);
            select.value('1');
            expect(toggle.hidden).toBeTrue();
            select.value('2');
            toggle.click();
            expect(panel.querySelector('del').textContent).toBe('Hidden');
            expect(panel.querySelector('ins').textContent).toBe('Catalog');
            panel.querySelector('.undo-field').click();
            expect(select.value()).toBe(1);
        });

        it('rejects stale undo actions after another change or a permission change', function () {
            var stale;

            name.value('Draft');
            toggle.click();
            stale = panel.querySelector('.undo-field');
            name.value('Newer draft');
            stale.click();
            expect(name.value()).toBe('Newer draft');
            stale = panel.querySelector('.undo-field');
            name.disabled(true);
            stale.click();
            expect(name.value()).toBe('Newer draft');
        });
    });
});
