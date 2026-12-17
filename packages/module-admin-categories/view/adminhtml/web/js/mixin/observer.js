/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['ko'], function (ko) {
    'use strict';

    return function (observer) {
        var get = observer.get;

        // $.async retains the root and callback until off() receives the same function.
        observer.get = function (selector, callback, root) {
            var listener;

            if (!root || !root.closest || !root.closest('#category-editor')) {
                return get.apply(this, arguments);
            }
            listener = function (node) {
                return callback.call(this, node);
            };
            ko.utils.domNodeDisposal.addDisposeCallback(root, function () {
                observer.off(selector, listener);
            });

            return get.call(this, selector, listener, root);
        };

        return observer;
    };
});
