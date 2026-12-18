/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'jquery',
    'ko',
    'uiClass',
    'uiRegistry',
    'mage/adminhtml/events',
    'MageOS_AdminCategories/js/mixin/field-events',
    'MageOS_AdminCategories/js/mixin/observer',
    'MageOS_AdminCategories/js/mixin/stage',
    'MageOS_AdminCategories/js/mixin/url-key'
], function ($, ko, Class, registry, events, fieldEvents, observe, stage, urlKey) {
    'use strict';

    describe('Category editor lifetime', function () {
        var editor;

        beforeEach(function () {
            editor = $('<div id="category-editor"></div>').appendTo('body');
        });

        afterEach(function () {
            ko.removeNode(editor[0]);
        });

        it('removes only the retiring fields’ global handlers', function () {
            var external = jasmine.createSpy(),
                callback = jasmine.createSpy(),
                Field = fieldEvents(Class.extend({
                    initialize: function () {
                        events.attachEventHandler('wysiwygEditorInitialized', callback.bind(this));
                        $(window).on('fileDeleted.mediabrowser', callback.bind(this));
                    },
                    destroy: function () {}
                })),
                old, active;

            events.attachEventHandler('wysiwygEditorInitialized', external);
            $(window).on('fileDeleted.mediabrowser', external);
            try {
                old = new Field({name: 'category_form.category_form.content.description'});
                active = new Field({name: 'category_form.category_form.content.description'});
                old.destroy();
                events.fireEvent('wysiwygEditorInitialized');
                $(window).triggerHandler('fileDeleted.mediabrowser');
                expect(external).toHaveBeenCalledTimes(2);
                expect(callback).toHaveBeenCalledTimes(2);
                expect(callback.calls.first().object).toBe(active);
                expect(callback.calls.mostRecent().object).toBe(active);
                active.destroy();
            } finally {
                events.removeEventHandler('wysiwygEditorInitialized', external);
                $(window).off('fileDeleted.mediabrowser', external);
            }
        });

        it('still initializes and destroys category fields when core event internals are missing', function () {
            var destroyed = jasmine.createSpy('destroy'),
                Field = fieldEvents(Class.extend({
                    initialize: function () {
                        return this;
                    },
                    destroy: destroyed
                })),
                saved = events.arrEvents,
                field;

            events.arrEvents = undefined;
            try {
                field = new Field({name: 'category_form.category_form.image'});
                field.categoryListeners = [{method: 'broken'}, {handler: null, method: null}];
                spyOn(events, 'removeEventHandler').and.throwError('changed internals');
                field.destroy();
                expect(destroyed).toHaveBeenCalledTimes(1);
            } finally {
                events.arrEvents = saved;
            }
        });

        it('leaves the category form alone when the Page Builder bus has a different API', function (done) {
            var bus = 'Magento_PageBuilder/js/events',
                destroyed = jasmine.createSpy('destroy');

            require.undef(bus);
            define(bus, function () {
                return {on: function () {}};
            });
            require([bus, 'MageOS_AdminCategories/js/mixin/form-events'], function (fake, formEvents) {
                var Form = formEvents(Class.extend({destroy: destroyed})),
                    form = new Form({name: 'category_form.category_form'});

                expect(form.categoryRegistration).toBeUndefined();
                expect(function () {
                    form.destroy();
                }).not.toThrow();
                expect(destroyed).toHaveBeenCalledTimes(1);
                require.undef(bus);
                done();
            });
        });

        it('unsubscribes a field observer without removing the same callback on another root', function () {
            var get = jasmine.createSpy(),
                observer = observe({get: get, off: jasmine.createSpy()}),
                field = $('<div>').appendTo(editor),
                callback = jasmine.createSpy(),
                handler;

            observer.get('button', callback, document.body);
            observer.get('button', callback, field[0]);
            handler = get.calls.mostRecent().args[1];
            handler(field[0]);
            expect(callback).toHaveBeenCalledWith(field[0]);
            ko.removeNode(field[0]);
            expect(handler).not.toBe(callback);
            expect(observer.off).toHaveBeenCalledOnceWith('button', handler);
        });

        it('initializes only the active preview when Content opens', function () {
            var opened = ko.observable(false),
                init = jasmine.createSpy(),
                Field = stage(Class.extend({
                    initPageBuilder: init,
                    isComponentInitialized: function () {
                        return false;
                    },
                    destroy: function () {}
                })),
                old = new Field({ns: 'category_form'}),
                active = new Field({ns: 'category_form'});

            spyOn(registry, 'get').and.returnValue({collapsible: true, opened: opened});
            old.initPageBuilder();
            old.destroy();
            active.initPageBuilder();
            active.initPageBuilder();
            expect(init).not.toHaveBeenCalled();
            opened(true);
            expect(init).toHaveBeenCalledTimes(1);
            expect(init.calls.first().object).toBe(active);
            expect(opened.getSubscriptionsCount()).toBe(0);
        });

        it('keeps the use-default import for store views only', function () {
            var Field = urlKey(Class.extend({initLinks: function () {}})),
                switcher = $('<div class="category-switcher" data-store="0">').appendTo(editor);

            function links() {
                var field = new Field({ns: 'category_form', imports: {handleUseDefault: 'link', urlKey: 'key'}});

                field.initLinks();

                return field.imports;
            }
            expect(links()).toEqual({urlKey: 'key'});
            switcher.attr('data-store', '2');
            expect(links().handleUseDefault).toBe('link');
        });
    });
});
