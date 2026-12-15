/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['rjsResolver'], function (resolver) {
    'use strict';

    var key = 'admin-grid-return';

    function remember(grid, id) {
        var buttons = document.querySelectorAll('.action-quick-look'),
            button = Array.from(buttons).find(function (element) {
                return element.dataset.gridName === grid && element.dataset.recordId === String(id);
            });

        if (!button) {
            return;
        }
        try {
            window.sessionStorage.setItem(key, JSON.stringify({
                grid: grid,
                id: String(id),
                top: button.getBoundingClientRect().top,
                left: window.scrollX,
                time: Date.now()
            }));
        } catch (error) {
            // The full record must still open if the browser blocks storage.
        }
    }

    /** Magento's saved view restores paging and filters. Wait for the matching row to finish rendering. */
    function restore(grid, button) {
        var state;

        try {
            state = JSON.parse(window.sessionStorage.getItem(key));
            if (!state || state.grid !== grid || state.id !== button.dataset.recordId) {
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
                var row = button.closest('tr'),
                    top = state.top;

                if (!button.isConnected || !row) {
                    return;
                }
                if (top < 0 || top > window.innerHeight) {
                    top = window.innerHeight / 2;
                }
                window.scrollTo(state.left, window.scrollY + button.getBoundingClientRect().top - top);
                button.focus({preventScroll: true});
                row.classList.add('_grid-returned');
                setTimeout(function () {
                    row.classList.remove('_grid-returned');
                }, 2500);
            });
        });
    }

    return {remember: remember, restore: restore};
});
