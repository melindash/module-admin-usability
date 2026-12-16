/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['rjsResolver'], function (resolver) {
    'use strict';

    var key = 'admin-grid-return';

    function remember(grid, id) {
        var rows = document.querySelectorAll('.grid-record-actions[data-grid-name]'),
            element = Array.from(rows).find(function (element) {
                return element.dataset.gridName === grid && element.dataset.recordId === String(id);
            });

        if (!element) {
            return;
        }
        try {
            window.sessionStorage.setItem(key, JSON.stringify({
                grid: grid,
                id: String(id),
                top: element.getBoundingClientRect().top,
                left: window.scrollX,
                time: Date.now()
            }));
        } catch (error) {
            // The full record must still open if the browser blocks storage.
        }
    }

    /** Magento's saved view restores paging and filters. Wait for the matching row to finish rendering. */
    function restore(grid, element) {
        var state;

        try {
            state = JSON.parse(window.sessionStorage.getItem(key));
            if (!state || state.grid !== grid || state.id !== element.dataset.recordId) {
                return;
            }
            window.sessionStorage.removeItem(key);
        } catch (error) {
            return;
        }
        if (Date.now() - state.time > 30 * 60 * 1000) {
            return;
        }
        resolver(function () {
            window.requestAnimationFrame(function () {
                var row = element.closest('tr'),
                    target = element.querySelector('[data-grid-action]:enabled, .action-select:enabled, ' +
                        'a.action-menu-item[href]'),
                    top = state.top;

                if (!element.isConnected || !row || !target) {
                    return;
                }
                if (top < 0 || top > window.innerHeight) {
                    top = window.innerHeight / 2;
                }
                window.scrollTo(state.left, window.scrollY + element.getBoundingClientRect().top - top);
                target.focus({preventScroll: true});
                row.classList.add('_grid-returned');
                setTimeout(function () {
                    row.classList.remove('_grid-returned');
                }, 2500);
            });
        });
    }

    return {remember: remember, restore: restore};
});
