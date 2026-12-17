/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'jquery',
    'MageOS_AdminQuickLook/js/grid/quick-look',
    'MageOS_AdminQuickLook/js/grid/columns/quick-look',
    'Magento_Ui/js/grid/columns/column'
], function ($, openPanel, QuickLook, Column) {
    'use strict';

    describe('Product cell edit shortcuts', function () {
        it('enhances native cells and leaves extension templates and components alone', function () {
            var standard = new Column({
                    index: 'name',
                    name: 'test.name',
                    component: 'Magento_Ui/js/grid/columns/column',
                    bodyTmpl: 'Magento_Catalog/grid/cells/preserved'
                }),
                custom = new Column({
                    index: 'name',
                    name: 'test.custom',
                    component: standard.component,
                    bodyTmpl: 'Vendor_Module/grid/cells/hint'
                }),
                row = {name: '&lt;strong&gt;Sale&lt;/strong&gt;'};

            QuickLook.prototype.enableCell(standard);
            QuickLook.prototype.enableCell(custom);
            expect(standard.getBody()).toBe('MageOS_AdminQuickLook/grid/cells/quick-edit');
            expect(standard.fieldClass['grid-editable-cell']).toBeTrue();
            expect(custom.getBody()).toBe('Vendor_Module/grid/cells/hint');
            expect(custom.fieldClass['grid-editable-cell']).toBeUndefined();
            expect(custom.getLabelUnsanitizedHtml(row)).toBe(row.name);
            expect(QuickLook.prototype.cellLabel(custom, row)).toBe('<strong>Sale</strong>');
            custom.component = 'Vendor_Module/js/name';
            custom.bodyTmpl = 'Magento_Catalog/grid/cells/preserved';
            QuickLook.prototype.enableCell(custom);
            expect(custom.getBody()).toBe('Magento_Catalog/grid/cells/preserved');
        });

        it('distinguishes normal, continuous and replacement edits and respects composition', function () {
            var column = {index: 'name'},
                row = {},
                actions = {quickEditFields: {name: 'text'}, editCell: jasmine.createSpy()};

            function press(key, modifiers) {
                var event = Object.assign({key: key}, modifiers);

                return QuickLook.prototype.moveCell.call(actions, column, row, null, event);
            }

            expect(press('Enter', {originalEvent: {isComposing: true}})).toBeTrue();
            expect(press('k', {ctrlKey: true})).toBeTrue();
            press('Enter', {repeat: true});
            press('F2');
            press('Enter', {shiftKey: true});
            press('M', {shiftKey: true});
            actions.quickEditFields.name = 'price';
            press('0');
            actions.quickEditFields.name = 'select';
            expect(press('c')).toBeTrue();
            expect(actions.editCell.calls.allArgs().map(function (args) {
                return args[4];
            })).toEqual([{continuous: false}, {continuous: true}, {replace: 'M'}, {replace: '0'}]);
        });
    });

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

        function enableCategories() {
            actions.categoryUrl = '/categories/';
            actions.categorySearchUrl = '/find/';
            listing.rows[0].admin_quick_look = {categories: true};
        }

        it('omits the picker when the admin lacks category access', function () {
            enableCategories();
            listing.rows[0].admin_quick_look.categories = false;
            open();
            expect(dialog.querySelector('.category-picker')).toBeNull();
            expect($.ajax).not.toHaveBeenCalled();
        });

        it('loads assignments on demand and preserves a category-only draft after a conflict', function () {
            var save = $.Deferred(), checkbox, data;

            enableCategories();
            spyOn(window, 'confirm').and.returnValue(false);
            $.ajax.and.returnValues(request, save);
            open();
            expect($.ajax).not.toHaveBeenCalled();
            dialog.querySelector('.category-picker-toggle').click();
            expect($.ajax.calls.first().args[0].data).toEqual({id: 4, store: 0, isAjax: true});
            request.resolve({revision: 'original', items: [{id: 7, name: 'Sale', path: 'Outlet'}]});
            checkbox = dialog.querySelector('.category-picker input[type=checkbox]');
            expect(checkbox.checked).toBeTrue();
            expect(dialog.querySelector('.action-primary').disabled).toBeTrue();
            checkbox.click();
            dialog.querySelector('.quick-look-nav button:last-child').click();
            expect(window.confirm).toHaveBeenCalled();
            dialog.querySelector('.action-primary').click();
            data = $.ajax.calls.mostRecent().args[0].data;
            expect(data.original).toEqual({category_ids: 'original'});
            expect(data.items).toEqual({4: {category_ids: {add: [], remove: [7]}}});
            save.resolve({error: true, messages: ['Changed']});
            expect(checkbox.checked).toBeFalse();
            expect(dialog.querySelector('footer [role=alert]').textContent).toBe('Changed');
            checkbox.click();
            expect(dialog.querySelector('.action-primary').disabled).toBeTrue();
            expect(source.reload).not.toHaveBeenCalled();
        });

        it('handles Escape in an empty category search without a native cancel event', function () {
            var input, escape = new KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true});

            enableCategories();
            open();
            dialog.querySelector('.category-picker-toggle').click();
            request.resolve({revision: 'initial', items: []});
            input = dialog.querySelector('.category-picker-search');
            input.focus();
            input.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true, isComposing: true}));
            expect(dialog.open).toBeTrue();
            input.dispatchEvent(escape);
            expect(escape.defaultPrevented).toBeTrue();
            expect(dialog.open).toBeFalse();
        });

        it('keeps search additions when Escape returns to assigned categories', function () {
            var search, checkbox, lookup = $.Deferred();

            enableCategories();
            $.ajax.and.returnValues(request, lookup);
            jasmine.clock().install();
            try {
                open();
                dialog.querySelector('.category-picker-toggle').click();
                request.resolve({revision: 'initial', items: []});
                search = dialog.querySelector('.category-picker-search');
                search.value = 'boo';
                search.dispatchEvent(new Event('input', {bubbles: true}));
                jasmine.clock().tick(250);
                expect($.ajax.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({
                    type: 'POST',
                    url: '/find/',
                    data: {q: 'boo', store: 0, form_key: window.FORM_KEY, isAjax: true}
                }));
                lookup.resolve({items: [{id: 8, name: 'Boots', path: 'Shoes'}]});
                checkbox = dialog.querySelector('.category-picker input[type=checkbox]');
                checkbox.click();
                checkbox.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true}));
                expect(document.activeElement).toBe(search);
                expect(search.value).toBe('');
                expect(dialog.querySelector('.category-picker input[type=checkbox]').checked).toBeTrue();
                expect(dialog.querySelector('.action-primary').disabled).toBeFalse();
            } finally {
                jasmine.clock().uninstall();
            }
        });

        it('keeps unsaved edits when closing from category search is canceled', function () {
            var input;

            enableCategories();
            open();
            changeInput('Updated boots');
            dialog.querySelector('.category-picker-toggle').click();
            request.resolve({revision: 'initial', items: []});
            input = dialog.querySelector('.category-picker-search');
            spyOn(window, 'confirm').and.returnValue(false);
            input.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true}));
            expect(window.confirm).toHaveBeenCalled();
            expect(dialog.open).toBeTrue();
        });

        it('aborts an outstanding category request on switching products', function () {
            enableCategories();
            request.abort = jasmine.createSpy();
            open();
            dialog.querySelector('.category-picker-toggle').click();
            dialog.querySelector('.quick-look-nav button:last-child').click();
            expect(request.abort).toHaveBeenCalled();
            request.resolve({revision: 'late', items: [{id: 9, name: 'Old record', path: ''}]});
            expect(dialog.querySelector('.category-picker')).toBeNull();
            expect(dialog.querySelector('.action-primary').disabled).toBeTrue();
        });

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
            var name = new Column({index: 'name', name: 'test.name', label: 'Name'});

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
            row.admin_quick_look = {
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
            row.admin_quick_look = {status: {id: 'default', scope: 'Default for websites without overrides'}};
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

        it('keeps the proposed CMS title on the same row when Save and Next detects a conflict', function () {
            var editor = {clientConfig: {saveUrl: '/cms/inlineEdit/'}};

            actions.quickSaveUrl = null;
            actions.titleField = 'title';
            actions.quickEditFields = {title: 'text', is_active: 'select'};
            listing.rows = [{id: 4, title: 'Sale & offers', is_active: 1}, {id: 6, title: 'Other', is_active: 0}];
            listing.visibleColumns = [{
                index: 'title',
                label: 'Title',
                getLabel: function (row) {
                    return row.title;
                }
            }, {
                index: 'is_active',
                label: 'Enabled',
                flatOptions: function () {
                    return [{value: 0, label: 'No'}, {value: 1, label: 'Yes'}];
                }
            }];
            openPanel(actions, listing, editor, listing.rows[0], button);
            dialog = document.querySelector('dialog.grid-quick-look[open]');
            changeInput('Summer offers');
            dialog.querySelector('.quick-look-save .action-secondary').click();
            expect($.ajax.calls.first().args[0].data).toEqual({
                items: {4: {title: 'Summer offers'}},
                mageos_quick_look: {title: 'Sale & offers'},
                isAjax: true
            });
            request.resolve({error: true, messages: ['Record changed']});
            expect(dialog.querySelector('[role=alert]').textContent).toBe('Record changed');
            expect(dialog.querySelector('input').value).toBe('Summer offers');
            expect(dialog.querySelector('h2').textContent).toBe('Sale & offers');
            expect(source.reload).not.toHaveBeenCalled();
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
