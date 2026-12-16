/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['ko', 'MageOS_AdminExperienceCore/js/editor-lifecycle'], function (ko, lifecycle) {
    'use strict';

    describe('Shared editor lifecycle', function () {
        var root, trigger, context;

        beforeEach(function () {
            root = document.createElement('div');
            trigger = document.createElement('button');
            root.append(trigger);
            document.body.append(root);
            context = {form: 'category_form.category_form', type: 'category', recordId: 12, storeId: 2};
        });

        afterEach(function () {
            ko.removeNode(root);
        });

        it('mounts each contributor once on a shared editor and tears down in reverse order', function () {
            var calls = [], first,
                init = lifecycle.hook(function (config, button, editor) {
                    first = editor;
                    calls.push('first');
                    editor.onDispose(function (discard) {
                        calls.push(['first', discard, editor.active()]);
                    });
                }),
                other = lifecycle.hook(function (config, button, editor) {
                    expect(editor).toBe(first);
                    editor.onDispose(function (discard) {
                        calls.push(['other', discard]);
                    });
                });

            init(context, trigger);
            init(context, trigger);
            other(context, trigger);
            expect(first).toEqual(jasmine.objectContaining(context));
            expect(first.active()).toBeTrue();
            lifecycle.disposeWithin(root, true);
            lifecycle.disposeWithin(root, true);
            expect(calls).toEqual(['first', ['other', true], ['first', true, false]]);
        });

        it('distinguishes ordinary removal from discard and ignores a late initializer', function () {
            var dispose = jasmine.createSpy(), run = jasmine.createSpy(),
                init = lifecycle.hook(function (config, button, editor) {
                    editor.onDispose(dispose);
                });

            init(context, trigger);
            ko.removeNode(trigger);
            lifecycle.hook(run)(context, trigger);
            expect(dispose).toHaveBeenCalledOnceWith(false);
            expect(run).not.toHaveBeenCalled();
        });

        it('finishes cleanup even if a contributor fails', function () {
            var dispose = jasmine.createSpy();

            spyOn(console, 'error');
            lifecycle.hook(function (config, button, editor) {
                editor.onDispose(dispose);
                editor.onDispose(function () {
                    throw new Error('unavailable');
                });
            })(context, trigger);
            lifecycle.disposeWithin(root);
            expect(dispose).toHaveBeenCalledOnceWith(false);
            expect(console.error).toHaveBeenCalledTimes(1);
        });
    });
});
