/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['jquery', 'mage/translate'], function ($, $t) {
    'use strict';

    return function (config, element) {
        var status = element.querySelector('[role="status"]'),
            retry = element.querySelector('button');

        function failed() {
            status.textContent = $t('Could not load products. Your assignments have not changed.');
            retry.hidden = false;
        }

        function load() {
            retry.hidden = true;
            status.textContent = $t('Loading products…');
            $.getJSON(element.dataset.url).done(function (data) {
                if (!element.isConnected) {
                    return;
                }
                if (!data || typeof data.html !== 'string' || !data.html) {
                    failed();

                    return;
                }

                // Insert the grid and its assignment field together, only after a successful response.
                $(element).html(data.html);
            }).fail(failed);
        }

        retry.addEventListener('click', load);
        load();
    };
});
