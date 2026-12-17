/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'ko', 'mage/translate', 'MageOS_AdminExperienceCore/js/personal-list',
    './product-fields', './reveal-field', './field-tools', './context'
], function (ko, $t, preferences, fields, reveal, ui, context) {
    'use strict';

    function id(field) {
        return (field.panel ? field.panel.index : 'main') + ':' + field.component.inputName;
    }

    function bind(form, trigger, finder) {
        var saved = preferences.create(context(form).key + '.fields'),
            panel = ui.panel(trigger, 'mageos-favorites', '★', $t('Favorite fields'), render),
            selected = ui.button('', '', function () {
                toggle(current);
            }, 'finder-star'),
            current, frame, observer,
            available = ko.pureComputed(function () {
                return fields.collect(form);
            });

        function star(button, field) {
            var active = saved.read().includes(id(field)),
                title = $t('Favorite %1').replace('%1', field.label);

            button.textContent = active ? '★' : '☆';
            button.setAttribute('aria-pressed', active);
            button.setAttribute('aria-label', title);
            button.title = title;
        }

        function select(field) {
            current = field;
            selected.hidden = !field;
            if (field) {
                star(selected, field);
                selected.append(document.createTextNode(' ' + field.label));
            }
        }

        function write(values) {
            var warning = saved.write(values) ? '' : $t('Browser storage unavailable. Changes last until reload.');

            panel.status.textContent = warning;
            if (warning && finder.open) {
                finder.querySelector('[role=status]').textContent = warning;
            }
            panel.toggle.title = warning || $t('Favorite fields');
            select(current);
            decorate();
        }

        function toggle(field) {
            var values = saved.read(), key = id(field), index = values.indexOf(key);

            if (index < 0) {
                values.push(key);
            } else {
                values.splice(index, 1);
            }
            write(values);
        }

        function render() {
            var byId = new Map(available().map(function (field) {
                    return [id(field), field];
                })),
                matches = saved.read().map(function (key) {
                    return byId.get(key);
                }).filter(Boolean);

            panel.list.replaceChildren();
            matches.forEach(function (field, index) {
                var row = ui.node('li'),
                    link = ui.button('', field.label + ' · ' + field.path, function () {
                        panel.close();
                        reveal(field, function () {
                            panel.open();
                            panel.status.textContent = $t('This field is currently unavailable.');
                        });
                    }, 'tool-link');

                link.append(ui.node('strong', field.label), ui.node('small', field.path));
                row.append(link);
                ui.arrows(panel.list, row, index, matches.length, field.label, function (next) {
                    write(preferences.swap(saved.read(), id(field), id(matches[next])));
                    render();
                });
                row.append(ui.button('★', $t('Remove %1 from favorites').replace('%1', field.label), function () {
                    toggle(field);
                    render();
                    panel.list.children[Math.min(index, panel.list.children.length - 1)].querySelector('button').focus();
                }, 'remove-star'));
                panel.list.append(row);
            });
            if (!matches.length) {
                panel.list.append(ui.node('li', $t('Star a field on this form or in Find a field.')));
                panel.list.firstChild.append(ui.button($t('Find a field'), $t('Find a field'), function () {
                    panel.close();
                    trigger.click();
                }));
            }
        }

        // A fieldset can render for the first time long after the form has loaded.
        function decorate() {
            var byComponent = new Map();

            available().forEach(function (field) {
                byComponent.set(field.component, field);
            });
            document.querySelectorAll('.admin__field[data-index] > div.admin__field-label').forEach(function (label) {
                var field = byComponent.get(ko.dataFor(label.parentNode)),
                    action = label.querySelector('.product-field-star');

                if (!field || !label.querySelector('label')) {
                    if (action) {
                        action.remove();
                    }

                    return;
                }
                if (!action) {
                    action = ui.button('', '', function () {
                        toggle(field);
                    }, 'product-field-star');
                    label.prepend(action);
                }
                star(action, field);
            });
        }

        function schedule() {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(decorate);
        }

        panel.toggle.setAttribute('aria-label', $t('Favorite fields'));
        finder.querySelector('[role=status]').after(selected);
        select();
        observer = new MutationObserver(function (records) {
            if (records.some(function (record) {
                return Array.from(record.addedNodes).some(function (element) {
                    return element.nodeType === 1 && (element.matches('label, .admin__field-label') ||
                        element.querySelector('.admin__field-label'));
                });
            })) {
                schedule();
            }
        });
        observer.observe(document.body, {childList: true, subtree: true});
        available.subscribe(schedule);
        schedule();
        ko.utils.domNodeDisposal.addDisposeCallback(trigger, function () {
            observer.disconnect();
            cancelAnimationFrame(frame);
            available.dispose();
            document.querySelectorAll('.product-field-star').forEach(function (action) {
                action.remove();
            });
        });

        return select;
    }

    return bind;
});
