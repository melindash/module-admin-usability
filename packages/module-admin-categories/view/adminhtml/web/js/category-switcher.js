/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['jquery', 'mage/translate'], function ($, $t) {
    'use strict';

    /** Build links for search results and tree selections in the current store view. */
    return function (element) {
        var input = element.querySelector('[type="search"]'),
            recent = element.querySelector('.category-recent'),
            results = element.querySelector('#category-results'),
            status = element.querySelector('[role="status"]'),
            store = Number(element.dataset.store),
            base = element.dataset.editUrl + (store ? 'store/' + store + '/' : ''),
            pending,
            timer;

        function editUrl(id) {
            return base + 'id/' + Number(id) + '/';
        }

        function render(data) {
            if (!data || !Array.isArray(data.items)) {
                status.textContent = $t('Category search is unavailable. Use the tree below.');

                return;
            }

            data.items.forEach(function (item) {
                var row = document.createElement('li'),
                    current = item.id === Number(element.dataset.current),
                    label = document.createElement(current ? 'strong' : 'a'),
                    path = document.createElement('small');

                if (!current) {
                    label.href = editUrl(item.id);
                    label.dataset.categoryId = item.id;
                }
                label.textContent = item.name + ' #' + item.id;
                path.textContent = item.path;

                if (current) {
                    label.setAttribute('aria-current', 'page');
                    label.append(' ' + $t('(current)'));
                }
                label.appendChild(path);
                row.appendChild(label);
                results.appendChild(row);
            });
            results.hidden = !data.items.length;
            status.textContent = data.items.length ? $t('Matches: %1').replace('%1', data.items.length) :
                $t('No categories found in this store view.');

            if (data.more) {
                status.textContent = $t('Showing the first 10 matches. Refine your search for more.');
            }
        }

        function search() {
            var query = input.value.trim();

            clearTimeout(timer);
            if (pending) {
                pending.abort();
            }
            results.replaceChildren();
            results.hidden = true;
            status.textContent = '';

            if (recent) {
                recent.hidden = !!query || !recent.querySelector('a');
            }
            if (!query) {
                return;
            }

            if (query.length < 2 && !/^\d$/.test(query)) {
                status.textContent = $t('Enter at least two letters or a category ID.');

                return;
            }

            status.textContent = $t('Searching…');
            timer = setTimeout(function () {
                pending = $.ajax({
                    url: element.dataset.searchUrl,
                    type: 'POST',
                    data: {q: query, store: store, form_key: window.FORM_KEY, isAjax: true},
                    dataType: 'json'
                }).done(render).fail(function (xhr, reason) {
                    if (reason !== 'abort') {
                        render(null);
                    }
                });
            }, 250);
        }

        $(element).on('categoryChanged', function (event, data) {
            var list = recent.querySelector('ul');

            // Return focus before removing the selected result or recent link.
            if (results.contains(document.activeElement) || list.contains(document.activeElement)) {
                input.focus();
            }
            list.replaceChildren();
            data.recent.forEach(function (item) {
                var row = document.createElement('li'),
                    link = document.createElement('a'),
                    number = document.createElement('small');

                link.dataset.categoryId = item.id;
                link.href = editUrl(item.id);
                number.textContent = '#' + item.id;
                link.append(item.name + ' ', number);
                row.appendChild(link);
                list.appendChild(row);
            });
            element.dataset.current = data.id;
            input.value = '';
            search();
        });

        input.addEventListener('input', search);
        element.addEventListener('keydown', function (event) {
            var links = Array.from(results.querySelectorAll('a')),
                index = links.indexOf(event.target);

            if (event.isComposing || (event.target !== input && index < 0)) {
                return;
            }

            if (event.key === 'Escape') {
                event.preventDefault();
                input.value = '';
                input.focus();
                search();
            } else if (event.key === 'Enter' && event.target === input) {
                event.preventDefault();
                if (results.querySelector('li:first-child a')) {
                    links[0].click();
                }
            } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault();
                index += event.key === 'ArrowDown' ? 1 : -1;
                (links[index] || input).focus();
            }
        });
        element.hidden = false;

        return editUrl;
    };
});
