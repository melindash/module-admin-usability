/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['ko', 'Magento_Ui/js/grid/tree-massactions'], function (ko, MassActions) {
    'use strict';

    // The native tree renders commands as spans. Keep its bindings and selection checks intact.
    function enableKeyboard(menu, trigger) {
        var wrap = trigger.parentElement,
            items = Array.from(wrap.querySelectorAll('span.action-menu-item')).filter(function (item) {
                var action = ko.dataFor(item);

                return action && action.callback === menu.bulkCallback;
            }),
            subscription;

        function navigate(event) {
            var index = items.indexOf(event.target),
                last = items.length - 1;

            if ((index < 0 && event.target !== trigger) || event.altKey || event.ctrlKey || event.metaKey) {
                return;
            }
            if (event.key === 'Escape') {
                menu.close();
                trigger.focus();
            } else if (index >= 0 && (event.key === 'Enter' || event.key === ' ')) {
                items[index].click();
            } else if (event.key === 'ArrowDown' || event.key === 'Home') {
                items[event.key === 'Home' || index === last ? 0 : index + 1].focus();
            } else if (event.key === 'ArrowUp' || event.key === 'End') {
                items[event.key === 'End' || index <= 0 ? last : index - 1].focus();
            } else {
                return;
            }
            event.preventDefault();
            event.stopPropagation();
        }

        function focusTrigger() {
            // A native dialog returns focus to the active element. The command is about to hide.
            trigger.focus();
        }

        function leave(event) {
            if (event.relatedTarget && !wrap.contains(event.relatedTarget)) {
                menu.close();
            }
        }

        if (!items.length) {
            return;
        }
        trigger.setAttribute('aria-expanded', 'true');
        items.forEach(function (item) {
            item.classList.add('mageos-bulk-command');
            item.setAttribute('role', 'button');
            item.tabIndex = 0;
            item.addEventListener('click', focusTrigger, true);
        });
        wrap.addEventListener('keydown', navigate);
        wrap.addEventListener('focusout', leave);
        subscription = menu.opened.subscribe(function () {
            trigger.setAttribute('aria-expanded', 'false');
            wrap.removeEventListener('keydown', navigate);
            wrap.removeEventListener('focusout', leave);
            items.forEach(function (item) {
                item.classList.remove('mageos-bulk-command');
                item.removeAttribute('tabindex');
                item.removeAttribute('role');
                item.removeEventListener('click', focusTrigger, true);
            });
            subscription.dispose();
        });
    }

    return MassActions.extend({
        initObservable: function () {
            this._super();

            // Bind directly to this menu. A replacement component never receives inert actions.
            if (typeof this.openBulkEdit === 'function') {
                this.bulkCallback = this.openBulkEdit.bind(this);
                (this.mageosBulkActions || []).forEach(function (action) {
                    this.addAction(Object.assign({}, action, {callback: this.bulkCallback}));
                }, this);
            }

            return this;
        },

        toggleOpened: function (model, event) {
            this._super();

            if (this.opened() && this.bulkCallback && event && event.currentTarget) {
                enableKeyboard(this, event.currentTarget);
            }

            return this;
        },

        openBulkEdit: function (action, selections) {
            var ids = this.selections(),
                searchUrl = action.categorySearchUrl;

            require(['MageOS_AdminBulkEdit/js/grid/bulk-edit'], function (open) {
                open(action.url, selections, ids, searchUrl);
            });
        }
    });
});
