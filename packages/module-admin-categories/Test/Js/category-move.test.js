/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'jquery',
    'ko',
    'MageOS_AdminCategories/js/mixin/category-form'
], function ($, ko, categoryForm) {
    'use strict';

    describe('Moving a category in the admin tree', function () {
        var tree, editor, requests, original;

        beforeEach(function () {
            tree = $('<div id="tree-div"></div>').appendTo('body');
            editor = $('<div id="category-editor"><input name="id"><input name="path" value="1/2/3/9">' +
                '<input name="parent"><input name="level"></div>').appendTo('body');
            original = jasmine.createSpy('original');
            requests = [];
            spyOn($, 'ajax').and.callFake(function () {
                var request = $.Deferred();

                requests.push(request);

                return request;
            });
        });

        afterEach(function () {
            tree.remove();
            ko.removeNode(editor[0]);
            $('body').off('categoryMove.tree.mageosCategory');
        });

        it('refreshes the switched editor from the non-bubbling jsTree move notification', function () {
            categoryForm(original)({refreshUrl: '/refresh/2'});
            editor.attr('data-refresh-url', '/refresh/9');
            tree.triggerHandler('TreeConfig.categoryMove.jstree');
            expect($.ajax).toHaveBeenCalledWith(jasmine.objectContaining({url: '/refresh/9'}));
            requests[0].resolve({id: 9, parentId: 8, path: '1/2/8/9', level: 3});
            expect(editor.find('[name=path]').val()).toBe('1/2/8/9');
            expect(editor.find('[name=parent]').val()).toBe('8');
            expect(editor.find('[name=level]').val()).toBe('3');
        });

        it('treats the saved move as clean without clearing unrelated edits', function () {
            var parent = {value: ko.observable(0), initialValue: 0},
                name = {value: ko.observable('Edited'), initialValue: 'Sale'};

            ko.applyBindingsToNode(editor.find('[name=parent]')[0], {value: parent.value}, parent);
            ko.applyBindingsToNode($('<input name="name">').appendTo(editor)[0], {value: name.value}, name);
            categoryForm(original)({refreshUrl: '/refresh/9'});
            tree.triggerHandler('TreeConfig.categoryMove.jstree');
            requests[0].resolve({id: 9, parentId: 8, path: '1/2/8/9', level: 3});
            expect(parent.value()).toBe('8');
            expect(parent.initialValue).toBe(parent.value());
            expect(name.value()).toBe('Edited');
            expect(name.initialValue).toBe('Sale');
        });

        it('keeps one listener per move notification across category switches', function () {
            categoryForm(original)({refreshUrl: '/refresh/9'});
            categoryForm(original)({refreshUrl: '/refresh/10'});
            tree.triggerHandler('TreeConfig.categoryMove.jstree');
            $('body').triggerHandler('categoryMove.tree');
            expect(requests.length).toBe(2);
            expect(original).not.toHaveBeenCalled();
        });

        it('ignores late replies after another move or a switch', function () {
            categoryForm(original)({refreshUrl: '/refresh/9'});
            tree.triggerHandler('TreeConfig.categoryMove.jstree');
            $('body').triggerHandler('categoryMove.tree');
            requests[1].resolve({id: 9, parentId: 8, path: '1/2/8/9', level: 3});
            requests[0].resolve({id: 9, parentId: 3, path: '1/2/3/9', level: 3});
            expect(editor.find('[name=path]').val()).toBe('1/2/8/9');
            tree.triggerHandler('TreeConfig.categoryMove.jstree');
            editor.html('<input name="id"><input name="path" value="1/2/8/10">');
            requests[2].resolve({id: 9, parentId: 3, path: '1/2/3/9', level: 3});
            expect(editor.find('[name=path]').val()).toBe('1/2/8/10');
        });
    });
});
