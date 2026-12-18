/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'ko', 'mage/adminhtml/events', 'MageOS_AdminDrafts/js/form/cms-content',
    'MageOS_AdminDrafts/js/form/draft-review'
], function (ko, events, create, review) {
    'use strict';

    describe('CMS content recovery', function () {
        var field, component, entries, adapter, row, trigger;

        beforeEach(function () {
            component = {
                inputName: 'content', dataScope: 'data.content', wysiwygId: 'cms_block_form_content',
                initialValue: '<p>Before</p>', value: ko.observable('<p>Before</p>')
            };
            field = {component: component, label: 'Content', parents: []};
            entries = ko.observableArray([field]);
            row = {key: 'data.content', before: component.initialValue, after: '<p>Updated</p>'};
        });

        afterEach(function () {
            if (trigger) {
                ko.removeNode(trigger);
                trigger = null;
            }
            if (adapter) {
                adapter.dispose();
                adapter = null;
            }
        });

        it('limits recovery to editable CMS content and preserves newlines and directives', function () {
            expect(create('product', entries)).toBeNull();
            expect(create('customer', entries)).toBeNull();
            adapter = create('cms_page', entries);
            adapter.input({id: 'nested', tagName: 'TEXTAREA', value: 'Ignore'});
            expect(adapter.change()).toBeNull();
            adapter.input({id: component.wysiwygId, tagName: 'TEXTAREA', value: '{{widget type="Test"}}\r\n<p>x</p>'});
            expect(adapter.change().after).toBe('{{widget type="Test"}}\n<p>x</p>');
            entries([{component: component, disabled: true}]);
            expect(adapter.change()).toBeNull();
            expect(adapter.inspect(row).field).toBeUndefined();
        });

        it('captures focused rich text without requiring blur and detaches its handlers', function () {
            var onInput, editor = {
                id: component.wysiwygId,
                on: function (names, handler) {
                    onInput = handler;
                },
                off: jasmine.createSpy('off'),
                getContent: jasmine.createSpy().and.returnValues(row.before, row.after)
            };

            adapter = create('cms_block', entries);
            events.fireEvent('wysiwygEditorInitialized', editor);
            onInput();
            expect(adapter.change()).toEqual(row);
            expect(component.value()).toBe(row.before);
            adapter.dispose();
            adapter = null;
            expect(editor.off).toHaveBeenCalledWith(jasmine.any(String), onInput);
        });

        function pageBuilder(build, editor) {
            var modules = {
                'Magento_PageBuilder/js/stage-builder': build,
                'Magento_PageBuilder/js/utils/editor': editor
            };

            Object.keys(modules).forEach(function (name) {
                require.undef(name);
                define(name, function () {
                    return modules[name];
                });
            });
            component.initPageBuilder = function () {};
            component.pageBuilder = {
                config: {}, destroy: jasmine.createSpy('destroy'),
                stage: {loading: ko.observable(false), renderingLocks: [{state: ko.observable('resolved')}]}
            };
            adapter = create('cms_block', entries);
        }

        it('leaves the stage alone when the Page Builder import API changed', async function () {
            pageBuilder(function () {}, {});
            await expectAsync(adapter.restore(row)).toBeRejected();
            expect(component.pageBuilder.destroy).not.toHaveBeenCalled();
            require.undef('Magento_PageBuilder/js/stage-builder');
            require.undef('Magento_PageBuilder/js/utils/editor');
        });

        it('asks for a reload when the previous content cannot be rebuilt', async function () {
            pageBuilder(function () {
                return Promise.reject(new Error('import failed'));
            }, {
                escapeDoubleQuoteWithinWidgetDirective: function (markup) {
                    return markup;
                }
            });
            await expectAsync(adapter.restore(row)).toBeRejectedWith(jasmine.objectContaining({reload: true}));
            require.undef('Magento_PageBuilder/js/stage-builder');
            require.undef('Magento_PageBuilder/js/utils/editor');
        });

        it('skips Page Builder startup markup and guards pending renders', function () {
            var first = ko.observable('pending'), second = ko.observable('pending'),
                locks = [{state: first}];

            component.initPageBuilder = function () {};
            component.pageBuilder = {config: {}, stage: {loading: ko.observable(false), renderingLocks: locks}};
            adapter = create('cms_block', entries);
            component.value('<div data-content-type="html">Before</div>');
            first('resolved');
            expect(adapter.change()).toBeNull();
            locks.push({state: second});
            expect(adapter.rendering()).toBeTrue();
            expect(adapter.inspect(row).reason).toContain('rendering');
            component.value('<div data-content-type="text">After</div>');
            second('resolved');
            expect(adapter.change().before).toBe(row.before);
            expect(adapter.change().after).toBe(component.value());
        });

        it('leaves a later local edit or a changed saved value alone', function () {
            adapter = create('cms_page', entries);
            expect(adapter.inspect(row).reason).toBe('');
            component.value('<p>Newer</p>');
            expect(adapter.inspect(row).reason).toContain('Edited');
            component.value(row.before);
            row.before = 'Older';
            expect(adapter.inspect(row).reason).toContain('Saved content changed');
        });

        it('populates a lazily initialized Page Builder without publishing the draft', async function () {
            var built = [], init = function () {
                built.push(this.initialValue);
            };

            component.initPageBuilder = init;
            component.pageBuilder = false;
            adapter = create('cms_block', entries);
            await adapter.restore(row);
            await adapter.restore(row);
            expect(component.initialValue).toBe(row.before);
            expect(component.value()).toBe(row.after);
            expect(adapter.change()).toEqual(row);
            component.initPageBuilder();
            component.initPageBuilder();
            expect(built).toEqual([row.after, row.before]);
            expect(component.initPageBuilder).toBe(init);
            expect(component.initialValue).toBe(row.before);
        });

        it('opens a lazily initialized Page Builder with the current value after a reset', async function () {
            var built = [];

            component.initPageBuilder = function () {
                built.push(this.initialValue);
            };
            component.pageBuilder = false;
            adapter = create('cms_block', entries);
            await adapter.restore(row);
            component.value(component.initialValue);
            component.initPageBuilder();
            expect(built).toEqual([row.before]);
        });

        it('keeps HTML inert during review and requires an explicit restore', async function () {
            var panel, resolve = jasmine.createSpy('restore');

            trigger = document.createElement('button');
            document.body.append(trigger);
            adapter = create('cms_page', entries);
            row.after = '<img src="missing"><p>Draft</p><script>test()</script>';
            panel = review(trigger, entries, false, async function () {
                return {time: 1, fields: [row]};
            }, resolve, adapter);
            panel.open();
            await Promise.resolve();
            expect(panel.list.querySelector('img,script')).toBeNull();
            expect(panel.list.querySelector('pre:last-child').textContent).toBe(row.after);
            expect(resolve).not.toHaveBeenCalled();
            panel.dialog.querySelector('.restore-draft').click();
            expect(resolve).toHaveBeenCalledWith([row]);
            panel.close();
        });
    });
});
