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

    /** Only a focused edit button handles shortcuts. Leave browser shortcuts and composition alone. */
    function keydown(event, type, edit) {
        var button = event.currentTarget,
            key = event.key,
            control = event.ctrlKey || event.metaKey,
            edge = key === 'Home' || key === 'End',
            next;

        if (event.altKey || event.isComposing || event.originalEvent && event.originalEvent.isComposing ||
            event.keyCode === 229 || control && !edge) {
            return true;
        }
        if (!event.shiftKey && (edge || ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(key))) {
            next = destination(button, key, control);
            if (next && next !== button) {
                focus(next);
            }
        } else if (key === 'F2' || key === 'Enter') {
            if (!event.repeat && !(event.originalEvent && event.originalEvent.repeat)) {
                edit({continuous: key === 'Enter' && event.shiftKey});
            }
        } else if ((type === 'text' || type === 'price') && key && key.length === 1 && key !== ' ') {
            edit({replace: key});
        } else {
            return true;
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

    return {keydown: keydown, column: column, neighbor: neighbor, focus: focus};
});
