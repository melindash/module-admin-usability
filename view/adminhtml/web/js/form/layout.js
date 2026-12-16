/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'ko', 'uiRegistry', 'mage/translate', 'MageOS_AdminExperienceCore/js/personal-list', './field-tools', './context'
], function (ko, registry, $t, preferences, ui, context) {
    'use strict';

    function key(section) {
        return section.index;
    }

    // Preserve the slots occupied by hidden items, fixed details and modal components.
    // Magento's collection positions are sparse, so use relative insertion anchors.
    function reorder(form, visible, order) {
        var current = form.elems().slice(),
            byKey = new Map(visible.map(function (section) {
                return [key(section), section];
            })),
            sorted = order.map(function (id) {
                return byKey.get(id);
            }).filter(Boolean),
            desired = current.map(function (item) {
                return byKey.get(key(item)) === item && order.includes(key(item)) ? sorted.shift() : item;
            }),
            moves = [];

        desired.forEach(function (item, index) {
            if (current[index] !== item) {
                current.splice(current.indexOf(item), 1);
                current.splice(index, 0, item);
                moves.push({elem: item, position: index ? {after: desired[index - 1]} : 0});
            }
        });
        if (moves.length) {
            form.insertChild(moves);
        }
    }

    function bind(form, trigger, editor) {
        var tabs = editor.key === 'customer',
            block = editor.key === 'cms_block',
            order = preferences.create(editor.key + '.order'),
            defaults = preferences.create(editor.key + '.layout'),
            panel = ui.panel(trigger, 'mageos-layout', $t('Layout'), editor.layout, render),
            compact = ui.node('input'),
            density = ui.node('label', '', 'layout-density'),
            reset = ui.button($t('Reset layout'), $t('Reset layout'), restore),
            footer = ui.node('footer'),
            originals = new Map(),
            initialized = new WeakSet(),
            originalOrder = [],
            rendered = [],
            visible = ko.pureComputed(sections).extend({deferred: true});

        function sections() {
            return form.elems().filter(function (item) {
                if (!item.index || !ko.unwrap(item.label) || ko.unwrap(item.visible) === false) {
                    return false;
                }
                if (tabs) {
                    return item.template === 'ui/area' && typeof item.activate === 'function';
                }
                if (block) {
                    return ['is_active', 'title', 'identifier', 'storeviews'].includes(item.index);
                }

                return item.collapsible && typeof item.open === 'function' &&
                    typeof item.close === 'function' && ko.isObservable(item.opened);
            });
        }

        function persist(list, values) {
            if (!list.write(values)) {
                panel.status.textContent = $t('Browser storage unavailable. Changes last until reload.');
            }
        }

        function setDensity() {
            compact.checked = defaults.read().includes('compact');
            document.body.classList.toggle('mageos-compact-form', compact.checked);
        }

        function setOpen(section, open) {
            if (tabs) {
                if (open) {
                    section.activate();
                }

                return;
            }
            if (open) {
                section.open();
            } else if (!ko.unwrap(section.error)) {
                section.close();
            }
        }

        function expanded(section) {
            var settings = defaults.read();

            if (tabs) {
                return settings.includes('open:' + key(section));
            }
            if (settings.includes('open:' + key(section))) {
                return true;
            }

            return !settings.includes('closed:' + key(section)) && originals.get(key(section));
        }

        function apply(items) {
            items.forEach(function (item, index) {
                var id = key(item);

                if (!originals.has(id)) {
                    originals.set(id, !!ko.unwrap(item.opened));
                    originalOrder.splice(index, 0, id);
                }
                if (!block && !initialized.has(item)) {
                    initialized.add(item);
                    if (expanded(item) !== originals.get(id) && !(tabs && window.location.hash)) {
                        setOpen(item, expanded(item));
                    }
                }
            });
            reorder(form, items, order.read());
            // The deferred collection notification also fires after our own move. Keep
            // the focused arrow and current scroll position when the list is already current.
            if (panel.dialog.open && (items.length !== rendered.length || items.some(function (item, index) {
                return rendered[index] !== item;
            }))) {
                render();
            }
        }

        function restore() {
            persist(defaults, []);
            persist(order, []);
            setDensity();
            reorder(form, sections(), originalOrder);
            if (!block && !tabs) {
                sections().forEach(function (section) {
                    setOpen(section, originals.get(key(section)));
                });
            }
            render();
        }

        function move(items, index, next) {
            var saved = order.read(),
                ids = items.map(key);

            ids.forEach(function (id, position) {
                if (!saved.includes(id)) {
                    saved.splice(position, 0, id);
                }
            });
            persist(order, preferences.swap(saved, ids[index], ids[next]));
            reorder(form, items, order.read());
            render();
        }

        function render() {
            var items = sections();

            rendered = items.slice();
            panel.list.replaceChildren();
            items.forEach(function (item, index) {
                var name = ko.unwrap(item.label),
                    row = ui.node('li'),
                    label = ui.node('label', name),
                    checkbox = ui.node('input'),
                    open = 'open:' + key(item),
                    closed = 'closed:' + key(item);

                checkbox.type = tabs ? 'radio' : 'checkbox';
                if (tabs) {
                    checkbox.name = 'mageos-start-tab';
                }
                checkbox.setAttribute('aria-label', $t('Open %1 by default').replace('%1', name));
                checkbox.checked = expanded(item);
                checkbox.addEventListener('change', function () {
                    var values = defaults.read().filter(function (value) {
                        return tabs ? !value.startsWith('open:') : value !== open && value !== closed;
                    });

                    values.push(checkbox.checked ? open : closed);
                    persist(defaults, values);
                    setOpen(item, checkbox.checked);
                });
                if (block) {
                    row.append(ui.node('span', name, 'layout-field'));
                } else {
                    label.prepend(checkbox);
                    row.append(label);
                }
                ui.arrows(panel.list, row, index, items.length, name, move.bind(null, items, index));
                panel.list.append(row);
            });
        }

        compact.type = 'checkbox';
        compact.addEventListener('change', function () {
            var settings = defaults.read().filter(function (setting) {
                return setting !== 'compact';
            });

            persist(defaults, compact.checked ? settings.concat('compact') : settings);
            setDensity();
        });
        density.append(compact, document.createTextNode($t('Compact spacing')));
        footer.append(density, reset);
        panel.list.before(ui.node('p', tabs ?
            $t('Choose the starting tab. Use the arrows to reorder the sidebar.') : block ?
                $t('Use the arrows to reorder block fields. The content editor stays in place.') :
                $t('Check sections to open by default. Use the arrows to change the order.')));
        panel.dialog.append(footer);
        setDensity();
        apply(visible());
        visible.subscribe(apply);
        ko.utils.domNodeDisposal.addDisposeCallback(trigger, function () {
            visible.dispose();
            document.body.classList.remove('mageos-compact-form');
        });
    }

    return function (config, trigger) {
        registry.get(config.form, function (form) {
            var editor = context(form);

            function attach(container) {
                if (trigger.isConnected && window.HTMLDialogElement && typeof container.insertChild === 'function') {
                    bind(container, trigger, editor);
                }
            }

            // Tabs render their navigation separately. Blocks have a single fixed fieldset.
            if (editor.key === 'customer') {
                registry.get('customer_form.sections', attach);
            } else if (editor.key === 'cms_block') {
                registry.get(form.name + '.general', attach);
            } else {
                attach(form);
            }
        });
    };
});
