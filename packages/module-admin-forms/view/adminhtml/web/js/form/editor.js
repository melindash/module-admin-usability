/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'mage/translate', './find-field', './changes', './layout', './validation',
    'MageOS_AdminExperienceCore/js/editor-lifecycle'
], function ($t, finder, changes, layout, validation, lifecycle) {
    'use strict';

    return lifecycle.hook(function (config, trigger, editor) {
        var actions = trigger.closest('.page-actions-buttons'), group;

        if (!window.HTMLDialogElement) {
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
            editor.onDispose(function () {
                group.remove();
            });
        }
        finder(config, trigger);
        changes(config, trigger);
        layout(config, trigger);
        validation(config, trigger);
    });
});
