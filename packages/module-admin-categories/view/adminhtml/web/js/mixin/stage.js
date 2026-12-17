/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['uiRegistry'], function (registry) {
    'use strict';

    return function (Field) {
        return Field.extend({
            // Page Builder owns document-wide stage listeners. Defer the preview until
            // its section opens, keeping the merchant's snapshot setting intact.
            initPageBuilder: function () {
                var section = registry.get(this.parentName);

                if (this.ns === 'category_form' && section && section.collapsible &&
                    typeof section.opened === 'function' && !section.opened() && !this.isComponentInitialized()) {
                    if (!this.categoryPreview) {
                        this.categoryPreview = section.opened.subscribe(function (opened) {
                            if (opened) {
                                this.categoryPreview.dispose();
                                this.categoryPreview = null;
                                this.initPageBuilder();
                            }
                        }, this);
                    }

                    return;
                }

                return this._super();
            },

            destroy: function () {
                if (this.categoryPreview) {
                    this.categoryPreview.dispose();
                }

                return this._super();
            }
        });
    };
});
