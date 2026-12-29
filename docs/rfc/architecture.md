# Technical architecture

## One project, eight modules

**Dependency graph.** Arrows run from a prerequisite to the module that needs it. The teal dots identify three consumers of a shared PHP library. Each feature has its own module.

![Core supports Navigation, Forms, Grids and Categories. Drafts needs Forms. Quick Look and Bulk Edit each need Grids. Categories, Quick Look and Bulk Edit share catalog services.](dependencies.svg)

| Magento module | Owns | Requires within the suite |
| --- | --- | --- |
| `MageOS_AdminExperienceCore` | Admin context, UI helpers, preference keys and lifecycle notifications | None |
| `MageOS_AdminNavigation` | Header, menu search, favorites and recent saves | Core |
| `MageOS_AdminForms` | Field discovery, reveal, validation, layout and undo | Core |
| `MageOS_AdminGrids` | Grid mixins, pinning, filters, return position and keyboard movement | Core |
| `MageOS_AdminCategories` | Editor fragments, search UI, history and deferred product list | Core + catalog library |
| `MageOS_AdminQuickLook` | Record preview, single edits, product cells and Save and Next | Core + Grids + catalog library |
| `MageOS_AdminBulkEdit` | Selection, permission checks, previews and apply endpoints | Core + Grids + catalog library |
| `MageOS_AdminDrafts` | Leave warnings, recovery, expiry notice and CMS adapters | Core + Forms |

The [Admin Catalog library](../../packages/admin-catalog/README.md) provides PHP services for category lookup, assignment validation and product scope. It registers no Magento module, routes, UI or observers. This keeps the category switcher optional for merchants who use product editing.

## How to verify module independence

| Workflow | Boundary and acceptance test |
| --- | --- |
| Browser preferences | Core supplies the per-admin scope. Remove the menu block and verify field favorites survive reload without crossing accounts. |
| Field search | Forms owns the toolbar. Drafts adds recovery settings and an initializer. With Drafts absent, check all five editors for field search and zero draft requests or imports. |
| Save notifications | Navigation owns history. Core notifies history and recovery independently. Verify that failed saves preserve drafts and inline saves never clear them. Test each listener alone. |
| Category editor lifecycle | The switcher disposes registered toolbar contributors after validating the response. Check that a cancelled switch or failed fetch preserves the editor. |
| Grid actions | Grids owns the actions column, row identity and keyboard movement. Restore focus to the native link or menu when Quick Look is absent. Check that Bulk Edit remains available independently. |
| Category search and assignment code serves three workflows. | Admin Catalog owns shared rules. Quick Look, Bulk Edit and Categories own their endpoints and access checks. Grids supplies the category picker search helper. Test Quick Look without Bulk Edit and bulk edits without Quick Look. |
| `cms-content.js` imports Page Builder modules on demand. | Keep the adapter in Drafts and load it only when supported. Test CMS with Page Builder absent, active and configured for delayed initialization. |

**Dependency rule.** Composer declares required packages. Magento module sequence orders configuration where needed. A missing optional module must never leave a required PHP constructor argument, layout reference, JavaScript import, CSS variable, route or action behind.

## Contracts, data and failure behavior

### Proposed runtime contracts

**Opening an editor.** The owner supplies an editor type, record and scope, plus a disposal handle. Consumers attach once. A category replacement validates the target before discarding the old instance. On interruption, retain the last usable form or offer the native edit link.

**Saving a record.** Native committed-save events and successful shortcut saves feed a single notification per operation. Include type, ID, store and an optional opaque draft receipt. Exclude labels, field values and customer details. A history or storage failure must leave a successful write successful. Bulk actions do not populate individual recent edits.

**Changing data.** Apply Magento authorization on each endpoint. Validate form keys for writes, store scope, original values and locks on the server. Recheck bulk selections when applying a preview. Report partial outcomes explicitly. Never assume several writes are atomic.

### Current state and proposed controls

| Location | Reference behavior | Before distribution |
| --- | --- | --- |
| Browser | IDs for favorite items and layout choices. Grid return stores the admin ID and row position in session storage for up to 30 minutes. | Preserve preference keys or migrate once. Scope return state to the signed-in admin. Test blocked storage and shared browsers. |
| Grid bookmarks and admin session | Grid view settings, ten recent edit IDs and single-use preview state. | Recheck permissions when resolving links and applying changes. Do not expose a previous user's state. |
| Database table `mageos_admin_draft` | Encrypted drafts per admin, editor, record and store. New forms include creation context. Maximum lifetime is 24 hours. | Require explicit opt-in, review access and deletion, document drafts in database dumps and keep payloads out of logs. Decide separately on customer data. |
| Magento records | Normal saves and permitted shortcuts can persist changes. Restore alone edits the open form. | Preserve existing access and validation. Disable both routes and UI for a disabled write feature. Test stale scopes and simultaneous edits. |

**Conflict limit.** Recovery compares the opening values with the stored baseline and later local edits. It cannot detect every change made elsewhere after the form opened. Require an explicit review, keep conflicting fields unchecked and avoid promising collaborative locking.

[Return to the plan](README.md) · [Review the measurement plan](benchmark-plan.md)
