/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'ko',
    'uiRegistry',
    'mage/translate',
    'MageOS_AdminUsability/js/form/product-fields',
    'MageOS_AdminUsability/js/form/reveal-field',
    'text!MageOS_AdminUsability/template/form/validation.html'
], function (ko, registry, $t, fields, reveal, template) {
    'use strict';

    /** Observe Magento's own messages without running validators or changing the save flow. */
    function bind(form, trigger) {
        var host = document.createElement('div'),
            dialog, model, last, timer,
            marked = new Map(),
            failure = ko.observable(''),
            announcement = ko.observable(''),
            available = ko.pureComputed(function () {
                return fields.collect(form);
            }),
            errors = ko.pureComputed(function () {
                var result = [];

                available().forEach(function (field, index) {
                    var message = ko.unwrap(field.component.error);

                    if (!field.disabled && typeof message === 'string' && message.trim()) {
                        result.push({field: field, index: index, message: message});
                    }
                });

                return result;
            }).extend({deferred: true}),
            count = ko.pureComputed(function () {
                var length = errors().length;

                return length === 1 ? $t('1 error') : length ? $t('%1 errors').replace('%1', length) : '';
            });

        /** Associate the inline message with its control without replacing existing descriptions. */
        function describe(component) {
            var input = document.getElementById(component.uid),
                wrapper = input && input.closest('.admin__field'),
                message = wrapper && wrapper.querySelector('.admin__field-error');

            if (!input || !message || marked.has(input) || input.hasAttribute('aria-errormessage')) {
                return;
            }
            if (!message.id) {
                message.id = component.errorId || 'mageos-error-' + component.uid;
            }
            marked.set(input, {id: message.id, invalid: input.getAttribute('aria-invalid')});
            input.setAttribute('aria-invalid', 'true');
            input.setAttribute('aria-errormessage', message.id);
        }

        function syncDescriptions(issues) {
            var current = new Set(issues.map(function (issue) {
                return issue.field.component.uid;
            }));

            marked.forEach(function (previous, input) {
                if (!current.has(input.id) || !input.isConnected) {
                    if (input.getAttribute('aria-errormessage') === previous.id) {
                        input.removeAttribute('aria-errormessage');
                        if (previous.invalid === null) {
                            input.removeAttribute('aria-invalid');
                        } else {
                            input.setAttribute('aria-invalid', previous.invalid);
                        }
                    }
                    marked.delete(input);
                }
            });
            issues.forEach(function (issue) {
                describe(issue.field.component);
            });
        }

        function close() {
            if (dialog.open) {
                dialog.close();
            }
        }

        function review() {
            if (!trigger.isConnected || !errors().length || dialog.open) {
                return;
            }
            failure('');
            dialog.showModal();
            dialog.querySelector('li button').focus();
        }

        function go(issue) {
            last = issue.field.component;
            close();
            announcement(issue.field.label + '. ' + issue.message);
            reveal(issue.field, function () {
                review();
                failure($t('Could not display %1. Check the current form settings.')
                    .replace('%1', issue.field.label));
            });
        }

        /** Anchor to the field's form position, even when the last error was just corrected. */
        function move(direction) {
            var list = errors(),
                index = available().findIndex(function (field) {
                    return field.component === last;
                }),
                ordered = direction > 0 ? list : list.slice().reverse();

            if (list.length) {
                go(ordered.find(function (issue) {
                    return (issue.index - index) * direction > 0;
                }) || ordered[0]);
            }
        }

        function trackFocus(event) {
            var field = available().find(function (entry) {
                return entry.component.uid === event.target.id;
            });

            if (field) {
                last = field.component;
                if (!field.disabled && ko.unwrap(field.component.error)) {
                    describe(field.component);
                }
            }
        }

        /** Wait for all provider listeners, including those registered after an attribute set change. */
        function validated() {
            clearTimeout(timer);
            timer = setTimeout(function () {
                if (trigger.isConnected && form.source.get('params.invalid') && errors().length &&
                    !document.querySelector('dialog[open], ._has-modal')) {
                    go(errors()[0]);
                }
            }, 0);
        }

        host.className = 'mageos-error-controls';
        host.innerHTML = template;
        dialog = host.querySelector('dialog');
        if (!dialog.showModal) {
            return;
        }
        trigger.before(host);
        document.body.appendChild(dialog);
        model = {
            $t: $t,
            count: count,
            errors: errors,
            failure: failure,
            announcement: announcement,
            close: close,
            review: review,
            move: move,
            go: go
        };
        ko.applyBindings(model, host);
        ko.applyBindings(model, dialog);

        errors.subscribe(syncDescriptions);
        syncDescriptions(errors());
        count.subscribe(function (text) {
            announcement(text || $t('No remaining field errors.'));
            if (!text) {
                last = null;
                close();
            }
        });
        form.source.on('data.validate', validated, 'mageosFieldErrors');
        document.addEventListener('focusin', trackFocus);
        ko.utils.domNodeDisposal.addDisposeCallback(trigger, function () {
            clearTimeout(timer);
            document.removeEventListener('focusin', trackFocus);
            form.source.off('mageosFieldErrors');
            close();
            syncDescriptions([]);
            ko.removeNode(dialog);
            ko.removeNode(host);
            count.dispose();
            errors.dispose();
            available.dispose();
        });
    }

    return function (config, trigger) {
        registry.get(config.form, function (form) {
            if (trigger.isConnected) {
                bind(form, trigger);
            }
        });
    };
});
