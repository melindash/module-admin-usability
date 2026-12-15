/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'jquery',
    'MageOS_AdminUsability/js/grid/quick-look',
    'MageOS_AdminUsability/js/grid/columns/escaped-text'
], function ($, openPanel, EscapedText) {
    'use strict';

    describe('Grid quick look', function () {
        var grid, button, source, actions, listing, dialog, request;

        function open() {
            openPanel(actions, listing, null, listing.rows[0], button);
            dialog = document.querySelector('dialog.grid-quick-look[open]');
        }

        function openCell(column, options) {
            button.className = 'grid-cell-edit';
            button.dataset.recordId = '4';
            button.dataset.field = column.index;
            button.setAttribute('aria-label', column.label);
            openPanel(actions, listing, null, listing.rows[0], button, column, options);
            dialog = document.querySelector('dialog.grid-cell-editor[open]');
        }

        function changeInput(name) {
            var input = dialog.querySelector('input');

            input.value = name;
            input.dispatchEvent(new Event('input', {bubbles: true}));
        }

        beforeEach(function () {
            grid = document.createElement('div');
            grid.dataset.role = 'grid';
            button = document.createElement('button');
            grid.appendChild(button);
            document.body.appendChild(grid);
            source = {
                storage: function () {
                    return {clearRequests: jasmine.createSpy()};
                },
                reload: jasmine.createSpy().and.returnValue($.Deferred().resolve())
            };
            actions = {
                source: function () {
                    return source;
                },
                indexField: 'id',
                titleField: 'name',
                recordType: 'Product',
                quickEditFields: {name: 'text'},
                quickSaveUrl: '/save/',
                recordAction: function (row) {
                    return {href: '/edit/' + row.id, index: 'edit'};
                }
            };
            listing = {
                parentName: 'test.listing',
                rows: [
                    {id: 4, name: 'Boots', store_id: 0, secret: 'Private data'},
                    {id: 6, name: 'Socks', store_id: 0}
                ],
                visibleColumns: [{
                    index: 'name',
                    label: 'Name',
                    getLabel: function (row) {
                        return row.name;
                    }
                }]
            };
            request = $.Deferred();
            spyOn($, 'ajax').and.returnValue(request);
        });

        afterEach(function (done) {
            dialog.addEventListener('close', function () {
                grid.remove();
                done();
            });
            dialog.close();
        });

        function step(key) {
            var event = new KeyboardEvent('keydown', {key: key, bubbles: true, cancelable: true});

            dialog.querySelector('.grid-cell-value').dispatchEvent(event);

            return event.defaultPrevented;
        }

        it('keeps Tab native until continuous editing is requested', function () {
            openCell(listing.visibleColumns[0], {replace: 'T'});
            expect(dialog.querySelector('.grid-cell-value').value).toBe('T');
            expect(listing.rows[0].name).toBe('Boots');
            expect(step('Tab')).toBeFalse();
            expect($.ajax).not.toHaveBeenCalled();
        });

        it('keeps the draft open on validation or save failure and ignores duplicate saves', function () {
            openCell(listing.visibleColumns[0], {continuous: true});
            changeInput(' ');
            expect(step('Tab')).toBeTrue();
            expect($.ajax).not.toHaveBeenCalled();
            changeInput('New boots');
            step('Enter');
            step('Tab');
            expect($.ajax).toHaveBeenCalledTimes(1);
            request.resolve({error: true, messages: ['Conflict']});
            expect(dialog.open).toBeTrue();
            expect(document.activeElement).toBe(dialog.querySelector('.grid-cell-value'));
            expect(document.activeElement.value).toBe('New boots');
            expect(source.reload).not.toHaveBeenCalled();
        });

        it('continues on the intended product after a save reorders the grid', function (done) {
            var next, other;

            actions.canEditCell = function () {
                return true;
            };
            actions.isInlineEditing = function () {
                return false;
            };
            listing.rows.push({id: 7, name: 'Hat', store_id: 0});
            openCell(listing.visibleColumns[0], {continuous: true});
            next = button.cloneNode();
            next.dataset.recordId = '6';
            other = button.cloneNode();
            other.dataset.recordId = '7';
            grid.append(next, other);
            changeInput('Winter boots');
            step('Enter');
            expect(dialog.open).toBeTrue();
            listing.rows.push(listing.rows.splice(1, 1)[0]);
            grid.appendChild(next);
            dialog.addEventListener('close', function () {
                dialog = document.querySelector('dialog.grid-cell-editor[open]');
                expect(dialog.querySelector('.grid-cell-value').value).toBe('Socks');
                expect(dialog.querySelector('input[type=checkbox]').checked).toBeTrue();
                expect($.ajax).toHaveBeenCalledTimes(1);
                done();
            });
            request.resolve({error: false});
        });

        it('saves only the selected field and its original value in the current store', function () {
            listing.rows[0].store_id = 3;
            openCell(listing.visibleColumns[0]);
            expect(document.activeElement).toBe(dialog.querySelector('input'));
            changeInput('Trail boots');
            dialog.querySelector('input').dispatchEvent(new KeyboardEvent('keydown', {
                key: 'Enter', bubbles: true
            }));
            expect($.ajax.calls.first().args[0].data).toEqual({
                items: {4: {name: 'Trail boots'}},
                original: {name: 'Boots'},
                store: 3,
                isAjax: true
            });
            expect(listing.rows[0].name).toBe('Boots');
            expect(dialog.open).toBeTrue();
            request.resolve({error: false});
            expect(source.reload).toHaveBeenCalledWith({refresh: true});
            expect(dialog.open).toBeFalse();
        });

        it('uses plain text for the draft and conflict check when the listing escapes product names', function () {
            var name = new EscapedText({index: 'name', name: 'test.name', label: 'Name'});

            listing.rows[0].name = 'Kids&#039; &quot;Trail&quot; &amp; Camp';
            openCell(name);
            expect(dialog.querySelector('input').value).toBe('Kids\' "Trail" & Camp');
            changeInput('Kids boots');
            dialog.querySelector('.action-primary').click();
            expect($.ajax.calls.first().args[0].data.original.name).toBe('Kids\' "Trail" & Camp');
        });

        it('uses the raw price, validates decimal commas and allows zero', function () {
            var row = listing.rows[0];

            row.price = '€49,12';
            row.admin_usability = {
                price: {value: '49.123456', decimal: ',', id: 'website:1:EUR', scope: 'EUR · Website: Europe'}
            };
            actions.quickEditFields.price = 'price';
            openCell({index: 'price', label: 'Price'});
            expect(dialog.querySelector('[inputmode=decimal]').value).toBe('49,123456');
            expect(dialog.textContent).toContain('EUR · Website: Europe');
            ['-9', '1.299', '2,3456789', '1,234,567', '€10'].forEach(function (invalid) {
                changeInput(invalid);
                dialog.querySelector('.action-primary').click();
                expect(dialog.querySelector('[role=alert]').textContent).not.toBe('');
            });
            expect($.ajax).not.toHaveBeenCalled();
            changeInput('0,00');
            dialog.querySelector('.action-primary').click();
            expect($.ajax.calls.first().args[0].data).toEqual({
                items: {4: {price: '0'}},
                original: {price: '49.123456'},
                scopes: {price: 'website:1:EUR'},
                store: 0,
                isAjax: true
            });
        });

        it('leaves composite prices in details and sends only a changed status with its scope', function () {
            var row = listing.rows[0],
                select;

            row.price = '$29.00';
            row.status = '1';
            row.admin_usability = {status: {id: 'default', scope: 'Default for websites without overrides'}};
            actions.quickEditFields.price = 'price';
            actions.quickEditFields.status = 'select';
            listing.visibleColumns.push({
                index: 'price',
                label: 'Price',
                getLabel: function (item) {
                    return item.price;
                }
            }, {
                index: 'status',
                label: 'Status',
                flatOptions: function () {
                    return [{value: 1, label: 'Enabled'}, {value: 2, label: 'Disabled'}];
                }
            });
            open();
            expect(dialog.querySelector('dl').textContent).toContain('$29.00');
            expect(dialog.querySelector('[inputmode=decimal]')).toBeNull();
            select = dialog.querySelector('select');
            select.value = '2';
            select.dispatchEvent(new Event('change', {bubbles: true}));
            dialog.querySelector('.action-primary').click();
            expect($.ajax.calls.first().args[0].data).toEqual({
                items: {4: {status: '2'}},
                original: {status: '1'},
                scopes: {status: 'default'},
                store: 0,
                isAjax: true
            });
        });

        it('keeps the visibility selection and the original grid value on a conflict', function () {
            var select;

            listing.rows[0].visibility = 4;
            actions.quickEditFields.visibility = 'select';
            openCell({
                index: 'visibility',
                label: 'Visibility',
                flatOptions: function () {
                    return [{value: 2, label: 'Catalog'}, {value: 4, label: 'Catalog, Search'}];
                }
            });
            select = dialog.querySelector('select');
            select.value = '2';
            select.dispatchEvent(new Event('change', {bubbles: true}));
            dialog.querySelector('.action-primary').click();
            expect($.ajax.calls.first().args[0].data.items).toEqual({4: {visibility: '2'}});
            request.resolve({error: true, messages: ['Conflict']});
            expect(dialog.querySelector('[role=alert]').textContent).toBe('Conflict');
            expect(select.value).toBe('2');
            expect(listing.rows[0].visibility).toBe(4);
            expect(source.reload).not.toHaveBeenCalled();
        });

        it('does not post a blank name or discard a draft on an accidental outside click', function () {
            spyOn(window, 'confirm').and.returnValue(false);
            openCell(listing.visibleColumns[0]);
            changeInput('   ');
            dialog.querySelector('.action-primary').click();
            expect(dialog.querySelector('[role=alert]').textContent).not.toBe('');
            changeInput('Draft');
            dialog.click();
            expect(window.confirm).toHaveBeenCalled();
            expect(dialog.open).toBeTrue();
            expect($.ajax).not.toHaveBeenCalled();
        });

        it('keeps hidden values and editable controls out of a read-only view', function () {
            actions.quickSaveUrl = null;
            open();
            expect(dialog.textContent).not.toContain('Private data');
            expect(dialog.querySelector('input')).toBeNull();
            expect(dialog.querySelector('a').getAttribute('href')).toBe('/edit/4');
        });

        it('protects the current draft before changing records without mutating grid data', function () {
            spyOn(window, 'confirm').and.returnValues(false, true);
            open();
            changeInput('Draft');
            dialog.querySelector('.quick-look-nav button:last-child').click();
            expect(dialog.querySelector('input').value).toBe('Draft');
            expect(listing.rows[0].name).toBe('Boots');
            dialog.querySelector('.quick-look-nav button:last-child').click();
            expect(dialog.querySelector('input').value).toBe('Socks');
            expect($.ajax).not.toHaveBeenCalled();
        });

        it('posts only the current record and reloads the grid after a confirmed save', function () {
            open();
            dialog.querySelector('.quick-look-nav button:last-child').click();
            changeInput('Crew socks');
            dialog.querySelector('.action-primary').click();
            expect($.ajax.calls.first().args[0].data).toEqual({
                items: {6: {name: 'Crew socks'}},
                original: {name: 'Socks'},
                store: 0,
                isAjax: true
            });
            expect(dialog.querySelector('.action-primary').disabled).toBeTrue();
            expect(source.reload).not.toHaveBeenCalled();
            listing.rows[1].name = 'Crew socks';
            request.resolve({error: false});
            expect(source.reload).toHaveBeenCalledWith({refresh: true});
            expect(dialog.querySelector('h2').textContent).toBe('Crew socks');
        });

        it('advances to the original next record even when a save reorders the page', function () {
            open();
            changeInput('Winter boots');
            dialog.querySelector('.quick-look-save .action-secondary').click();
            expect(dialog.querySelector('h2').textContent).toBe('Boots');
            listing.rows[0].name = 'Winter boots';
            listing.rows.reverse();
            request.resolve({error: false});
            expect(dialog.querySelector('h2').textContent).toBe('Socks');
            expect(document.activeElement).toBe(dialog.querySelector('input'));
        });

        it('stays on the saved record if the intended next record leaves the page', function () {
            open();
            changeInput('Winter boots');
            dialog.querySelector('.quick-look-save .action-secondary').click();
            listing.rows.pop();
            listing.rows[0].name = 'Winter boots';
            request.resolve({error: false});
            expect(dialog.querySelector('h2').textContent).toBe('Winter boots');
            expect(dialog.querySelector('.quick-look-save .action-secondary').style.display).toBe('none');
        });

        it('keeps the draft available when a save fails and renders errors as text', function () {
            open();
            changeInput('New name');
            dialog.querySelector('.quick-look-save .action-secondary').click();
            request.resolve({error: true, messages: ['<b>Conflict</b>']});
            expect(dialog.querySelector('[role=alert]').textContent).toBe('<b>Conflict</b>');
            expect(dialog.querySelector('[role=alert] b')).toBeNull();
            expect(dialog.querySelector('input').value).toBe('New name');
            expect(dialog.querySelector('.action-primary').disabled).toBeFalse();
            expect(source.reload).not.toHaveBeenCalled();
        });
    });
});
