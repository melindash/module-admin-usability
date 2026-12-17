/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['underscore'], function (_) {
    'use strict';

    // Decode only for Quick Look text bindings. Other templates may render the original label as HTML.
    return function (value) {
        return typeof value === 'string' ? _.unescape(value.replace(/&#039;/g, '&#x27;')) : value;
    };
});
