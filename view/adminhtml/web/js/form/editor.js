/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'mage/translate', './find-field', './changes', './layout', './validation', './draft'
], function ($t, finder, changes, layout, validation, draft) {
    'use strict';

    return function (config, trigger) {
        var actions = trigger.closest('.page-actions-buttons'), group;

        if (!trigger.isConnected || !window.HTMLDialogElement) {
            trigger.hidden = true;

            return;
        }
        // The existing customer toolbar can contain more than ten actions. Keep
        // Save Customer reachable as change and error counts appear.
        if (actions && config.form === 'customer_form.areas') {
            group = document.createElement('div');
            group.className = 'mageos-customer-tools';
            group.setAttribute('role', 'group');
            group.setAttribute('aria-label', $t('Customer form tools'));
            actions.after(group);
            group.append(trigger);
        }
        finder(config, trigger);
        changes(config, trigger);
        layout(config, trigger);
        validation(config, trigger);
        draft(config, trigger);
    };
});
