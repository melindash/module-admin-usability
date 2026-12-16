/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'ko',
    'uiRegistry',
    'mage/translate',
    'MageOS_AdminForms/js/form/product-fields',
    'MageOS_AdminForms/js/form/reveal-field',
    './favorites',
    'text!MageOS_AdminForms/template/form/find-field.html'
], function (ko, registry, $t, fields, reveal, favorites, template) {
    'use strict';

    return function (config, trigger) {
        var dialog = document.createElement('dialog'),
            key = document.createElement('kbd'),
            input, status, list, option, entries, matches, active, favorite, pendingSelection;

        if (!dialog.showModal) {
            trigger.hidden = true;

            return;
        }
        dialog.className = 'mageos-field-finder';
        dialog.setAttribute('aria-labelledby', 'mageos-finder-title');
        dialog.innerHTML = template;
        document.body.appendChild(dialog);
        ko.applyBindings({$t: $t}, dialog);
        input = dialog.querySelector('input');
        list = dialog.querySelector('ul');
        option = dialog.querySelector('template').content.firstElementChild;
        status = dialog.querySelector('[role=status]');
        key.textContent = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌥ ⇧ F' : 'Alt Shift F';
        trigger.appendChild(key);
        trigger.setAttribute('aria-haspopup', 'dialog');
        trigger.setAttribute('aria-keyshortcuts', 'Alt+Shift+f');

        function select(index) {
            var row = list.children[index];

            if (list.children[active]) {
                list.children[active].setAttribute('aria-selected', 'false');
            }
            active = index;
            if (favorite) {
                favorite(matches[index]);
            }
            if (row) {
                row.setAttribute('aria-selected', 'true');
                input.setAttribute('aria-activedescendant', row.id);
                row.scrollIntoView({block: 'nearest'});
            } else {
                input.removeAttribute('aria-activedescendant');
            }
        }

        function render() {
            matches = fields.search(entries, input.value);
            list.replaceChildren(...matches.map(function (entry, index) {
                var row = option.cloneNode(true);

                row.id = 'mageos-field-option-' + index;
                row.querySelector('strong').textContent = entry.label;
                row.querySelector('small').textContent = entry.path + (entry.disabled ? ' · ' + $t('Read only') : '');
                row.querySelector('code').textContent = entry.code;
                row.setAttribute('aria-selected', 'false');

                return row;
            }));
            status.textContent = matches.length ? $t('Matching fields: %1').replace('%1', matches.length) :
                $t('No matching fields. Try a different name or attribute code.');
            list.scrollTop = 0;
            select(0);
        }

        function open() {
            var form = registry.get(config.form);

            entries = form ? fields.collect(form) : [];
            input.value = '';
            dialog.showModal();
            render();
            input.focus();
            if (!entries.length) {
                status.textContent = $t('The form is loading. Try again in a moment.');
            }
        }

        function go(index) {
            var match = matches[index];

            if (match) {
                dialog.close();
                reveal(match, function () {
                    if (!trigger.isConnected) {
                        return;
                    }
                    open();
                    status.textContent = $t('Could not display %1. Check the current form settings.')
                        .replace('%1', match.label);
                });
            }
        }

        function shortcut(event) {
            if (!trigger.isConnected) {
                document.removeEventListener('keydown', shortcut);

                return;
            }
            if (!event.altKey || !event.shiftKey || event.ctrlKey || event.metaKey ||
                (event.key.toLowerCase() !== 'f' && event.code !== 'KeyF') ||
                event.defaultPrevented || event.repeat || event.isComposing || event.target.isContentEditable ||
                document.querySelector('dialog[open], ._has-modal') || !trigger.getClientRects().length) {
                return;
            }
            event.preventDefault();
            open();
        }

        registry.get(config.form, function (form) {
            if (trigger.isConnected) {
                favorite = favorites(form, trigger, dialog);
            }
        });
        trigger.addEventListener('click', open);
        document.addEventListener('keydown', shortcut);
        ko.utils.domNodeDisposal.addDisposeCallback(trigger, function () {
            document.removeEventListener('keydown', shortcut);
            trigger.removeEventListener('click', open);
            key.remove();
            dialog.close();
            ko.removeNode(dialog);
        });
        dialog.querySelector('button').addEventListener('click', function () {
            dialog.close();
        });
        input.addEventListener('input', render);
        input.addEventListener('keydown', function (event) {
            if (event.isComposing || event.keyCode === 229 || !matches.length) {
                return;
            }
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault();
                select((active + (event.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length);
            } else if (event.key === 'Enter') {
                event.preventDefault();
                pendingSelection = matches[active];
            }
        });
        // Closing on keydown sends Enter's keyup to the previous focus target.
        // Magento uses that event to toggle collapsible sections.
        input.addEventListener('keyup', function (event) {
            if (event.key === 'Enter') {
                if (pendingSelection && pendingSelection === matches[active] && !event.isComposing) {
                    go(active);
                }
                pendingSelection = null;
            }
        });
        input.addEventListener('blur', function () {
            pendingSelection = null;
        });
        list.addEventListener('click', function (event) {
            var row = event.target.closest('li');

            if (row) {
                go(Array.from(list.children).indexOf(row));
            }
        });
    };
});
