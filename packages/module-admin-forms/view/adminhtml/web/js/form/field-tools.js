/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['ko', 'mage/translate'], function (ko, $t) {
    'use strict';

    function node(tag, text, className) {
        var element = document.createElement(tag);

        if (className) {
            element.className = className;
        }
        if (text) {
            element.textContent = text;
        }

        return element;
    }

    function button(text, label, click, className) {
        var action = node('button', text, className);

        action.type = 'button';
        action.title = label;
        action.setAttribute('aria-label', label);
        action.addEventListener('click', click);

        return action;
    }

    function panel(trigger, name, caption, title, render) {
        var dialog = node('dialog', '', 'mageos-field-tools ' + name),
            header = node('header'),
            status = node('div', '', 'field-tools-status'),
            list = node('ul'),
            toggle = button(caption, title, open, 'mageos-tool-button ' + name + '-toggle');

        function open() {
            var rect = toggle.getBoundingClientRect();

            if (!toggle.isConnected) {
                return;
            }
            status.textContent = '';
            render();
            // Keep the original anchor, but let CSS re-evaluate the limits on resize and zoom.
            dialog.style.setProperty('--anchor-bottom', rect.bottom + 6 + 'px');
            dialog.style.setProperty('--anchor-left', rect.left + 'px');
            dialog.showModal();
            (list.querySelector('button:enabled') || header.querySelector('button')).focus();
        }

        function close() {
            dialog.close();
        }

        header.append(node('h2', title), button('×', $t('Close'), close));
        status.setAttribute('role', 'status');
        dialog.setAttribute('aria-label', title);
        dialog.append(header, status, list);
        dialog.addEventListener('click', function (event) {
            if (event.target === dialog && !dialog.matches(':hover')) {
                close();
            }
        });
        document.body.appendChild(dialog);
        // Use the visible caption as the accessible name, even when the count changes.
        toggle.removeAttribute('aria-label');
        toggle.setAttribute('aria-haspopup', 'dialog');
        trigger.before(toggle);
        ko.utils.domNodeDisposal.addDisposeCallback(trigger, function () {
            dialog.remove();
            toggle.remove();
        });

        return {toggle: toggle, dialog: dialog, status: status, list: list, open: open, close: close};
    }

    function arrows(list, row, index, length, label, move) {
        [-1, 1].forEach(function (step) {
            var next = index + step,
                title = step < 0 ? $t('Move %1 up') : $t('Move %1 down'),
                action = button(step < 0 ? '↑' : '↓', title.replace('%1', label), function () {
                    var target;

                    move(next);
                    target = list.children[next].querySelector(step < 0 ? '.move-up' : '.move-down');
                    (target.disabled ? list.children[next].querySelector('button:enabled') : target).focus();
                }, step < 0 ? 'move-up' : 'move-down');

            action.disabled = next < 0 || next >= length;
            row.append(action);
        });
    }

    return {node: node, button: button, panel: panel, arrows: arrows};
});
