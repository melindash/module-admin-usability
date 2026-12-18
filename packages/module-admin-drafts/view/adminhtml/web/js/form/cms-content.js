/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['ko', 'mage/translate', 'mage/adminhtml/events'], function (ko, $t, events) {
    'use strict';

    function text(value) {
        return String(value ?? '').replace(/\r\n?/g, '\n');
    }

    function builder(component) {
        return typeof component.initPageBuilder === 'function';
    }

    function ready(component) {
        var stage = component.pageBuilder && component.pageBuilder.stage,
            locks = stage && stage.renderingLocks;

        return locks && typeof stage.loading === 'function' && !stage.loading() && locks.length &&
            typeof locks[locks.length - 1].state === 'function' && locks[locks.length - 1].state() === 'resolved';
    }

    // A collapsed section may have a stage but no preview or completed master render yet.
    function waitForRender(component) {
        return new Promise(function (resolve, reject) {
            var start = Date.now();

            function check() {
                if (ready(component)) {
                    resolve();
                } else if (Date.now() - start > 10000) {
                    reject(new Error('Page Builder render timed out'));
                } else {
                    setTimeout(check, 50);
                }
            }

            check();
        });
    }

    // Generated style identifiers change on every import. Compare the content types in
    // document order to catch Page Builder silently falling back to a single HTML block.
    function structure(html) {
        return (html.match(/\sdata-content-type="[^"]+"/gi) || []).join();
    }

    /** Use Page Builder's template import path so its next render retains the restored tree. */
    // With previews disabled, Page Builder builds its first stage from initialValue, which reset() and
    // hasChanged() also read as the saved content. Swap it only for that one call.
    function buildFromValue(component) {
        var init = component.initPageBuilder,
            own = Object.prototype.hasOwnProperty.call(component, 'initPageBuilder');

        if (init.mageosDraft) {
            return;
        }
        component.initPageBuilder = function () {
            var saved = component.initialValue;

            if (own) {
                component.initPageBuilder = init;
            } else {
                delete component.initPageBuilder;
            }
            component.initialValue = component.value();
            try {
                return init.apply(component, arguments);
            } finally {
                component.initialValue = saved;
            }
        };
        component.initPageBuilder.mageosDraft = true;
    }

    async function importLayout(component, html) {
        var stage = component.pageBuilder.stage,
            previous = component.value(),
            modules = await new Promise(function (resolve, reject) {
                require(['Magento_PageBuilder/js/stage-builder', 'Magento_PageBuilder/js/utils/editor'],
                    function (build, editor) {
                        resolve({build: build, editor: editor});
                    }, reject);
            });

        async function build(markup) {
            component.pageBuilder.destroy();
            await modules.build(stage, modules.editor.escapeDoubleQuoteWithinWidgetDirective(markup));
            await waitForRender(component);
        }

        // These are Page Builder internals. Stop before destroying the stage if they changed shape.
        if (typeof component.pageBuilder.destroy !== 'function' || typeof modules.build !== 'function' ||
            typeof modules.editor.escapeDoubleQuoteWithinWidgetDirective !== 'function') {
            throw new Error('Page Builder import is unavailable');
        }
        if (!ready(component) || previous !== component.value()) {
            throw new Error('Page Builder is busy');
        }
        try {
            await build(html);
            if (structure(html) && structure(html) !== structure(component.value())) {
                throw new Error('Page Builder could not recreate this layout');
            }
        } catch (error) {
            try {
                await build(previous);
            } catch (rollback) {
                // The stage is gone and only a reload brings back the saved content.
                error.reload = true;
            }
            throw error;
        }
    }

    /** Track only the main Content field of a CMS page or block, never editors in nested dialogs. */
    return function (type, entries) {
        var target, subscription, values, editor, component, original, clean, restored,
            live = ko.observable(''),
            editorEvents = 'input change undo redo SetContent';

        if (!['cms_page', 'cms_block'].includes(type)) {
            return null;
        }

        target = ko.pureComputed(function () {
            return entries().find(function (field) {
                var item = field.component,
                    config = ko.unwrap(item.wysiwygConfigData) || {},
                    acl = item.pageBuilder ? item.pageBuilder.config.acl : config.acl;

                return item.dataScope === 'data.content' && item.inputName === 'content' && item.wysiwygId &&
                    ko.isWriteableObservable(item.value) && !field.disabled && !ko.unwrap(item.readonly) &&
                    !ko.unwrap(item.isUseDefault) && !(acl && acl.widget === false);
            });
        });

        function detach() {
            if (editor) {
                editor.off(editorEvents, input);
                editor = null;
            }
        }

        function input() {
            // Magento's adapter decodes media and widget directives during getContent().
            live(text(editor.getContent()));
        }

        function attach(instance) {
            if (component && instance && instance.id === component.wysiwygId && !builder(component)) {
                detach();
                editor = instance;
                if (live() === original) {
                    clean = text(instance.getContent());
                }
                editor.on(editorEvents, input);
            }
        }

        function observe(field) {
            if (field && field.component === component) {
                return;
            }
            detach();
            if (values) {
                values.dispose();
            }
            component = field && field.component;
            if (!component) {
                return;
            }
            original = text(component.initialValue);
            clean = original;
            restored = false;
            if (builder(component) && ready(component)) {
                clean = text(component.value());
            }
            live(text(component.value()));
            values = component.value.subscribe(function (value) {
                var stage = component.pageBuilder && component.pageBuilder.stage,
                    first = stage && stage.renderingLocks[0];

                // The initial conversion of legacy HTML to Page Builder markup is not an edit.
                if (first && first.state() === 'pending' && !restored) {
                    clean = text(value);
                }
                live(text(value));
            });
            attach(window.tinymce && window.tinymce.get(component.wysiwygId));
        }

        function change() {
            if (target() && live() !== original && live() !== clean) {
                return {key: 'data.content', before: original, after: live()};
            }

            return null;
        }

        function inspect(row) {
            var field = target(), reason = '';

            if (!field) {
                reason = $t('Content unavailable');
            } else if (live() === row.after) {
                reason = $t('Already on this form');
            } else if (original !== row.before) {
                reason = $t('Saved content changed since this draft');
            } else if (change()) {
                reason = $t('Edited on this form');
            } else if (builder(component) && component.pageBuilder && !ready(component)) {
                reason = $t('Page Builder is still rendering. Reopen the draft when ready.');
            }

            return {field: field, value: live(), reason: reason};
        }

        async function prepare() {
            var field = target();

            if (field && builder(component) && component.pageBuilder && !ready(component)) {
                field.parents.forEach(function (parent) {
                    parent.open();
                });
                await waitForRender(component);
            }
        }

        async function restore(row) {
            var instance = window.tinymce && window.tinymce.get(component.wysiwygId);

            restored = true;
            if (builder(component) && component.pageBuilder) {
                await importLayout(component, row.after);
            } else {
                if (builder(component)) {
                    buildFromValue(component);
                } else if (instance && instance.initialized) {
                    instance.undoManager.transact(function () {
                        instance.setContent(row.after);
                    });
                }
                component.value(row.after);
                live(row.after);
            }
        }

        subscription = target.subscribe(observe);
        observe(target());
        events.attachEventHandler('wysiwygEditorInitialized', attach);

        return {
            change: change,
            rendering: function () {
                var stage = component && component.pageBuilder && component.pageBuilder.stage,
                    first = stage && stage.renderingLocks[0];

                return first && first.state() === 'resolved' && !ready(component);
            },
            inspect: inspect,
            prepare: prepare,
            restore: restore,
            input: function (node) {
                if (component && node.id === component.wysiwygId && node.tagName === 'TEXTAREA') {
                    live(text(node.value));
                }
            },
            dispose: function () {
                events.removeEventHandler('wysiwygEditorInitialized', attach);
                subscription.dispose();
                target.dispose();
                observe(null);
            }
        };
    };
});
