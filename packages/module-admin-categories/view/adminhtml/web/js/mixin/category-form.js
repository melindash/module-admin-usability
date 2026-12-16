/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['jquery', 'ko', 'Magento_Ui/js/modal/alert'], function ($, ko, alert) {
    'use strict';

    function updateField(input, value) {
        var component;

        if (!input) {
            return;
        }
        component = ko.dataFor(input);
        $(input).val(value);
        // The tree already saved the move. Only its hidden fields get a new baseline.
        if (component && ko.isObservable(component.value)) {
            component.initialValue = input.value;
        }
        $(input).trigger('change');
    }

    return function (initialize) {
        return function (config, element) {
            var editor = document.getElementById('category-editor'),
                latest = 0;

            if (!editor) {
                return initialize(config, element);
            }

            function refreshPath() {
                var field = editor.querySelector('input[name="id"]'),
                    request = ++latest;

                if (!field) {
                    return;
                }
                $.ajax({
                    url: editor.dataset.refreshUrl || config.refreshUrl,
                    method: 'GET',
                    showLoader: true
                }).done(function (data) {
                    if (request !== latest || !field.isConnected) {
                        return;
                    }
                    if (data.error) {
                        alert({content: data.message});

                        return;
                    }
                    updateField(field, data.id);
                    updateField(editor.querySelector('input[name="path"]'), data.path);
                    updateField(editor.querySelector('input[name="parent"]'), data.parentId);
                    updateField(editor.querySelector('input[name="level"]'), data.level);
                });
            }

            // jsTree dispatches move success directly on the tree without bubbling.
            $('#tree-div').on('TreeConfig.categoryMove.jstree', refreshPath);
            $('body').on('categoryMove.tree.mageosCategory', refreshPath);
        };
    };
});
