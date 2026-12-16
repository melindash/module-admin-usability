/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'MageOS_AdminExperienceCore/js/personal-list',
    'MageOS_AdminUsability/js/personal-list'
], function (preferences, legacyPreferences) {
    'use strict';

    describe('Shared admin preference lists', function () {
        var context, key = 'mageos.admin.spec-one.product.fields';

        beforeEach(function () {
            context = document.createElement('span');
            context.id = 'mageos-admin-context';
            context.dataset.preferenceScope = 'spec-one';
            document.body.append(context);
        });

        afterEach(function () {
            context.remove();
            localStorage.removeItem(key);
        });

        it('resolves the former combined module path to the same helper', function () {
            expect(legacyPreferences).toBe(preferences);
        });

        it('reads existing favorites without a menu and keeps an open list bound to its owner', function () {
            var first;

            localStorage.setItem(key, '["price","price",null,1,""]');
            first = preferences.create('product.fields');
            expect(first.read()).toEqual(['price']);
            context.dataset.preferenceScope = 'spec-two';
            expect(first.write(['name'])).toBeTrue();
            expect(preferences.create('product.fields').read()).toEqual([]);
            context.dataset.preferenceScope = 'spec-one';
            expect(preferences.create('product.fields').read()).toEqual(['name']);
        });

        it('keeps preferences in memory without a signed-in scope', function () {
            var list;

            spyOn(Storage.prototype, 'getItem');
            spyOn(Storage.prototype, 'setItem');
            context.dataset.preferenceScope = '0';
            expect(preferences.create('product.fields').write(['price'])).toBeFalse();
            context.remove();
            list = preferences.create('product.fields');
            expect(list.write(['price'])).toBeFalse();
            expect(list.read()).toEqual(['price']);
            expect(preferences.create('product.fields').read()).toEqual([]);
            expect(Storage.prototype.getItem).not.toHaveBeenCalled();
            expect(Storage.prototype.setItem).not.toHaveBeenCalled();
        });

        it('retains a private copy when storage is blocked', function () {
            var list, fields = ['price'];

            spyOn(Storage.prototype, 'getItem').and.throwError('blocked');
            spyOn(Storage.prototype, 'setItem').and.throwError('blocked');
            list = preferences.create('product.fields');
            expect(list.write(fields)).toBeFalse();
            fields.pop();
            list.read().pop();
            expect(list.read()).toEqual(['price']);
        });
    });
});
