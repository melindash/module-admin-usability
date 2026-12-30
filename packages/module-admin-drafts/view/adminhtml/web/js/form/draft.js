/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define([
    'ko', 'uiRegistry', 'mage/translate',
    'MageOS_AdminForms/js/form/product-fields', 'MageOS_AdminForms/js/form/field-tools',
    './draft-fields', './draft-review', './cms-content', 'MageOS_AdminExperienceCore/js/editor-lifecycle'
], function (ko, registry, $t, fields, ui, drafts, review, cmsContent, lifecycle) {
    'use strict';

    function bind(form, trigger, settings, editor) {
        var customer = settings.type === 'customer',
            typing = ko.observable(null),
            entries = fields.observe(form),
            content = cmsContent(settings.type, entries),
            snapshot = ko.pureComputed(function () {
                var state = drafts.snapshot(entries(), customer, typing()),
                    body = content && content.change();

                if (body) {
                    state.dirty = true;
                    state.fields.push(body);
                }

                return state;
            }),
            notice = ui.node('div', '', 'mageos-draft-notice'),
            status = ui.node('span'),
            retry = ui.button($t('Retry'), $t('Retry draft backup'), backup),
            warning = ui.node('span'),
            extend = ui.button($t('Stay signed in'), $t('Stay signed in'), renew),
            panel = review(trigger, entries, customer, load, resolve, content),
            pending = settings.pending,
            base = settings.base,
            sequence = 0,
            last = '[]',
            writing = false,
            submitting = false,
            disposed = false,
            applying = false,
            scopeChanges = new Set(),
            timer, sessionTimer, submitTimer, deadline;

        function show(message, failed) {
            notice.classList.toggle('failed', !!failed);
            if (status.textContent !== message) {
                status.textContent = message;
            }
            retry.hidden = !failed;
            panel.toggle.hidden = !pending;
            notice.hidden = !message && !warning.textContent;
        }

        function warn() {
            if (Date.now() >= deadline && (pending || dirty())) {
                warning.textContent = $t('Your admin session may expire soon.');
                extend.hidden = false;
                notice.hidden = false;
                notice.classList.add('needs-attention');
            }
        }

        function session() {
            var lifetime = settings.lifetime * 1000;

            clearTimeout(sessionTimer);
            deadline = Infinity;
            notice.classList.remove('needs-attention');
            warning.textContent = '';
            extend.hidden = true;
            notice.hidden = !status.textContent;
            if (lifetime > 0 && !disposed) {
                deadline = Date.now() + lifetime - Math.min(120000, lifetime / 4);
                sessionTimer = setTimeout(warn, Math.min(2147483647, deadline - Date.now()));
            }
        }

        async function request(operation, params) {
            var body = new FormData(), response, result;

            Object.entries(Object.assign({
                operation: operation, form_key: window.FORM_KEY, type: settings.type,
                owner: settings.owner, scope: settings.scope
            }, params)).forEach(function (pair) {
                body.append(pair[0], pair[1]);
            });
            // Browsers limit outstanding keepalive uploads to 64 KiB, including multipart overhead.
            response = await window.fetch(settings.url, {
                method: 'POST', headers: {'X-Requested-With': 'XMLHttpRequest', Accept: 'application/json'},
                cache: 'no-store', redirect: 'error', body: body, keepalive: operation === 'write' && new Blob([params.fields]).size <= 49152
            });
            result = await response.json();
            if (!response.ok || !result.ok) {
                throw new Error('Draft unavailable');
            }
            session();

            return result;
        }

        async function renew() {
            extend.disabled = true;
            try {
                await request('extend');
            } catch (error) {
                warning.textContent = $t('Could not extend your session. Check your connection or sign in again.');
            } finally {
                extend.disabled = false;
            }
        }

        function recovered() {
            show($t('You have an unsaved draft. Review it to resume automatic backups.'));
        }

        async function load() {
            var data = await request('read');

            if (content && data.fields.some(function (row) {
                return row.key === 'data.content';
            })) {
                await content.prepare();
            }
            base = data.version;
            if (!data.fields.length) {
                pending = false;
                last = '[]';
                show('');
                changed();
            }

            return data;
        }

        async function resolve(rows) {
            var skipped = false, body = content && rows.find(function (row) {
                return row.key === 'data.content';
            });

            if (applying) {
                return;
            }

            applying = true;
            try {
                if (body) {
                    if (content.inspect(body).reason) {
                        panel.status.textContent = $t('Content changed. Reopen the draft to compare it again.');

                        return;
                    }
                    panel.status.textContent = $t('Restoring content…');
                    await content.restore(body);
                }
                rows.filter(function (row) {
                    return row !== body;
                }).forEach(function (row) {
                    var current = drafts.inspect(row, entries(), customer);

                    if (!current.reason) {
                        current.field.component.value(row.after);
                    } else {
                        skipped = true;
                    }
                });
            } catch (error) {
                panel.status.textContent = error && error.reload ?
                    $t('Content could not be restored and the editor could not be reset. Reload the page. ' +
                        'Your recovery copy is still available.') :
                    $t('Content could not be restored. Your recovery copy is still available.');

                return;
            } finally {
                applying = false;
            }
            if (skipped) {
                panel.status.textContent = $t('Some fields changed or became unavailable. Reopen the draft to review them.');

                return;
            }
            pending = false;
            panel.close();
            trigger.focus();
            backup();
        }

        async function backup() {
            var payload, number, result;

            clearTimeout(timer);
            if (pending || settings.unavailable || disposed) {
                return;
            }
            payload = JSON.stringify(snapshot().fields);
            if (content && new Blob([payload]).size > 1048576) {
                ++sequence;
                last = null;
                writing = false;
                show($t('This draft exceeds 1 MiB. Save your changes before leaving.'));

                return;
            }
            number = ++sequence;
            last = payload;
            writing = true;
            show($t('Updating recovery copy…'));
            try {
                result = await request('write', {
                    record: settings.record, signature: settings.signature,
                    writer: settings.writer, sequence: number, base: base, fields: payload
                });
                if (number !== sequence || disposed) {
                    return;
                }
                writing = false;
                if (!result.accepted) {
                    pending = true;
                    recovered();
                } else if (payload === JSON.stringify(snapshot().fields)) {
                    show(payload === '[]' ? '' : $t('Recovery copy updated for supported fields. Save to apply changes.'));
                }
            } catch (error) {
                if (number === sequence && !disposed) {
                    writing = false;
                    last = null;
                    show($t('Draft backup failed. Keep this tab open and check your session, connection or draft size.'), true);
                }
            }
        }

        function changed() {
            warn();
            if (pending || applying || disposed) {
                return;
            }
            clearTimeout(timer);
            if (settings.unavailable) {
                show($t('Draft recovery is unavailable. Save before leaving.'));

                return;
            }
            if (JSON.stringify(snapshot().fields) !== last) {
                show($t('Updating recovery copy…'));
                timer = setTimeout(backup, 900);
            } else if (!writing) {
                show(last === '[]' ? '' : $t('Recovery copy updated for supported fields. Save to apply changes.'));
            }
        }

        function track(event) {
            var input = event.target;

            if (content) {
                content.input(input);
            }
            if (input.matches('input:not([type=password]):not([type=checkbox]):not([type=radio]),textarea') &&
                entries().some(function (field) {
                    return field.component.uid === input.id;
                })) {
                typing({input: input.id, value: input.value});
            }
        }

        function commit(event) {
            var input = event.target;

            if (typing() && typing().input === input.id) {
                typing(null);
            }
            if (event.type === 'change' && input.matches('input[name^="use_default["], input[name^="use_config["]')) {
                if (scopeChanges.has(input)) {
                    scopeChanges.delete(input);
                } else {
                    scopeChanges.add(input);
                }
            }
        }

        function dirty() {
            var products = document.getElementById('in_category_products');

            return snapshot().dirty || content && content.rendering() || scopeChanges.size ||
                products && products.value !== products.dataset.initial ||
                Array.from(document.querySelectorAll('.entry-edit textarea')).some(function (field) {
                    var editor = window.tinymce && window.tinymce.get(field.id);

                    return editor && editor.isDirty();
                });
        }

        // Magento constructs a temporary POST form only after local and remote validation pass.
        function submit(event) {
            var target = event.target, url = form.source.client && form.source.client.urls.save;

            if (target.id !== form.namespace || target.method !== 'post' || !url || !target.action.startsWith(url)) {
                return;
            }
            submitting = true;
            if (!pending && !settings.unavailable && (sequence || snapshot().fields.length)) {
                flush();
                event.formData.set('mageos_draft', [settings.scope, settings.writer, base].join('.'));
            }
            clearTimeout(submitTimer);
            submitTimer = setTimeout(function () {
                submitting = false;
            }, 5000);
        }

        function leave(event) {
            if (!submitting && dirty()) {
                flush();
                event.preventDefault();
                event.returnValue = true;
            }
        }

        function flush() {
            if (!pending && JSON.stringify(snapshot().fields) !== last) {
                backup();
            }
        }

        function discardChanges() {
            if (!pending && sequence) {
                clearTimeout(timer);
                last = '[]';
                request('write', {
                    record: settings.record, signature: settings.signature,
                    writer: settings.writer, sequence: ++sequence, base: base, fields: last
                }).catch(function () {
                    // An unreachable recovery copy can still be reviewed on the next visit.
                });
            }
        }

        notice.setAttribute('role', 'status');
        notice.append(warning, extend, status, panel.toggle, retry);
        (document.getElementById('page:main-container') || trigger.parentElement).before(notice);
        session();
        if (pending) {
            recovered();
        } else {
            show('');
        }
        snapshot.subscribe(changed);
        document.addEventListener('input', track);
        document.addEventListener('change', commit);
        document.addEventListener('focusout', commit);
        document.addEventListener('formdata', submit, true);
        window.addEventListener('beforeunload', leave);
        window.addEventListener('pagehide', flush);
        editor.onDispose(function (discard) {
            disposed = true;
            if (discard) {
                discardChanges();
            }
            clearTimeout(timer);
            clearTimeout(sessionTimer);
            clearTimeout(submitTimer);
            document.removeEventListener('input', track);
            document.removeEventListener('change', commit);
            document.removeEventListener('focusout', commit);
            document.removeEventListener('formdata', submit, true);
            window.removeEventListener('beforeunload', leave);
            window.removeEventListener('pagehide', flush);
            snapshot.dispose();
            if (content) {
                content.dispose();
            }
            entries.dispose();
            notice.remove();
        });
    }

    return lifecycle.hook(function (config, trigger, editor) {
        if (window.HTMLDialogElement && config.draft && config.draft.url) {
            registry.get(editor.form, function (form) {
                if (editor.active()) {
                    bind(form, trigger, config.draft, editor);
                }
            });
        }
    });
});
