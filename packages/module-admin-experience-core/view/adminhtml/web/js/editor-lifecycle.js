/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['ko'], function (ko) {
    'use strict';

    var editors = new WeakMap();

    // The toolbar can outlive the form. Bind all contributors to the same DOM lifetime.
    function open(config, trigger) {
        var mounted = new Set(),
            cleanup = [],
            editor = {
                form: config.form,
                type: config.type,
                recordId: config.recordId,
                storeId: config.storeId,
                active: function () {
                    return trigger.isConnected && editors.get(trigger) === entry;
                },
                onDispose: function (callback) {
                    cleanup.push(callback);
                }
            },
            entry = {editor: editor, mounted: mounted, discard: false};

        editors.set(trigger, entry);
        trigger.setAttribute('data-mageos-editor', '');
        ko.utils.domNodeDisposal.addDisposeCallback(trigger, function () {
            editors.delete(trigger);
            trigger.removeAttribute('data-mageos-editor');
            cleanup.reverse().forEach(function (callback) {
                try {
                    callback(entry.discard);
                } catch (error) {
                    // A broken extension must not prevent other listeners or Knockout from cleaning up.
                    console.error('Admin editor cleanup failed.');
                }
            });
        });

        return entry;
    }

    /** Wrap a mage-init contributor so duplicate initialization never doubles its subscriptions. */
    function hook(initialize) {
        return function (config, trigger) {
            var entry;

            if (!trigger.isConnected) {
                return;
            }
            entry = editors.get(trigger) || open(config, trigger);
            if (!entry.mounted.has(initialize)) {
                entry.mounted.add(initialize);
                initialize(config, trigger, entry.editor);
            }
        };
    }

    /** Only signal discard after navigation has validated the replacement. */
    function disposeWithin(container, discard) {
        container.querySelectorAll('[data-mageos-editor]').forEach(function (trigger) {
            var entry = editors.get(trigger);

            if (entry) {
                entry.discard = discard === true;
                ko.cleanNode(trigger);
            }
        });
    }

    return {hook: hook, disposeWithin: disposeWithin};
});
