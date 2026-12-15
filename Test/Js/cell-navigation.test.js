/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'MageOS_AdminUsability/js/grid/cell-navigation'
], function (navigation) {
    'use strict';

    describe('Product grid keyboard navigation', function () {
        var grid, first, last, price, edit;

        function cell(id, field) {
            var button = document.createElement('button');

            button.className = 'grid-cell-edit';
            button.dataset.recordId = id;
            button.dataset.field = field;
            grid.appendChild(button);

            return button;
        }

        function press(key, modifiers, type) {
            return navigation.keydown(Object.assign({
                currentTarget: document.activeElement,
                key: key,
                shiftKey: false
            }, modifiers), type || 'text', edit);
        }

        beforeEach(function () {
            grid = document.createElement('div');
            grid.dataset.role = 'grid';
            document.body.appendChild(grid);
            first = cell('12', 'name');
            cell('12', 'visibility').hidden = true;
            price = cell('12', 'price');
            cell('2', 'name');
            cell('2', 'price').disabled = true;
            cell('9', 'name');
            last = cell('9', 'price');
            edit = jasmine.createSpy();
            first.focus();
        });

        afterEach(function () {
            grid.remove();
        });

        it('moves by visible field and product, skipping unavailable cells', function () {
            expect(press('ArrowRight')).toBeFalse();
            expect(document.activeElement).toBe(price);
            press('ArrowDown');
            expect(document.activeElement).toBe(last);
            press('ArrowDown');
            expect(document.activeElement).toBe(last);
            press('ArrowUp');
            expect(document.activeElement).toBe(price);
            press('ArrowLeft');
            expect(document.activeElement).toBe(first);
            expect(edit).not.toHaveBeenCalled();
        });

        it('uses the current column order for row and page edges', function () {
            grid.insertBefore(price, first);
            press('Home');
            expect(document.activeElement).toBe(price);
            press('End');
            expect(document.activeElement).toBe(first);
            press('End', {ctrlKey: true});
            expect(document.activeElement).toBe(last);
            press('Home', {metaKey: true});
            expect(document.activeElement).toBe(price);
        });

        it('wraps Tab between rows and stops at the page boundaries', function () {
            expect(navigation.neighbor(price, 'Tab', false)).toEqual({id: '2', field: 'name'});
            expect(navigation.neighbor(last, 'Enter', true)).toEqual({id: '12', field: 'price'});
            expect(navigation.neighbor(last, 'Tab', false)).toBeNull();
            expect(navigation.neighbor(first, 'Tab', true)).toBeNull();
        });

        it('leaves composition, native Tab, modified keys and select typeahead alone', function () {
            expect(press('Enter', {originalEvent: {isComposing: true}})).toBeTrue();
            expect(press('Tab')).toBeTrue();
            expect(press('ArrowRight', {altKey: true})).toBeTrue();
            expect(press('k', {ctrlKey: true})).toBeTrue();
            expect(press('c', {metaKey: true})).toBeTrue();
            expect(press('D', {}, 'select')).toBeTrue();
            press('Enter', {repeat: true});
            expect(edit).not.toHaveBeenCalled();
            expect(document.activeElement).toBe(first);
        });

        it('distinguishes normal edit, continuous edit and replacement drafts', function () {
            press('F2');
            press('Enter', {shiftKey: true});
            press('M', {shiftKey: true});
            press('0', {}, 'price');
            expect(edit.calls.allArgs()).toEqual([
                [{continuous: false}], [{continuous: true}], [{replace: 'M'}], [{replace: '0'}]
            ]);
        });
    });
});
