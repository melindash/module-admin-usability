/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([], function () {
    'use strict';

    /** Use the rendered order so bookmarks, hidden columns and read-only cells are respected. */
    function cells(grid, field, row) {
        return Array.from((row || grid).querySelectorAll('.grid-cell-edit:enabled')).filter(function (button) {
            return (!field || button.dataset.field === field) && button.closest('[data-role="grid"]') === grid &&
                button.getClientRects().length && window.getComputedStyle(button).visibility === 'visible';
        });
    }

    function column(grid, field) {
        return cells(grid, field);
    }

    /** Keep the focused cell clear of the floating toolbar and pinned column. */
    function focus(button) {
        var container = button.closest('[data-role="grid-wrapper"]'),
            row = button.closest('tr'),
            pinned = row && row.querySelector('td._pinned'),
            cell = button.closest('td') || button,
            outer = button.closest('.admin__data-grid-outer-wrap'),
            sticky = outer && outer.querySelector('.sticky-header'),
            top = sticky ? Math.max(0, sticky.getBoundingClientRect().bottom) : 0,
            rect;

        button.focus({preventScroll: true});
        cell.scrollIntoView({block: 'nearest', inline: 'nearest'});
        rect = cell.getBoundingClientRect();
        if (rect.top < top && top < window.innerHeight) {
            window.scrollBy(0, rect.top - top - 4);
        }
        if (container && pinned && pinned !== cell && rect.left < pinned.getBoundingClientRect().right &&
            rect.right > pinned.getBoundingClientRect().left) {
            container.scrollLeft -= pinned.getBoundingClientRect().right - rect.left;
        }
    }

    function destination(button, key, control) {
        var grid = button.closest('[data-role="grid"]'),
            vertical = key === 'ArrowUp' || key === 'ArrowDown',
            buttons = vertical ? column(grid, button.dataset.field) : cells(grid, null, !control && button.closest('tr')),
            step = key === 'ArrowUp' || key === 'ArrowLeft' ? -1 : 1;

        if (!vertical && !control) {
            buttons = buttons.filter(function (candidate) {
                return candidate.dataset.recordId === button.dataset.recordId;
            });
        }
        if (key === 'Home' || key === 'End') {
            return buttons[key === 'Home' ? 0 : buttons.length - 1];
        }
        if (!vertical && window.getComputedStyle(button).direction === 'rtl') {
            step = -step;
        }

        return buttons[buttons.indexOf(button) + step];
    }

    function composing(event) {
        return event.isComposing || event.originalEvent && event.originalEvent.isComposing || event.keyCode === 229;
    }

    /** Leave editing commands to the component that supplied the cell. */
    function keydown(event) {
        var key = event.key,
            control = event.ctrlKey || event.metaKey,
            edge = key === 'Home' || key === 'End',
            next;

        if (event.altKey || event.shiftKey || composing(event) ||
            !edge && (control || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(key))) {
            return true;
        }
        next = destination(event.currentTarget, key, control);
        if (next && next !== event.currentTarget) {
            focus(next);
        }

        return false;
    }

    /** Navigate matching row controls without taking over an open action menu. */
    function moveRow(event) {
        var target = event.target,
            grid = target.closest('[data-role="grid"]'),
            key = event.key,
            controls, next;

        if (!grid || event.altKey || event.shiftKey || event.ctrlKey || event.metaKey || composing(event) ||
            !['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(key) ||
            !target.matches('a.action-menu-item, .action-select, [data-grid-action]') ||
            target.closest('.action-menu') || event.currentTarget.querySelector('.action-menu._active')) {
            return true;
        }
        controls = Array.from(grid.querySelectorAll('.grid-record-actions a.action-menu-item, ' +
            '.grid-record-actions .action-select, .grid-record-actions [data-grid-action]')).filter(function (control) {
            return control.closest('[data-role="grid"]') === grid && !control.closest('.action-menu') &&
                control.dataset.gridAction === target.dataset.gridAction && !control.disabled &&
                control.getClientRects().length && window.getComputedStyle(control).visibility === 'visible';
        });
        next = controls[controls.indexOf(target) + (key === 'ArrowUp' ? -1 : 1)];
        if (key === 'Home' || key === 'End') {
            next = controls[key === 'Home' ? 0 : controls.length - 1];
        }
        if (next && next !== target) {
            focus(next);
        }

        return false;
    }

    /** Capture identity before saving. A refreshed grid can have a different order. */
    function neighbor(button, key, reverse) {
        var grid = button.closest('[data-role="grid"]'),
            buttons = key === 'Tab' ? cells(grid) : column(grid, button.dataset.field),
            index = buttons.indexOf(button),
            next = index >= 0 && buttons[index + (reverse ? -1 : 1)];

        return next ? {id: next.dataset.recordId, field: next.dataset.field} : null;
    }

    return {
        keydown: keydown,
        moveRow: moveRow,
        composing: composing,
        column: column,
        neighbor: neighbor,
        focus: focus
    };
});
