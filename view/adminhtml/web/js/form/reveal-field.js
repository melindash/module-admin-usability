/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['ko'], function (ko) {
    'use strict';

    function visible(node) {
        return node && node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden';
    }

    /** Prefer the control itself. Editors and inherited fields can render a separate focus target. */
    function locate(field, elapsed) {
        var component = field.component,
            control = document.getElementById(component.uid),
            wrapper, target, group;

        function available(node) {
            return visible(node) && !node.matches(':disabled');
        }

        if (!control) {
            control = Array.from(document.getElementsByName(component.inputName)).find(function (node) {
                var parent = node.closest('.admin__field, .admin__field-wide');

                return parent && ko.dataFor(parent) === component;
            });
        }
        if (available(control) && component.elementTmpl !== 'ui/content/content') {
            return control;
        }
        wrapper = control && control.closest('.admin__field, .admin__field-wide');
        if (!wrapper) {
            wrapper = Array.from(document.querySelectorAll('.admin__field[data-index]')).find(function (node) {
                return node.dataset.index === field.code && ko.dataFor(node) === component;
            });
        }
        if (!visible(wrapper)) {
            return null;
        }
        // Rich text editors replace the textarea after the toolbar buttons are rendered.
        if (component.elementTmpl === 'ui/content/content' && !field.disabled) {
            target = Array.from(wrapper.querySelectorAll('iframe, [contenteditable="true"]')).find(available);
            if (target || elapsed < 900) {
                return target;
            }
        }
        target = Array.from(wrapper.querySelectorAll(
            'textarea, iframe, [contenteditable="true"], [tabindex="0"], input, select'
        )).find(available);
        if (!target && field.disabled) {
            group = wrapper.closest('fieldset.admin__field');
            if (group) {
                target = Array.from(group.querySelectorAll('input[type="checkbox"]')).find(function (checkbox) {
                    return available(checkbox) && checkbox.name.includes('[use_config_' + field.code + ']');
                });
            }
        }
        target = target || Array.from(wrapper.querySelectorAll('button:not(.product-field-star)')).find(available);
        if (!target && (control || field.disabled)) {
            wrapper.setAttribute('tabindex', '-1');
            target = wrapper;
        }

        return target;
    }

    /** Wait for Knockout templates and the native modal's focus handling before moving focus. */
    return function (field, unavailable) {
        var panel = field.panel,
            start = Date.now(),
            waiting = !!panel,
            cancelled = false;

        function cancel() {
            cancelled = true;
            document.removeEventListener('pointerdown', cancel, true);
            document.removeEventListener('keydown', cancel, true);
        }

        function focus() {
            var elapsed = Date.now() - start, target, highlight;

            if (cancelled) {
                return;
            }
            if (!waiting || elapsed > 650) {
                target = locate(field, elapsed);
            }
            if (target) {
                cancel();
                highlight = target.closest('.admin__field-control') || target;
                highlight.scrollIntoView({block: 'center', inline: 'nearest'});
                target.focus({preventScroll: true});
                highlight.classList.add('mageos-field-found');
                setTimeout(function () {
                    highlight.classList.remove('mageos-field-found');
                }, 2200);
            } else if (elapsed < 3500) {
                window.requestAnimationFrame(focus);
            } else {
                cancel();
                unavailable();
            }
        }

        if (panel) {
            if (panel.modal) {
                panel.modal.one('modalopened', function () {
                    waiting = false;
                });
            }
            panel.openModal();
        }
        field.parents.forEach(function (parent) {
            if (parent.template === 'ui/area') {
                parent.activate();
            } else {
                parent.open();
            }
        });
        document.addEventListener('pointerdown', cancel, true);
        document.addEventListener('keydown', cancel, true);
        window.requestAnimationFrame(focus);
    };
});
