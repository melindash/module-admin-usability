/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['ko', 'mage/translate', './context'], function (ko, $t, context) {
    'use strict';

    var shared = new WeakMap();

    function normalize(text) {
        return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .replace(/[_\s-]+/g, ' ').trim();
    }

    function label(element) {
        return String(ko.unwrap(element.label) || '').trim();
    }

    /** Read the active form, including fields whose fieldsets have never rendered. */
    function collect(form) {
        var editor = context(form),
            fields = [],
            launchers = new Map(),
            panels = [],
            seen = new Set();

        function visit(element, parents, sections, panel) {
            var name = label(element),
                code = String(element.index || ''),
                children = ko.unwrap(element.elems) || [],
                path, title, keywords;

            if (seen.has(element) || ko.unwrap(element.visible) === false || element.formElement === 'hidden' ||
                element.template === 'ui/form/insert' || element.template === 'ui/dynamic-rows/templates/default') {
                return;
            }
            seen.add(element);
            if (typeof element.openModal === 'function') {
                panels.push(element);

                return;
            }
            if (['advanced_inventory_button', 'advanced_pricing_button'].includes(code) &&
                !ko.unwrap(element.disabled)) {
                launchers.set(code.replace(/_button$/, '_modal'), element);
            }
            if (element.template === 'ui/area' && typeof element.activate === 'function' ||
                typeof element.open === 'function' && element.collapsible) {
                parents = parents.concat(element);
                if (name) {
                    sections = sections.concat(name);
                }
            }
            if (!name && code === 'content' && ['cms_page', 'cms_block'].includes(editor.key)) {
                name = $t('Content');
            }
            if (/^product\[website_ids\]/.test(element.inputName)) {
                name = String(ko.unwrap(element.description) || name);
                code = 'website_ids';
            }
            if (element.uid && element.inputName && name && code) {
                path = sections.join(' › ') || editor.details;
                title = normalize(name);
                keywords = normalize([name, code, path].join(' '));
                fields.push({
                    component: element,
                    label: name,
                    code: code,
                    path: path,
                    disabled: !!ko.unwrap(element.disabled),
                    parents: parents,
                    panel: panel,
                    title: title,
                    attribute: normalize(code),
                    keywords: keywords + ' ' + normalize(path).split(' ').map(function (word) {
                        return word.charAt(0);
                    }).join('')
                });
            }
            children.forEach(function (child) {
                visit(child, parents, sections, panel);
            });
        }

        visit(form, [], []);
        // Only open secondary editors that the current form actually offers.
        panels.forEach(function (panel) {
            var button = launchers.get(panel.index);

            if (button) {
                (ko.unwrap(panel.elems) || []).forEach(function (child) {
                    visit(child, [], [ko.unwrap(button.title) || panel.options.title], panel);
                });
            }
        });

        return fields;
    }

    /**
     * Each editor tool depends on the field list. Sharing one walk per form runs it once per visibility or
     * child change instead of once per tool. It stays synchronous so a tool never reads a stale list.
     */
    function observe(form) {
        var entries = shared.get(form);

        if (!entries) {
            entries = ko.pureComputed(function () {
                return collect(form);
            });
            shared.set(form, entries);
        }

        return ko.pureComputed(function () {
            return entries();
        });
    }

    /** Match all terms and keep form order for fields with the same rank. */
    function search(fields, value) {
        var query = normalize(value),
            terms = query.split(' ');

        function rank(field) {
            if (field.title === query || field.attribute === query) {
                return 0;
            }

            return field.title.startsWith(query) ? 1 : field.attribute.startsWith(query) ? 2 :
                field.title.includes(query) ? 3 : 4;
        }

        return fields.filter(function (field) {
            return terms.every(function (term) {
                return field.keywords.includes(term);
            });
        }).sort(function (a, b) {
            return rank(a) - rank(b);
        });
    }

    return {
        collect: collect,
        observe: observe,
        search: search
    };
});
