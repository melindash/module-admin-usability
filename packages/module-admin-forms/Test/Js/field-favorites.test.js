/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'ko', 'MageOS_AdminExperienceCore/js/personal-list', 'MageOS_AdminForms/js/form/favorites'
], function (ko, lists, favorites) {
    'use strict';

    describe('Personal product field shortcuts', function () {
        var trigger, finder, select, panel, form, field;

        beforeEach(function () {
            field = {index: 'price', label: 'Price', uid: 'price', inputName: 'product[price]'};
            form = {elems: ko.observableArray([field])};
            trigger = document.createElement('button');
            document.body.append(trigger);
            finder = document.createElement('dialog');
            finder.innerHTML = '<div role="status"></div>';
            select = favorites(form, trigger, finder);
            panel = document.querySelector('dialog.mageos-favorites');
        });

        afterEach(function () {
            ko.removeNode(trigger);
            localStorage.removeItem('mageos.admin.test-one.fields');
        });

        it('does not persist labels or share preferences between admins', function () {
            lists.create('fields', 'test-one').write(['main:product[price]']);
            expect(lists.create('fields', 'test-one').read()).toEqual(['main:product[price]']);
            expect(lists.create('fields', 'test-two').read()).toEqual([]);
        });

        it('preserves unavailable fields while reordering visible entries', function () {
            expect(lists.swap(['a', 'hidden', 'b'], 'b', 'a')).toEqual(['b', 'hidden', 'a']);
        });

        it('hides missing fields without discarding their stars and allows removing the last favorite', function () {
            select({component: field, label: field.label});
            finder.querySelector('button').click();
            form.elems([]);
            trigger.previousElementSibling.click();
            expect(panel.querySelector('.tool-link')).toBeNull();
            panel.close();
            form.elems.push(field);
            trigger.previousElementSibling.click();
            expect(panel.querySelector('strong').textContent).toBe('Price');
            panel.querySelector('.remove-star').click();
            expect(panel.querySelector('.tool-link')).toBeNull();
            expect(finder.querySelector('button').getAttribute('aria-pressed')).toBe('false');
        });

        it('recovers from invalid saved data and keeps changes in memory on a failed write', function () {
            var list;

            localStorage.setItem('mageos.admin.test-one.fields', '{');
            list = lists.create('fields', 'test-one');
            expect(list.read()).toEqual([]);
            spyOn(Storage.prototype, 'setItem').and.throwError('Unavailable');
            expect(list.write(['price'])).toBeFalse();
            expect(list.read()).toEqual(['price']);
        });
    });
});
