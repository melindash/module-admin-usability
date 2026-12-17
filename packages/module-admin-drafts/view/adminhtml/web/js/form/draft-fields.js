/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['mage/translate', 'MageOS_AdminForms/js/form/scalar-fields'], function ($t, scalar) {
    'use strict';

    function eligible(field, customer) {
        var key = field.component.dataScope;

        return scalar.supported(field) && /^data\.[a-zA-Z0-9_.-]{1,180}$/.test(key) &&
            !/password|passwd|secret|token|form_key|api_key|private_key/i.test(key) &&
            (!customer || /^data\.customer\.(firstname|middlename|lastname|prefix|suffix|email)$/.test(key));
    }

    function same(left, right) {
        return scalar.text(left) === scalar.text(right);
    }

    function simple(value) {
        return value == null || ['string', 'number', 'boolean'].includes(typeof value);
    }

    /** Read focused text before Knockout's change event, without forcing a blur or validation. */
    function snapshot(entries, customer, typing) {
        var fields = [], seen = new Set(), dirty = false,
            focused = typing && entries.find(function (field) {
                return field.component.uid === typing.input && scalar.supported(field);
            });

        entries.forEach(function (field) {
            var component = field.component,
                key = component.dataScope || component,
                before, after;

            if (seen.has(key) || !scalar.supported(field)) {
                return;
            }
            // A linked modal input can start empty. Use the main control's baseline even
            // while the admin is typing into the modal before its value has propagated.
            seen.add(key);
            before = component.initialValue;
            after = focused && (focused.component.dataScope || focused.component) === key ?
                typing.value : component.value();
            if (!simple(before) || !simple(after) || same(before, after)) {
                return;
            }
            dirty = true;
            if (eligible(field, customer)) {
                fields.push({key: key, before: before ?? null, after: after ?? null});
            }
        });

        return {dirty: dirty, fields: fields};
    }

    /** Re-evaluate eligibility and the loaded baseline immediately before every write. */
    function inspect(row, entries, customer) {
        var field = entries.find(function (item) {
                return item.component.dataScope === row.key && eligible(item, customer);
            }),
            component = field && field.component,
            value = component && component.value(),
            reason = '';

        if (!field || !simple(value)) {
            reason = $t('Field unavailable');
        } else if (same(value, row.after)) {
            reason = $t('Already on this form');
        } else if (!same(component.initialValue, row.before)) {
            reason = $t('Saved value changed since this draft');
        } else if (!same(value, row.before)) {
            reason = $t('Edited on this form');
        } else if (component.indexedOptions && scalar.text(row.after) &&
            !Object.prototype.hasOwnProperty.call(component.indexedOptions, row.after)) {
            reason = $t('Option unavailable');
        }

        return {field: field, value: value, reason: reason};
    }

    return {snapshot: snapshot, inspect: inspect};
});
