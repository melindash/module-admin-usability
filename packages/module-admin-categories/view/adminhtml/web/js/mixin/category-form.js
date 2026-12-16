/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['jquery', 'Magento_Ui/js/modal/alert'], function ($, alert) {
    'use strict';

    return function (initialize) {
        return function (config, element) {
            var editor = document.getElementById('category-editor');

            if (!editor) {
                return initialize(config, element);
            }

            // A move request can finish after another category has been selected.
            $('body').on('categoryMove.tree', function () {
                var field = editor.querySelector('input[name="id"]');

                if (!field) {
                    return;
                }
                $.ajax({
                    url: editor.dataset.refreshUrl || config.refreshUrl,
                    method: 'GET',
                    showLoader: true
                }).done(function (data) {
                    if (!field.isConnected) {
                        return;
                    }
                    if (data.error) {
                        alert({content: data.message});

                        return;
                    }
                    $(field).val(data.id).trigger('change');
                    $(editor).find('input[name="path"]').val(data.path).trigger('change');
                    $(editor).find('input[name="parent"]').val(data.parentId).trigger('change');
                    $(editor).find('input[name="level"]').val(data.level).trigger('change');
                });
            });
        };
    };
});
