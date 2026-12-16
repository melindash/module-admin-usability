/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'ko', 'uiRegistry', 'MageOS_AdminUsability/js/form/draft-fields', 'MageOS_AdminUsability/js/form/draft'
], function (ko, registry, drafts, init) {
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
            settings = {base: '', type: 'product', url: '/draft', writer: 'test', lifetime: 120};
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
