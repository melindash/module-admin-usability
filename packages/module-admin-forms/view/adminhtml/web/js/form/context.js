/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['mage/translate'], function ($t) {
    'use strict';

    // Stable keys keep preferences independent of the record, store and translated labels.
    var editors = {
        'category_form.category_form': {
            key: 'category', details: $t('Category details'), layout: $t('Category form layout')
        },
        'cms_page_form.cms_page_form': {
            key: 'cms_page', details: $t('Page details'), layout: $t('Page layout preferences')
        },
        'cms_block_form.cms_block_form': {
            key: 'cms_block', details: $t('Block details'), layout: $t('Block form layout')
        },
        'customer_form.areas': {
            key: 'customer', details: $t('Customer details'), layout: $t('Customer form layout')
        }
    };

    return function (form) {
        return editors[form.name] || {
            key: 'product', details: $t('Product details'), layout: $t('Product form layout')
        };
    };
});
