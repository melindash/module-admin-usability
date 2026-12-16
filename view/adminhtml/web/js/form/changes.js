/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'ko', 'uiRegistry', 'mage/translate', './product-fields', './reveal-field', './field-tools', './context'
], function (ko, registry, $t, fields, reveal, ui, context) {
    'use strict';

    function text(value) {
        return value === null || value === undefined ? '' : String(value);
    }

    function describe(component, value) {
        var option = component.indexedOptions && component.indexedOptions[value],
            map = component.valueMap,
            result = text(value);

        if (option && option.label) {
            return String(ko.unwrap(option.label));
        }
        if (map && map.true !== undefined && map.false !== undefined) {
            if (text(map.true) === result) {
                return $t('Yes');
            }
            if (text(map.false) === result) {
                return $t('No');
            }
        }

        return result.trim() ? result : $t('(empty)');
    }

    // Only offer value-level undo for native, scalar controls. Rich editors, inherited
    // switches and collections can own additional state that a value write cannot restore.
    function supported(field) {
        var component = field.component;

        return !field.disabled && ko.isWriteableObservable(component.value) &&
            'initialValue' in component && !component.multiple &&
            !ko.unwrap(component.readonly) && !ko.unwrap(component.isUseDefault) &&
            !['password', 'file', 'hidden'].includes(component.formElement) &&
            component.inputType !== 'password' &&
            /^(ui\/form\/element\/(input|select|textarea|date|email)|ui\/form\/components\/single\/switcher)$/
                .test(component.elementTmpl);
    }

    function collect(entries) {
        var changes = [], seen = new Set();

        entries.forEach(function (field) {
            var component = field.component,
                key = component.dataScope || component.inputName,
                before, after;

            if (seen.has(key) || !supported(field)) {
                return;
            }
            before = component.initialValue;
            after = component.value();
            if ((before && typeof before === 'object') || (after && typeof after === 'object') ||
                text(before) === text(after)) {
                return;
            }
            seen.add(key);
            changes.push({field: field, before: before, after: after});
        });

        return changes;
    }

    function bind(form, trigger) {
        var customer = context(form).key === 'customer',
            panel = ui.panel(trigger, 'mageos-changes', '', $t('Unsaved field changes'), render),
            entries = ko.pureComputed(function () {
                return fields.collect(form);
            }),
            changes = ko.pureComputed(function () {
                return collect(entries());
            }),
            count = ko.pureComputed(function () {
                return changes().length;
            });

        function update(length) {
            var label = length === 1 ? $t('1 change') : $t('%1 changes').replace('%1', length);

            panel.toggle.hidden = !length;
            panel.toggle.textContent = label;
            panel.toggle.setAttribute('aria-label', $t('Review unsaved field changes: %1').replace('%1', length));
        }

        function undo(change, index) {
            var field = change.field,
                current = changes().find(function (item) {
                    return item.field.component === field.component;
                }),
                row;

            if (current && current.after === change.after && current.before === change.before) {
                // Let native dependencies and validation run as for a manual edit.
                field.component.value(change.before);
                panel.status.textContent = $t('Restored %1.').replace('%1', field.label);
            } else {
                panel.status.textContent = $t('This field changed again. Review its latest value.');
            }
            render();
            row = panel.list.children[Math.min(index, changes().length - 1)];
            (row ? row.querySelector('.undo-field') : panel.dialog.querySelector('header button')).focus();
        }

        function render() {
            panel.list.replaceChildren();
            changes().forEach(function (change, index) {
                var field = change.field,
                    component = field.component,
                    row = ui.node('li'),
                    link = ui.button('', field.label + ' · ' + field.path, function () {
                        panel.close();
                        reveal(field, function () {
                            panel.open();
                            panel.status.textContent = $t('This field is currently unavailable.');
                        });
                    }, 'tool-link'),
                    comparison = ui.node('span', '', 'field-comparison');

                function compare() {
                    comparison.replaceChildren(ui.node('del', describe(component, change.before)),
                        ui.node('span', ' → '), ui.node('ins', describe(component, change.after)));
                }

                link.append(ui.node('strong', field.label), ui.node('small', field.path));
                link.removeAttribute('aria-label');
                row.append(link);
                if (customer) {
                    // Avoid duplicating personal data on screen unless requested for this field.
                    comparison.hidden = true;
                    row.append(ui.button($t('Compare'), $t('Compare %1').replace('%1', field.label), function (event) {
                        var button = event.currentTarget;

                        comparison.hidden = !comparison.hidden;
                        if (comparison.hidden) {
                            comparison.replaceChildren();
                        } else {
                            compare();
                        }
                        button.textContent = comparison.hidden ? $t('Compare') : $t('Hide');
                        button.setAttribute('aria-label', (comparison.hidden ? $t('Compare %1') : $t('Hide %1'))
                            .replace('%1', field.label));
                        button.setAttribute('aria-expanded', String(!comparison.hidden));
                    }, 'compare-field'));
                    row.lastChild.setAttribute('aria-expanded', 'false');
                } else {
                    compare();
                }
                link.append(comparison);
                row.append(ui.button($t('Undo'), $t('Undo changes to %1').replace('%1', field.label),
                    undo.bind(null, change, index), 'undo-field'));
                panel.list.append(row);
            });
            if (!changes().length) {
                panel.list.append(ui.node('li', $t('No remaining changes to tracked fields.')));
            }
        }

        panel.dialog.append(ui.node('footer',
            $t('Standard fields only. Undo restores the value from when this form opened.')));
        update(count());
        count.subscribe(update);
        changes.subscribe(function () {
            if (panel.dialog.open) {
                render();
            }
        });
        panel.dialog.addEventListener('close', function () {
            panel.list.replaceChildren();
            if (!count() && document.activeElement === document.body) {
                trigger.focus();
            }
        });
        ko.utils.domNodeDisposal.addDisposeCallback(trigger, function () {
            count.dispose();
            changes.dispose();
            entries.dispose();
        });
    }

    return function (config, trigger) {
        registry.get(config.form, function (form) {
            if (trigger.isConnected && window.HTMLDialogElement) {
                bind(form, trigger);
            }
        });
    };
});
