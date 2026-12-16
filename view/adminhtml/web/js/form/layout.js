/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'ko', 'uiRegistry', 'mage/translate', 'MageOS_AdminUsability/js/personal-list', './field-tools'
], function (ko, registry, $t, preferences, ui) {
    'use strict';

    function sections(form) {
        return form.elems().filter(function (item) {
            return item.collapsible && item.index && ko.unwrap(item.label) && ko.unwrap(item.visible) !== false &&
                typeof item.open === 'function' && typeof item.close === 'function' && ko.isObservable(item.opened);
        });
    }

    function key(section) {
        return section.index;
    }

    // Preserve the slots occupied by hidden sections, product details and modal components.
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

    function bind(form, trigger) {
        var order = preferences.create('product.order'),
            defaults = preferences.create('product.layout'),
            panel = ui.panel(trigger, 'mageos-layout', $t('Layout'), $t('Product form layout'), render),
            compact = ui.node('input'),
            density = ui.node('label', '', 'layout-density'),
            reset = ui.button($t('Reset layout'), $t('Reset layout'), restore),
            footer = ui.node('footer'),
            originals = new Map(),
            initialized = new WeakSet(),
            originalOrder = [],
            rendered = [],
            visible = ko.pureComputed(function () {
                return sections(form);
            }).extend({deferred: true});

        function persist(list, values) {
            if (!list.write(values)) {
                panel.status.textContent = $t('Browser storage unavailable. Changes last until reload.');
            }
        }

        function setDensity() {
            compact.checked = defaults.read().includes('compact');
            document.body.classList.toggle('mageos-compact-product', compact.checked);
        }

        function setOpen(section, open) {
            if (open) {
                section.open();
            } else if (!ko.unwrap(section.error)) {
                section.close();
            }
        }

        function expanded(section) {
            var settings = defaults.read();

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
                if (!initialized.has(item)) {
                    initialized.add(item);
                    if (expanded(item) !== originals.get(id)) {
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
            reorder(form, sections(form), originalOrder);
            sections(form).forEach(function (section) {
                setOpen(section, originals.get(key(section)));
            });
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
            var items = sections(form);

            rendered = items.slice();
            panel.list.replaceChildren();
            items.forEach(function (item, index) {
                var name = ko.unwrap(item.label),
                    row = ui.node('li'),
                    label = ui.node('label', name),
                    checkbox = ui.node('input'),
                    open = 'open:' + key(item),
                    closed = 'closed:' + key(item);

                checkbox.type = 'checkbox';
                checkbox.setAttribute('aria-label', $t('Open %1 by default').replace('%1', name));
                checkbox.checked = expanded(item);
                checkbox.addEventListener('change', function () {
                    var values = defaults.read().filter(function (value) {
                        return value !== open && value !== closed;
                    });

                    values.push(checkbox.checked ? open : closed);
                    persist(defaults, values);
                    setOpen(item, checkbox.checked);
                });
                label.prepend(checkbox);
                row.append(label);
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
        panel.list.before(ui.node('p', $t('Check sections to open by default. Use the arrows to change the order.')));
        panel.dialog.append(footer);
        setDensity();
        apply(visible());
        visible.subscribe(apply);
        ko.utils.domNodeDisposal.addDisposeCallback(trigger, function () {
            visible.dispose();
            document.body.classList.remove('mageos-compact-product');
        });
    }

    return function (config, trigger) {
        registry.get(config.form, function (form) {
            if (trigger.isConnected && window.HTMLDialogElement && typeof form.insertChild === 'function') {
                bind(form, trigger);
            }
        });
    };
});
