/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'jquery',
    'ko',
    'uiRegistry',
    'mage/apply/main',
    'mage/translate',
    'MageOS_AdminExperienceCore/js/editor-lifecycle'
], function ($, ko, registry, mage, $t, lifecycle) {
    'use strict';

    var formName = 'category_form.category_form',
        providerName = 'category_form.category_form_data_source';

    function hasChanges(form, editor, focusedValue) {
        var products = editor.querySelector('#in_category_products');

        // Back/Forward can happen before Knockout receives the focused field's change event.
        return editor.contains(document.activeElement) && document.activeElement.value !== focusedValue ||
            form && form.delegate('hasChanged').some(Boolean) ||
            editor.querySelector('[data-scope-changed]') ||
            products && products.value !== products.dataset.initial ||
            Array.from(editor.querySelectorAll('textarea')).some(function (field) {
                var instance = window.tinymce && window.tinymce.get(field.id);

                return instance && instance.isDirty();
            });
    }

    async function replaceForm(form, editor, actions, data) {
        var timeout;

        // The sticky toolbar lives outside the editor. Release its subscriptions,
        // shortcuts and detached dialogs while the original provider is still alive.
        lifecycle.disposeWithin(actions, true);
        form.destroyAdapter();
        ko.cleanNode(editor);
        // The shared spinner module caches the original nodes for the document lifetime.
        $(editor).find('[data-role="spinner"]').remove();
        form.destroy();
        registry.get(providerName).destroy();

        $(actions).html(data.actions).parent().attr('data-title', data.title);
        $('.page-main-actions .store-switcher').replaceWith(data.switcher);
        editor.dataset.refreshUrl = data.refreshUrl;
        $(editor).html(data.form);
        ko.applyBindingsToDescendants(ko.contextFor(editor.parentNode), editor);
        mage.apply();

        // An extension that fails during initialization must not leave the page locked indefinitely.
        try {
            return await Promise.race([
                registry.promise(formName),
                new Promise(function (resolve, reject) {
                    timeout = setTimeout(reject, 15000);
                })
            ]);
        } finally {
            clearTimeout(timeout);
        }
    }

    /** Keep category navigation and the editor on the same record, including browser history. */
    return function (switcher, editUrl, select) {
        var editor = document.getElementById('category-editor'),
            focusedValue,
            status = switcher.querySelector('[role="status"]'),
            current = Number(switcher.dataset.current),
            position = 0,
            busy = false;

        function restore(target) {
            select(current, []);
            if (target !== undefined) {
                window.history.go(position - target);
            }
        }

        function loading(value) {
            busy = value;
            editor.inert = value;
            $('.page-main-actions, .categories-side-col .sidebar-actions').prop('inert', value);
            editor.setAttribute('aria-busy', String(value));
            status.textContent = value ? $t('Loading category…') : '';
        }

        async function navigate(id, target) {
            var form = registry.get(formName),
                actions = document.querySelector('.page-main-actions .page-actions-buttons'),
                url = editUrl(id),
                response, data, next, controller, timer;

            if (busy || id === current) {
                restore(target);

                return;
            }
            if (editor && hasChanges(form, editor, focusedValue) &&
                !window.confirm($t('Discard your unsaved changes and switch categories?'))) {
                restore(target);

                return;
            }
            if (!editor || !actions || !form) {
                window.location.assign(url);

                return;
            }

            // An opened Page Builder stage owns document-wide listeners without a
            // teardown API. Let a document navigation release those subscriptions.
            if (form.source && form.source.get && (form.source.get('pageBuilderInstances') || []).length) {
                if (target === undefined) {
                    window.location.assign(url);
                } else {
                    window.location.replace(url);
                }

                return;
            }

            loading(true);
            controller = new AbortController();
            timer = setTimeout(function () {
                controller.abort();
            }, 30000);
            try {
                // The UI component renders HTML only when the request accepts HTML.
                response = await window.fetch(url, {
                    headers: {Accept: 'text/html', 'X-Category-Editor': '1'},
                    signal: controller.signal,
                    cache: 'no-store'
                });
                data = await response.json();
                if (!response.ok || data.id !== id || data.store !== Number(switcher.dataset.store) ||
                    !data.form.includes('Magento_Ui/js/core/app') || typeof data.actions !== 'string') {
                    throw new Error('Invalid category editor response');
                }
            } catch (error) {
                loading(false);
                restore(target);
                status.textContent = $t('Could not load the category. Please try again.');

                return;
            } finally {
                clearTimeout(timer);
            }

            try {
                next = await replaceForm(form, editor, actions, data);
                if (Number(next.source.data.entity_id) !== id) {
                    throw new Error('Unexpected category form');
                }

                if (target === undefined) {
                    position++;
                    window.history.pushState({category: id, position: position}, '', url);
                } else {
                    position = target;
                }
                document.title = document.title.replace($('.page-title').first().text(), function () {
                    return data.title;
                });
                $('.page-title').text(data.title);
                $('#add_subcategory_button').toggle(data.canAdd);
                $('.page-main-actions').next('#messages, .messages').remove();
                current = id;
                select(id, data.path);
                $(switcher).trigger('categoryChanged', [data]);
                loading(false);
            } catch (error) {
                // A custom component may not support reinitialization. Never enable stale actions.
                window.location.replace(url);
            }
        }

        if (editor) {
            editor.addEventListener('focusin', function (event) {
                focusedValue = event.target.value;
            });
            editor.addEventListener('change', function (event) {
                // These checkboxes can change the saved scope without changing the field value.
                if (event.target.matches('input[name^="use_default["], input[name^="use_config["]')) {
                    event.target.toggleAttribute('data-scope-changed');
                }
            });
            window.history.replaceState(
                Object.assign({}, window.history.state, {category: current, position: position}),
                '',
                window.location.href
            );
            window.addEventListener('popstate', function (event) {
                if (event.state && event.state.category && event.state.position !== position) {
                    navigate(event.state.category, event.state.position);
                }
            });
            $(switcher).on('click', 'a[data-category-id]', function (event) {
                if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
                    event.preventDefault();
                    navigate(Number(this.dataset.categoryId));
                }
            });
        }

        return navigate;
    };
});
