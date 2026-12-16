/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'ko',
    'uiRegistry',
    'MageOS_AdminForms/js/form/product-fields',
    'MageOS_AdminForms/js/form/find-field',
    'MageOS_AdminForms/js/form/reveal-field'
], function (ko, registry, fields, init, reveal) {
    'use strict';

    describe('Product field finder', function () {
        var form, section, first, second, trigger, dialog;

        function field(code, label) {
            return {
                index: code,
                inputName: 'product[' + code + ']',
                uid: 'test-' + code,
                label: label,
                visible: ko.observable(true),
                disabled: ko.observable(false)
            };
        }

        function start() {
            trigger = document.createElement('button');
            document.body.appendChild(trigger);
            init({form: 'test.finder'}, trigger);
            dialog = document.querySelector('.mageos-field-finder');
        }

        function key(target, value, modified) {
            var event = new KeyboardEvent('keydown', {key: value, altKey: !!modified, shiftKey: !!modified, bubbles: true, cancelable: true});

            target.dispatchEvent(event);

            return event.defaultPrevented;
        }

        beforeEach(function () {
            first = field('meta_title', 'Meta Title');
            second = field('meta_description', 'Description');
            section = {
                label: 'Search Engine Optimization',
                collapsible: true,
                open: jasmine.createSpy(),
                visible: ko.observable(true),
                elems: ko.observableArray([first, second])
            };
            form = {elems: ko.observableArray([section])};
            registry.set('test.finder', form);
        });

        afterEach(function () {
            registry.remove('test.finder');
            if (trigger) {
                ko.removeNode(trigger);
                expect(dialog.isConnected).toBeFalse();
                trigger = null;
            }
        });

        it('searches field labels, codes and sections without expanding or reading product values', function () {
            var results;

            second.value = jasmine.createSpy();
            section.elems.unshift(field('description', 'Déscription'));
            results = fields.collect(form);
            expect(fields.search(results, 'seo title')[0].component).toBe(first);
            expect(fields.search(results, 'META_description')[0].component).toBe(second);
            expect(fields.search(results, 'meta-description')[0].component).toBe(second);
            expect(fields.search(results, 'description').length).toBe(2);
            expect(fields.search(results, 'optimization').length).toBe(3);
            expect(second.value).not.toHaveBeenCalled();
            expect(section.open).not.toHaveBeenCalled();
        });

        it('rechecks visibility and ignores hidden fields, hidden parents and unrelated dialogs', function () {
            form.elems.push({openModal: jasmine.createSpy(), index: 'create_category_modal', elems: [
                field('name', 'Name')
            ]});
            first.visible(false);
            second.disabled(true);
            expect(fields.collect(form).length).toBe(1);
            expect(fields.collect(form)[0].disabled).toBeTrue();
            section.visible(false);
            expect(fields.collect(form)).toEqual([]);
        });

        it('includes advanced editor fields only when their launch button is available', function () {
            var launcher = {index: 'advanced_pricing_button', title: 'Pricing', disabled: ko.observable(true)},
                panel = {openModal: jasmine.createSpy(), index: 'advanced_pricing_modal', elems: [
                    field('special_price', 'Special Price')
                ]};

            form.elems.push(launcher, panel);
            expect(fields.search(fields.collect(form), 'special')).toEqual([]);
            launcher.disabled(false);
            expect(fields.search(fields.collect(form), 'pricing special')[0].panel).toBe(panel);
            expect(panel.openModal).not.toHaveBeenCalled();
        });

        it('distinguishes website names and excludes dynamic rows', function () {
            var website = field('12', ' '), matches;

            website.inputName = 'product[website_ids][12]';
            website.description = 'Canadian storefront';
            form.elems.push(website, {
                template: 'ui/dynamic-rows/templates/default', elems: [field('tier_price', 'Tier amount')]
            });
            matches = fields.search(fields.collect(form), 'canadian website');
            expect(matches.length).toBe(1);
            expect(matches[0].code).toBe('website_ids');
            expect(fields.search(fields.collect(form), 'tier')).toEqual([]);
        });

        it('keeps attribute labels as text and rebuilds results when the form changes', function () {
            first.label = '<em>Custom field</em>';
            start();
            trigger.click();
            expect(dialog.querySelector('li em')).toBeNull();
            expect(dialog.querySelector('li strong').textContent).toBe(first.label);
            dialog.close();
            section.elems([second]);
            trigger.click();
            expect(dialog.querySelectorAll('li').length).toBe(1);
            expect(dialog.querySelector('li strong').textContent).toBe('Description');
        });

        it('stops waiting for a late field when the user moves on', function (done) {
            var control = document.createElement('input');

            control.id = first.uid;
            reveal(fields.collect(form)[0], fail);
            document.dispatchEvent(new Event('pointerdown'));
            document.body.appendChild(control);
            window.requestAnimationFrame(function () {
                expect(document.activeElement).not.toBe(control);
                control.remove();
                done();
            });
        });

        it('preserves typing and other dialogs and supports keyboard selection with an empty state', function () {
            var input, other = document.createElement('input');

            start();
            document.body.appendChild(other);
            expect(key(other, '/')).toBeFalse();
            other.remove();
            expect(key(trigger, '/')).toBeFalse();
            expect(key(trigger, 'F', true)).toBeTrue();
            expect(dialog.open).toBeTrue();
            input = dialog.querySelector('input');
            expect(document.activeElement).toBe(input);
            expect(key(input, '/')).toBeFalse();
            expect(key(input, 'F', true)).toBeFalse();
            expect(key(input, 'ArrowDown')).toBeTrue();
            expect(dialog.querySelector('[aria-selected=true] strong').textContent).toBe('Description');
            expect(key(input, 'ArrowUp')).toBeTrue();
            expect(dialog.querySelector('[aria-selected=true] strong').textContent).toBe('Meta Title');
            input.value = 'no match';
            input.dispatchEvent(new Event('input'));
            expect(input.hasAttribute('aria-activedescendant')).toBeFalse();
            key(input, 'Enter');
            input.dispatchEvent(new KeyboardEvent('keyup', {key: 'Enter'}));
            expect(dialog.open).toBeTrue();
            expect(section.open).not.toHaveBeenCalled();
        });

        it('keeps Enter inside the finder when launched from a collapsible heading', function () {
            var heading = document.createElement('button'),
                toggle = jasmine.createSpy('toggle');

            heading.addEventListener('keyup', toggle);
            document.body.appendChild(heading);
            start();
            heading.focus();
            key(heading, 'F', true);
            expect(key(document.activeElement, 'Enter')).toBeTrue();
            expect(dialog.open).toBeTrue();
            expect(section.open).not.toHaveBeenCalled();
            document.activeElement.dispatchEvent(new KeyboardEvent('keyup', {key: 'Enter', bubbles: true}));
            expect(toggle).not.toHaveBeenCalled();
            expect(section.open).toHaveBeenCalledTimes(1);
            expect(dialog.open).toBeFalse();
            document.dispatchEvent(new Event('pointerdown'));
            heading.remove();
        });

        it('ignores Enter released after composition or focus changes', function () {
            var input;

            start();
            trigger.click();
            input = dialog.querySelector('input');
            input.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', isComposing: true}));
            input.dispatchEvent(new KeyboardEvent('keyup', {key: 'Enter'}));
            expect(section.open).not.toHaveBeenCalled();
            key(input, 'Enter');
            dialog.querySelector('button').focus();
            input.focus();
            input.dispatchEvent(new KeyboardEvent('keyup', {key: 'Enter'}));
            expect(section.open).not.toHaveBeenCalled();
            expect(dialog.open).toBeTrue();
        });

        it('opens only the target section and waits for a lazily rendered input', function (done) {
            var control = document.createElement('input'), input;

            control.id = first.uid;
            control.value = 'Draft';
            section.open.and.callFake(function () {
                window.requestAnimationFrame(function () {
                    document.body.appendChild(control);
                });
            });
            start();
            trigger.click();
            input = dialog.querySelector('input');
            key(input, 'Enter');
            input.dispatchEvent(new KeyboardEvent('keyup', {key: 'Enter'}));
            expect(dialog.open).toBeFalse();
            expect(section.open).toHaveBeenCalledTimes(1);
            window.requestAnimationFrame(function () {
                expect(document.activeElement).toBe(control);
                expect(control.value).toBe('Draft');
                control.remove();
                done();
            });
        });

        it('keeps focus on a read-only field when its label has a favorite button', function (done) {
            var wrapper = document.createElement('div'),
                star = document.createElement('button'),
                input = document.createElement('input');

            wrapper.className = 'admin__field';
            star.className = 'product-field-star';
            input.id = first.uid;
            input.disabled = true;
            first.disabled(true);
            wrapper.append(star, input);
            document.body.appendChild(wrapper);
            reveal(fields.collect(form)[0], fail);
            window.requestAnimationFrame(function () {
                expect(document.activeElement).toBe(wrapper);
                wrapper.remove();
                done();
            });
        });

        it('focuses inherited settings without enabling them or toggling the override', function (done) {
            var wrapper = document.createElement('div'),
                input = document.createElement('input'),
                override = document.createElement('input');

            wrapper.className = 'admin__field';
            input.id = first.uid;
            input.disabled = true;
            override.type = 'checkbox';
            override.checked = true;
            wrapper.append(input, override);
            document.body.appendChild(wrapper);
            reveal(fields.collect(form)[0], fail);
            window.requestAnimationFrame(function () {
                expect(document.activeElement).toBe(override);
                expect(input.disabled).toBeTrue();
                expect(override.checked).toBeTrue();
                wrapper.remove();
                done();
            });
        });
    });
});
