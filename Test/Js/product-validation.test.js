/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'ko',
    'uiRegistry',
    'MageOS_AdminUsability/js/form/validation'
], function (ko, registry, init) {
    'use strict';

    describe('Product validation navigation', function () {
        var form, trigger, fixture, list, dialog, next, previous, sku, price, urlKey, validate;

        function field(code, label) {
            var input = document.createElement('input');

            input.id = 'product-test-' + code;
            input.value = 'Unsaved';
            fixture.appendChild(input);

            return {
                index: code,
                uid: input.id,
                inputName: 'product[' + code + ']',
                label: label,
                visible: ko.observable(true),
                disabled: ko.observable(false),
                error: ko.observable(''),
                validate: jasmine.createSpy(),
                input: input
            };
        }

        function flush() {
            ko.tasks.runEarly();
        }

        beforeEach(function () {
            fixture = document.createElement('div');
            document.body.appendChild(fixture);
            trigger = document.createElement('button');
            fixture.appendChild(trigger);
            sku = field('sku', 'SKU');
            price = field('price', 'Price');
            urlKey = field('url_key', 'URL Key');
            form = {
                elems: ko.observableArray([sku, price, {
                    label: 'Search Engine Optimization',
                    open: jasmine.createSpy(),
                    collapsible: true,
                    elems: [urlKey]
                }]),
                source: {
                    on: function (name, callback) {
                        expect(name).toBe('data.validate');
                        validate = callback;
                    },
                    get: jasmine.createSpy().and.returnValue(true),
                    off: jasmine.createSpy()
                }
            };
            registry.set('test.validation', form);
            init({form: 'test.validation'}, trigger);
            list = fixture.querySelector('.product-errors-list');
            next = fixture.querySelector('.product-errors-next');
            previous = fixture.querySelector('.product-errors-prev');
            dialog = document.querySelector('.mageos-error-review');
        });

        afterEach(function () {
            ko.removeNode(fixture);
            registry.remove('test.validation');
        });

        it('follows existing validation messages and removes corrected, hidden and disabled fields', function () {
            expect(list.parentNode.style.display).toBe('none');
            sku.error('Required');
            price.error('Use a number');
            urlKey.error('Trailing hyphen');
            flush();
            expect(list.textContent).toContain('3 errors');
            price.disabled(true);
            urlKey.visible(false);
            flush();
            expect(list.textContent).toContain('1 error');
            list.click();
            expect(dialog.querySelectorAll('li').length).toBe(1);
            sku.error('');
            flush();
            expect(list.parentNode.style.display).toBe('none');
            expect(dialog.open).toBeFalse();
            expect(sku.validate).not.toHaveBeenCalled();
            expect(sku.input.value).toBe('Unsaved');
        });

        it('renders label, section and message as text and opens only the chosen field', function (done) {
            sku.error('Required');
            urlKey.error('<em>Invalid URL</em>');
            flush();
            list.click();
            expect(dialog.open).toBeTrue();
            expect(dialog.querySelector('em')).toBeNull();
            expect(dialog.textContent).toContain('<em>Invalid URL</em>');
            expect(dialog.textContent).toContain('Search Engine Optimization');
            dialog.querySelectorAll('li button')[1].click();
            expect(dialog.open).toBeFalse();
            expect(form.elems()[2].open).toHaveBeenCalledTimes(1);
            window.requestAnimationFrame(function () {
                expect(document.activeElement).toBe(urlKey.input);
                done();
            });
        });

        it('wraps in form order and keeps the last position after a correction', function (done) {
            sku.error('Required');
            price.error('Number');
            urlKey.error('Trailing hyphen');
            flush();
            price.input.focus();
            price.error('');
            flush();
            next.click();
            window.requestAnimationFrame(function () {
                expect(document.activeElement).toBe(urlKey.input);
                next.click();
                window.requestAnimationFrame(function () {
                    expect(document.activeElement).toBe(sku.input);
                    previous.click();
                    window.requestAnimationFrame(function () {
                        expect(document.activeElement).toBe(urlKey.input);
                        done();
                    });
                });
            });
        });

        it('waits for the validation cycle and takes the user to the first remaining issue', function (done) {
            urlKey.input.focus();
            validate();
            price.error('Use a number');
            sku.error('Required');
            setTimeout(function () {
                window.requestAnimationFrame(function () {
                    expect(document.activeElement).toBe(sku.input);
                    expect(form.source.get).toHaveBeenCalledWith('params.invalid');
                    done();
                });
            }, 0);
        });

        it('rechecks the active attribute set and discards removed fields', function () {
            price.error('Use a number');
            flush();
            form.elems.remove(price);
            flush();
            expect(list.parentNode.style.display).toBe('none');
            price.error('Stale');
            flush();
            expect(list.parentNode.style.display).toBe('none');
            urlKey.error('Invalid');
            flush();
            list.click();
            expect(dialog.querySelector('strong').textContent).toBe('URL Key');
        });

        it('associates existing inline feedback and restores the original ARIA attributes', function () {
            var wrapper = document.createElement('div'),
                message = document.createElement('span');

            wrapper.className = 'admin__field';
            message.className = 'admin__field-error';
            message.textContent = 'Required';
            sku.input.setAttribute('aria-describedby', 'existing-note');
            sku.input.setAttribute('aria-invalid', 'false');
            wrapper.append(sku.input, message);
            fixture.appendChild(wrapper);
            sku.error('Required');
            flush();
            expect(sku.input.getAttribute('aria-invalid')).toBe('true');
            expect(document.getElementById(sku.input.getAttribute('aria-errormessage'))).toBe(message);
            expect(sku.input.getAttribute('aria-describedby')).toBe('existing-note');
            sku.error('');
            flush();
            expect(sku.input.getAttribute('aria-invalid')).toBe('false');
            expect(sku.input.hasAttribute('aria-errormessage')).toBeFalse();
        });

        it('leaves focus in an open dialog during validation', function (done) {
            sku.error('Required');
            flush();
            list.click();
            validate();
            setTimeout(function () {
                expect(dialog.open).toBeTrue();
                expect(document.activeElement).toBe(dialog.querySelector('li button'));
                done();
            }, 0);
        });

        it('avoids moving focus after successful validation', function (done) {
            form.source.get.and.returnValue(false);
            price.input.focus();
            validate();
            setTimeout(function () {
                expect(document.activeElement).toBe(price.input);
                expect(dialog.open).toBeFalse();
                expect(form.elems()[2].open).not.toHaveBeenCalled();
                done();
            }, 0);
        });

        it('cleans up the dialog and event handler when the toolbar is removed', function () {
            sku.error('Required');
            flush();
            list.click();
            ko.removeNode(trigger);
            expect(dialog.isConnected).toBeFalse();
            expect(list.isConnected).toBeFalse();
            expect(form.source.off).toHaveBeenCalledWith('mageosFieldErrors');
        });
    });
});
