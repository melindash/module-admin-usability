/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'rjsResolver', 'MageOS_AdminExperienceCore/js/personal-list', 'domReady!'
], function (resolver, preferences) {
    'use strict';

    var key = 'admin-grid-return',
        lifetime = 30 * 60 * 1000,
        timer;

    function clear() {
        clearTimeout(timer);
        try {
            window.sessionStorage.removeItem(key);
        } catch (error) {
            // Browser storage is optional.
        }
    }

    function current(state) {
        var age = Date.now() - state.time;

        return state.owner && state.owner === preferences.currentScope() &&
            Number.isFinite(state.time) && age >= 0 && age < lifetime;
    }

    function read() {
        var state;

        try {
            state = JSON.parse(window.sessionStorage.getItem(key));
            if (state && current(state)) {
                return state;
            }
            if (!state) {
                return null;
            }
        } catch (error) {
            // Discard malformed entries as well as positions without a valid owner.
        }
        clear();

        return null;
    }

    function refresh() {
        var state = read();

        clearTimeout(timer);
        if (state) {
            timer = setTimeout(refresh, state.time + lifetime - Date.now());
        }
    }

    // Recheck restored pages too, since browsers can suspend timers in the background.
    window.addEventListener('pageshow', refresh);
    document.addEventListener('click', function (event) {
        if (event.target.closest && event.target.closest('.account-signout')) {
            clear();
        }
    });
    refresh();

    function remember(grid, id) {
        var owner = preferences.currentScope(),
            rows = document.querySelectorAll('.grid-record-actions[data-grid-name]'),
            element = Array.from(rows).find(function (element) {
                return element.dataset.gridName === grid && element.dataset.recordId === String(id);
            }),
            container;

        if (!owner) {
            clear();

            return;
        }
        if (!element) {
            return;
        }
        container = element.closest('[data-role="grid-wrapper"]');
        try {
            window.sessionStorage.setItem(key, JSON.stringify({
                owner: owner,
                grid: grid,
                id: String(id),
                top: element.getBoundingClientRect().top,
                left: window.scrollX,
                gridLeft: container && container.scrollLeft,
                time: Date.now()
            }));
            refresh();
        } catch (error) {
            // The full record must still open if the browser blocks storage.
        }
    }

    /** Magento's saved view restores paging and filters. Wait for the matching row to finish rendering. */
    function restore(grid, element) {
        var state = read();

        if (!state || state.grid !== grid || state.id !== element.dataset.recordId) {
            return;
        }
        clear();
        resolver(function () {
            window.requestAnimationFrame(function () {
                var row = element.closest('tr'),
                    container = element.closest('[data-role="grid-wrapper"]'),
                    target = element.querySelector('[data-grid-action]:enabled, .action-select:enabled, ' +
                        'a.action-menu-item[href]'),
                    top = state.top;

                if (!current(state) || !element.isConnected || element.dataset.recordId !== state.id ||
                    !row || !target) {
                    return;
                }
                if (top < 0 || top > window.innerHeight) {
                    top = window.innerHeight / 2;
                }
                if (container && typeof state.gridLeft === 'number') {
                    container.scrollLeft = state.gridLeft;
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
