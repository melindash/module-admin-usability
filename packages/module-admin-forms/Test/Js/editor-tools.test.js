/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'ko', 'uiRegistry', 'MageOS_AdminForms/js/form/editor',
    'MageOS_AdminForms/js/form/product-fields', 'MageOS_AdminForms/js/form/reveal-field'
], function (ko, registry, init, fields, reveal) {
    'use strict';

    describe('Editor-specific field tools', function () {
        var adminContext, trigger, form, field, registered = [], prefix = 'mageos.admin.tools-test.';

        function register(name, value) {
            registry.set(name, value);
            registered.push(name);
        }

        function mount(name, children) {
            trigger = document.createElement('button');
            document.body.append(trigger);
            form = {
                name: name,
                elems: ko.observableArray(children),
                insertChild: jasmine.createSpy(),
                source: {on: jasmine.createSpy(), off: jasmine.createSpy()}
            };
            register(name, form);
            init({form: name}, trigger);
        }

        function unmount() {
            ko.removeNode(trigger);
            registered.forEach(function (name) {
                registry.remove(name);
            });
            registered = [];
            trigger = null;
        }

        beforeEach(function () {
            adminContext = document.createElement('div');
            adminContext.id = 'mageos-admin-context';
            adminContext.dataset.preferenceScope = 'tools-test';
            document.body.append(adminContext);
            field = {
                label: 'Title', index: 'title', uid: 'tools-title', inputName: 'title',
                elementTmpl: 'ui/form/element/input', initialValue: 'Original', value: ko.observable('Original'),
                error: ko.observable(false)
            };
        });

        afterEach(function () {
            if (trigger) {
                unmount();
            }
            adminContext.remove();
            Object.keys(localStorage).filter(function (key) {
                return key.startsWith(prefix);
            }).forEach(function (key) {
                localStorage.removeItem(key);
            });
        });

        it('isolates identical page and block fields and leaves existing product settings in place', function () {
            localStorage.setItem(prefix + 'product.fields', '["main:product[name]"]');
            mount('cms_page_form.cms_page_form', [field]);
            trigger.click();
            document.querySelector('.finder-star').click();
            expect(JSON.parse(localStorage.getItem(prefix + 'cms_page.fields'))).toEqual(['main:title']);
            unmount();
            mount('cms_block_form.cms_block_form', [field]);
            trigger.click();
            expect(document.querySelector('.finder-star').getAttribute('aria-pressed')).toBe('false');
            expect(document.querySelector('.mageos-field-finder small').textContent).toBe('Block details');
            expect(JSON.parse(localStorage.getItem(prefix + 'product.fields'))).toEqual(['main:product[name]']);
        });

        it('walks the form once per structure change for every tool and stops once they are released', function () {
            var walks = 0;

            function extra(index) {
                return Object.assign({}, field, {
                    label: index, index: index, uid: 'tools-' + index, inputName: index, value: ko.observable('')
                });
            }

            mount('cms_page_form.cms_page_form', [field]);
            Object.defineProperty(form, 'label', {
                get: function () {
                    walks++;

                    return '';
                }
            });
            form.elems.push(extra('sku'));
            expect(walks).toBe(1);
            unmount();
            walks = 0;
            form.elems.push(extra('weight'));
            expect(walks).toBe(0);
        });

        it('releases dialogs and listeners before binding the next category', function () {
            var previous;

            mount('category_form.category_form', [field]);
            previous = form;
            field.value('Draft');
            trigger.click();
            unmount();
            expect(previous.source.off).toHaveBeenCalledWith('mageosFieldErrors');
            expect(document.querySelector('dialog.mageos-field-finder')).toBeNull();
            expect(document.querySelector('.mageos-error-review')).toBeNull();
            expect(document.querySelector('.mageos-field-tools')).toBeNull();
            mount('category_form.category_form', []);
            field.error('Old error');
            ko.tasks.runEarly();
            expect(document.querySelectorAll('.mageos-field-finder').length).toBe(1);
            expect(document.querySelector('.mageos-changes-toggle').hidden).toBeTrue();
            expect(document.querySelector('.mageos-product-errors').style.display).toBe('none');
        });

        it('activates Account Information before focusing a field in a lazy tab', function (done) {
            var control = document.createElement('input'),
                tab = {template: 'ui/area', label: 'Account Information', elems: [field], activate: function () {
                    document.body.append(control);
                }},
                entry;

            control.id = field.uid;
            mount('customer_form.areas', [tab]);
            entry = fields.collect(form)[0];
            expect(entry.path).toBe('Account Information');
            reveal(entry, fail);
            window.requestAnimationFrame(function () {
                expect(document.activeElement).toBe(control);
                control.remove();
                done();
            });
        });

        it('uses the visible change count as the button name and keeps the icon named', function () {
            var toggle;

            mount('cms_page_form.cms_page_form', [field]);
            field.value('Revised');
            toggle = document.querySelector('.mageos-changes-toggle');
            expect(toggle.textContent).toBe('1 change');
            expect(toggle.hasAttribute('aria-label')).toBeFalse();
            expect(document.querySelector('.mageos-favorites-toggle').getAttribute('aria-label'))
                .toBe('Favorite fields');
        });

        it('only renders customer values on request and supports undo for email controls', function () {
            var dialog;

            field.elementTmpl = 'ui/form/element/email';
            mount('customer_form.areas', [field]);
            field.value('draft@example.org');
            document.querySelector('.mageos-changes-toggle').click();
            dialog = document.querySelector('dialog.mageos-changes');
            expect(dialog.textContent).not.toContain('draft@example.org');
            dialog.querySelector('.compare-field').click();
            expect(dialog.querySelector('ins').textContent).toBe('draft@example.org');
            dialog.querySelector('.compare-field').click();
            expect(dialog.textContent).not.toContain('draft@example.org');
            dialog.querySelector('.undo-field').click();
            expect(field.value()).toBe('Original');
        });

        it('labels the CMS content editor and skips embedded forms', function () {
            var content = {index: 'content', uid: 'body', inputName: 'content', elementTmpl: 'ui/content/content'};

            mount('cms_block_form.cms_block_form', [content, {template: 'ui/form/insert', elems: [field]}]);
            expect(fields.collect(form).map(function (entry) {
                return entry.label;
            })).toEqual(['Content']);
            expect(document.querySelector('.mageos-changes-toggle').hidden).toBeTrue();
        });

        it('orders block metadata independently of the editor and saves only field keys', function () {
            var identifier = {index: 'identifier', label: 'Identifier'},
                container = {
                    elems: ko.observableArray([field, identifier, {index: 'content', label: 'Content'}]),
                    insertChild: jasmine.createSpy()
                };

            register('cms_block_form.cms_block_form.general', container);
            mount('cms_block_form.cms_block_form', [container]);
            document.querySelector('.mageos-layout-toggle').click();
            expect(document.querySelectorAll('.mageos-layout li').length).toBe(2);
            document.querySelector('.mageos-layout .move-down').click();
            expect(container.insertChild).toHaveBeenCalled();
            expect(JSON.parse(localStorage.getItem(prefix + 'cms_block.order'))).toEqual(['identifier', 'title']);
        });

        it('lets users pick only one starting customer tab', function () {
            var tabs = ['customer', 'address'].map(function (id) {
                return {template: 'ui/area', index: id, label: id, activate: jasmine.createSpy()};
            });

            register('customer_form.sections', {elems: ko.observableArray(tabs), insertChild: jasmine.createSpy()});
            mount('customer_form.areas', tabs);
            document.querySelector('.mageos-layout-toggle').click();
            document.querySelector('.mageos-layout li:first-child input').click();
            document.querySelector('.mageos-layout li:last-child input').click();
            expect(tabs[1].activate).toHaveBeenCalledTimes(1);
            expect(JSON.parse(localStorage.getItem(prefix + 'customer.layout'))).toEqual(['open:address']);
        });
    });
});
