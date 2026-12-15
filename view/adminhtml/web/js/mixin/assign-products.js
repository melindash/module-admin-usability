/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['mage/utils/wrapper'], function (wrapper) {
    'use strict';

    return function (initialize) {
        return wrapper.wrap(initialize, function (original, config) {
            var result = original(config),
                products = document.getElementById('in_category_products');

            if (products && products.closest('#category-editor')) {
                products.dataset.initial = products.value;
            }

            return result;
        });
    };
});
