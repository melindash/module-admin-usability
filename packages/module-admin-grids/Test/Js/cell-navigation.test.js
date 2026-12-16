/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'MageOS_AdminGrids/js/grid/cell-navigation'
], function (navigation) {
    'use strict';

    describe('Grid keyboard navigation', function () {
        var grid, first, last, price;

        function cell(id, field) {
            var button = document.createElement('button');

            button.className = 'grid-cell-edit';
            button.dataset.recordId = id;
            button.dataset.field = field;
            grid.appendChild(button);

            return button;
        }

        function press(key, modifiers) {
            return navigation.keydown(Object.assign({
                currentTarget: document.activeElement,
                key: key,
                shiftKey: false
            }, modifiers));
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

        it('leaves composition, editing keys, native Tab and modified keys alone', function () {
            expect(press('ArrowDown', {originalEvent: {isComposing: true}})).toBeTrue();
            expect(press('Tab')).toBeTrue();
            expect(press('ArrowRight', {altKey: true})).toBeTrue();
            expect(press('k', {ctrlKey: true})).toBeTrue();
            expect(press('F2')).toBeTrue();
            expect(press('Enter')).toBeTrue();
            expect(press('M')).toBeTrue();
            expect(document.activeElement).toBe(first);
        });

        it('moves between native actions and leaves open menus and modified keys alone', function () {
            var rows, link, select, event;

            grid.innerHTML = '<div class="grid-record-actions"><a class="action-menu-item" href="#">Edit</a></div>' +
                '<div class="grid-record-actions"><button disabled class="action-select"></button></div>' +
                '<div class="grid-record-actions"><button class="action-select">Select</button></div>';
            rows = grid.children;
            link = rows[0].firstChild;
            select = rows[2].firstChild;
            link.focus();
            event = {target: link, currentTarget: rows[0], key: 'ArrowDown'};
            expect(navigation.moveRow(Object.assign({altKey: true}, event))).toBeTrue();
            expect(navigation.moveRow(event)).toBeFalse();
            expect(document.activeElement).toBe(select);
            rows[2].insertAdjacentHTML('beforeend', '<ul class="action-menu _active"></ul>');
            event = {target: select, currentTarget: rows[2], key: 'Home'};
            expect(navigation.moveRow(event)).toBeTrue();
            expect(document.activeElement).toBe(select);
            rows[2].lastChild.remove();
            expect(navigation.moveRow(event)).toBeFalse();
            expect(document.activeElement).toBe(link);
        });
    });
});
