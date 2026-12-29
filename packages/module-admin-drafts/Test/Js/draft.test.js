/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'ko', 'uiRegistry', 'MageOS_AdminDrafts/js/form/draft-fields', 'MageOS_AdminDrafts/js/form/draft',
    'MageOS_AdminExperienceCore/js/editor-lifecycle'
], function (ko, registry, drafts, init, lifecycle) {
    'use strict';

    describe('Private editor recovery', function () {
        var field, product, row, trigger, settings;

        function start() {
            registry.set('draft.form', {
                name: 'product_form.product_form', elems: ko.observableArray([product]),
                namespace: 'product_form', source: {client: {urls: {save: '/save'}}}
            });
            trigger = document.createElement('button');
            document.body.append(trigger);
            init({form: 'draft.form', draft: settings}, trigger);
        }

        beforeEach(function () {
            product = {
                index: 'name', label: 'Name', uid: 'draft-name', dataScope: 'data.product.name',
                inputName: 'product[name]', initialValue: 'Pack', value: ko.observable('Pack'),
                elementTmpl: 'ui/form/element/input'
            };
            field = {component: product};
            row = {key: product.dataScope, before: 'Pack', after: 'Travel bag'};
            settings = {
                base: '', type: 'product', url: '/draft', writer: 'test', lifetime: 120,
                record: 8, signature: 'signed'
            };
        });

        afterEach(function () {
            if (trigger) {
                ko.removeNode(trigger);
                registry.remove('draft.form');
                trigger = null;
            }
        });

        it('captures focused text before blur without modifying the live control', function () {
            var typing = {input: product.uid, value: row.after};

            expect(drafts.snapshot([field, field], false, typing).fields).toEqual([row]);
            expect(product.value()).toBe(row.before);
            expect(drafts.snapshot([field], false).dirty).toBeFalse();
        });

        it('uses the main quantity baseline even when typing in Advanced Inventory', function () {
            var key = 'data.product.quantity_and_stock_status.qty',
                main = {...product, dataScope: key, initialValue: 0, value: ko.observable(0)},
                linked = {...main, uid: 'modal-qty', initialValue: '', value: ko.observable(0)},
                entries = [{component: main}, {component: linked}],
                edit = {key: key, before: 0, after: '5'};

            expect(drafts.snapshot(entries, false)).toEqual({dirty: false, fields: []});
            expect(drafts.snapshot(entries, false, {input: linked.uid, value: '5'}).fields).toEqual([edit]);
            main.value('5');
            linked.value('5');
            expect(drafts.snapshot(entries, false).fields).toEqual([edit]);
            main.value(0);
            expect(drafts.inspect(edit, entries, false).reason).toBe('');
        });

        it('still guards separate inputs without a recoverable data scope', function () {
            var first = {...product, dataScope: undefined},
                second = {...first, uid: 'unscoped', value: ko.observable('Changed')};

            expect(drafts.snapshot([{component: first}, {component: second}], false))
                .toEqual({dirty: true, fields: []});
        });

        it('does not copy secrets, inherited fields or unapproved customer attributes', function () {
            product.value('Changed');
            product.dataScope = 'data.customer.taxvat';
            expect(drafts.snapshot([field], true)).toEqual({dirty: true, fields: []});
            product.dataScope = 'data.customer.email';
            expect(drafts.snapshot([field], true).fields.length).toBe(1);
            product.dataScope = 'data.product.api_token';
            expect(drafts.snapshot([field], false).fields).toEqual([]);
            product.dataScope = row.key;
            product.isUseDefault = ko.observable(true);
            expect(drafts.snapshot([field], false).fields).toEqual([]);
            product.isUseDefault(false);
            product.inputType = 'password';
            expect(drafts.snapshot([field], false).fields).toEqual([]);
        });

        it('blocks changed baselines, local edits, removed options and inaccessible fields', function () {
            expect(drafts.inspect(row, [field], false).reason).toBe('');
            product.value('Newer edit');
            expect(drafts.inspect(row, [field], false).reason).toContain('Edited');
            product.initialValue = product.value();
            expect(drafts.inspect(row, [field], false).reason).toContain('Saved value changed');
            product.initialValue = row.before;
            product.value(row.before);
            product.indexedOptions = {};
            expect(drafts.inspect(row, [field], false).reason).toContain('Option unavailable');
            field.disabled = true;
            expect(drafts.inspect(row, [field], false).field).toBeUndefined();
        });

        it('uses Review draft as the accessible name and keeps the dialog description', function () {
            var toggle;

            settings.pending = true;
            start();
            toggle = document.querySelector('.mageos-draft-toggle');
            expect(toggle.textContent).toBe('Review draft');
            expect(toggle.hasAttribute('aria-label')).toBeFalse();
            expect(document.querySelector('dialog.mageos-draft').getAttribute('aria-label'))
                .toBe('Recover unsaved changes');
        });

        it('guards dirty exits and releases the guard when the editor is replaced', function () {
            function blocked() {
                var event = new Event('beforeunload', {cancelable: true});

                window.dispatchEvent(event);

                return event.defaultPrevented;
            }

            settings.pending = true;
            start();
            expect(blocked()).toBeFalse();
            product.value('Changed');
            expect(blocked()).toBeTrue();
            product.value(row.before);
            expect(blocked()).toBeFalse();
            product.value('Changed again');
            ko.cleanNode(trigger);
            expect(blocked()).toBeFalse();
            expect(document.querySelector('.mageos-draft-notice')).toBeNull();
        });

        it('sends one final empty backup only on explicit discard', function () {
            var fetch = spyOn(window, 'fetch').and.returnValue(new Promise(function () {}));

            jasmine.clock().install();
            try {
                start();
                product.value('Edited');
                ko.tasks.runEarly();
                jasmine.clock().tick(950);
                expect(fetch.calls.count()).toBe(1);
                expect(fetch.calls.first().args[1].body.get('fields')).toContain('Edited');
                lifecycle.disposeWithin(trigger.parentElement, true);
                jasmine.clock().tick(2000);
                expect(fetch.calls.count()).toBe(2);
                expect(fetch.calls.mostRecent().args[1].body.get('fields')).toBe('[]');
                expect(fetch.calls.mostRecent().args[1].body.get('sequence')).toBe('2');
                fetch.calls.allArgs().forEach(function (call) {
                    expect(call[1].body.get('record')).toBe('8');
                    expect(call[1].body.get('signature')).toBe('signed');
                });
                expect(document.querySelector('.mageos-draft-notice')).toBeNull();
            } finally {
                jasmine.clock().uninstall();
            }
        });

        it('ignores a form that resolves after the toolbar was cleaned', function () {
            trigger = document.createElement('button');
            document.body.append(trigger);
            init({form: 'draft.form', draft: settings}, trigger);
            ko.cleanNode(trigger);
            registry.set('draft.form', {name: 'product_form.product_form', elems: ko.observableArray([])});
            expect(document.querySelector('.mageos-draft-notice')).toBeNull();
        });

        it('pauses writes for an unopened draft and only extends the session on request', function () {
            var fetch = spyOn(window, 'fetch').and.returnValue(new Promise(function () {}));

            jasmine.clock().install();
            jasmine.clock().mockDate();
            try {
                settings.pending = true;
                start();
                product.value('New typing');
                jasmine.clock().tick(91000);
                expect(fetch).not.toHaveBeenCalled();
                document.querySelector('.mageos-draft-notice button:not([hidden])').click();
                expect(fetch.calls.mostRecent().args[1].body.get('operation')).toBe('extend');
            } finally {
                jasmine.clock().uninstall();
            }
        });
    });
});
