/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([], function () {
    'use strict';

    return function (Field) {
        return Field.extend({
            initLinks: function () {
                // All Store Views has no use-default checkbox. An unresolved registry
                // import would queue a callback holding the entire old editor.
                if (this.ns === 'category_form' && document.querySelector('.category-switcher[data-store="0"]')) {
                    delete this.imports.handleUseDefault;
                }

                return this._super();
            }
        });
    };
});
