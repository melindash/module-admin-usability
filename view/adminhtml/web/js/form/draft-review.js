/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['mage/translate', './field-tools', './scalar-fields', './draft-fields'], function ($t, ui, scalar, fields) {
    'use strict';

    return function (trigger, entries, customer, load, resolve) {
        var panel = ui.panel(trigger, 'mageos-draft', $t('Review draft'), $t('Recover unsaved changes'), render),
            footer = ui.node('footer'),
            discard = ui.button($t('Discard draft'), $t('Discard draft'), discardDraft),
            apply = ui.button($t('Restore selected'), $t('Restore selected'), restore, 'restore-draft'),
            choices = [];

        function discardDraft() {
            if (window.confirm($t('Delete this recovery copy? Your current form will stay as it is.'))) {
                resolve([]);
            }
        }

        function restore() {
            var selected = choices.filter(function (item) {
                return item.input.checked;
            });

            if (selected.length < choices.length &&
                !window.confirm($t('Restore the selected fields and discard the remaining draft values?'))) {
                return;
            }
            resolve(selected.map(function (item) {
                return item.row;
            }));
        }

        function update() {
            apply.disabled = !choices.some(function (item) {
                return item.input.checked;
            });
        }

        function add(row) {
            var current = fields.inspect(row, entries(), customer),
                field = current.field,
                item = ui.node('li'),
                input = ui.node('input'),
                label = ui.node('label'),
                name = field ? field.label : row.key.split('.').pop(),
                detail = ui.node('span'),
                compare = ui.node('span', '', 'field-comparison');

            function values() {
                compare.append(ui.node('del', scalar.describe(field.component, current.value)),
                    ui.node('span', ' → '), ui.node('ins', scalar.describe(field.component, row.after)));
            }

            input.type = 'checkbox';
            input.disabled = !!current.reason;
            input.checked = !input.disabled;
            input.addEventListener('change', update);
            choices.push({input: input, row: row});
            detail.append(ui.node('strong', name), ui.node('small', current.reason || field.path), compare);
            label.append(input, detail);
            item.append(label);
            if (customer && field) {
                compare.hidden = true;
                item.append(ui.button($t('Compare'), $t('Compare %1').replace('%1', name), function (event) {
                    var button = event.currentTarget;

                    compare.hidden = !compare.hidden;
                    compare.replaceChildren();
                    if (!compare.hidden) {
                        values();
                    }
                    button.textContent = compare.hidden ? $t('Compare') : $t('Hide');
                    button.setAttribute('aria-label', button.textContent + ' ' + name);
                    button.setAttribute('aria-expanded', String(!compare.hidden));
                }, 'compare-field'));
                item.lastChild.setAttribute('aria-expanded', 'false');
            } else if (field) {
                values();
            }
            panel.list.append(item);
        }

        async function render() {
            choices = [];
            footer.hidden = true;
            panel.list.replaceChildren();
            panel.status.textContent = $t('Loading draft…');
            try {
                var data = await load();

                if (!panel.dialog.open) {
                    return;
                }
                if (!data.fields.length) {
                    panel.status.textContent = $t('This draft is no longer available.');

                    return;
                }
                panel.status.textContent = $t('Draft from %1. Compare current values with draft values. Restoring only changes this form.')
                    .replace('%1', new Date(data.time * 1000).toLocaleString());
                data.fields.forEach(add);
                footer.hidden = false;
                update();
                (panel.list.querySelector('input:enabled') || panel.dialog.querySelector('header button')).focus();
            } catch (error) {
                panel.status.textContent = $t('Could not load the draft. Check your connection and session, then retry.');
            }
        }

        panel.dialog.addEventListener('close', function () {
            panel.list.replaceChildren();
            choices = [];
        });
        footer.append(discard, apply);
        panel.dialog.append(footer);

        return panel;
    };
});
