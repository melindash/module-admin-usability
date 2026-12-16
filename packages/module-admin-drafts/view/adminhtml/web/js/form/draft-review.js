/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'mage/translate', 'MageOS_AdminForms/js/form/field-tools', 'MageOS_AdminForms/js/form/scalar-fields',
    './draft-fields'
], function ($t, ui, scalar, fields) {
    'use strict';

    // Treat markup as inert text. Never render a recovered widget, script or remote resource in review.
    function plain(html) {
        return html.replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
            .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '').replace(/<[^<>]*>/g, ' ')
            .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
    }

    function excerpts(current, draft) {
        var before = plain(current), after = plain(draft), index = 0, start;

        if (before !== after) {
            while (before[index] === after[index]) {
                index++;
            }
        }
        start = Math.max(0, index - 50);

        return [before, after].map(function (value, position) {
            if (!value) {
                return (position ? draft : current) ? $t('Layout or media') : $t('(empty)');
            }

            return (start ? '…' : '') + value.slice(start, start + 150) + (value.length > start + 150 ? '…' : '');
        });
    }

    function source(current, draft) {
        var details = ui.node('details');

        details.append(ui.node('summary', $t('Compare HTML')), ui.node('strong', $t('Current HTML')),
            ui.node('pre', current), ui.node('strong', $t('Draft HTML')), ui.node('pre', draft));

        return details;
    }

    return function (trigger, entries, customer, load, resolve, content) {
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

        async function restore() {
            var selected = choices.filter(function (item) {
                return item.input.checked;
            });

            if (selected.length < choices.length &&
                !window.confirm($t('Restore the selected fields and discard the remaining draft values?'))) {
                return;
            }
            panel.dialog.inert = true;
            try {
                await resolve(selected.map(function (item) {
                    return item.row;
                }));
            } finally {
                panel.dialog.inert = false;
            }
        }

        function update() {
            apply.disabled = !choices.some(function (item) {
                return item.input.checked;
            });
        }

        function add(row) {
            var body = content && row.key === 'data.content',
                current = body ? content.inspect(row) : fields.inspect(row, entries(), customer),
                field = current.field,
                item = ui.node('li'),
                input = ui.node('input'),
                label = ui.node('label'),
                name = field ? field.label : row.key.split('.').pop(),
                detail = ui.node('span'),
                compare = ui.node('span', '', 'field-comparison'),
                preview;

            function values() {
                compare.append(ui.node('del', scalar.describe(field.component, current.value)),
                    ui.node('span', ' → '), ui.node('ins', scalar.describe(field.component, row.after)));
            }

            input.type = 'checkbox';
            input.disabled = !!current.reason;
            input.checked = !input.disabled;
            input.addEventListener('change', update);
            choices.push({input: input, row: row});
            detail.append(ui.node('strong', name));
            if (current.reason || !body) {
                detail.append(ui.node('small', current.reason || field.path));
            }
            detail.append(compare);
            label.append(input, detail);
            item.append(label);
            if (body && field) {
                preview = excerpts(current.value, row.after);
                compare.append(ui.node('small', $t('Current content')), ui.node('del', preview[0]),
                    ui.node('small', $t('Draft content')), ui.node('ins', preview[1]));
                item.classList.add('draft-content');
                item.append(source(current.value, row.after));
            } else if (customer && field) {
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
