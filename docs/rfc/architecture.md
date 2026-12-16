# Technical architecture

## One project, eight modules

**Proposed dependency graph.** Arrows run from a prerequisite to the module that needs it. The teal dots identify three consumers of a shared PHP library. Core, Navigation, Forms, Drafts, Grids and Quick Look are separate modules. The remaining Admin Usability package requires Core, Grids and the catalog library until Categories and Bulk Edit are extracted. The remaining package names are provisional.

![Core supports Navigation, Forms, Grids and Categories. Drafts needs Forms. Quick Look and Bulk Edit each need Grids. Categories, Quick Look and Bulk Edit share catalog services.](dependencies.svg)

| Proposed Magento module | Owns | Requires within the suite |
| --- | --- | --- |
| `MageOS_AdminExperienceCore` | Admin context, UI helpers, preference keys and lifecycle notifications | None |
| `MageOS_AdminNavigation` | Header, menu search, favorites and recent saves | Core |
| `MageOS_AdminForms` | Field discovery, reveal, validation, layout and undo | Core |
| `MageOS_AdminGrids` | Grid mixins, pinning, filters, return position and keyboard movement | Core |
| `MageOS_AdminCategories` | Editor fragments, search UI, history and deferred product list | Core + catalog library |
| `MageOS_AdminQuickLook` | Record preview, single edits, product cells and Save and Next | Core + Grids + catalog library |
| `MageOS_AdminBulkEdit` | Selection, permission checks, previews and apply endpoints | Grids + catalog library |
| `MageOS_AdminDrafts` | Leave warnings, recovery, expiry notice and CMS adapters | Core + Forms |

The [Admin Catalog library](../../packages/admin-catalog/README.md) provides PHP services for category lookup, assignment validation and product scope. It registers no Magento module, routes, UI or observers. This keeps the category switcher optional for merchants who use product editing.

## Where the current code needs to change

The [reference tree](https://github.com/melindash/module-admin-usability/tree/f6f3cf8fec689906bdfc0a172136451e6d9dc95a) registers one module. Folder moves alone would leave runtime dependencies on disabled features. These checks track the extraction of each dependency from that revision.

| Reference coupling | Boundary and acceptance test |
| --- | --- |
| `personal-list.js` reads the user ID from the menu shortcuts element. | Extracted into Core. Keep existing per-admin keys. Remove the menu block and verify favorites survive reload without crossing accounts. |
| `FindFieldButton.php` loads draft metadata. `form/editor.js` imports the draft code. | Forms owns the toolbar and uses the Core lifecycle. A Drafts plugin adds recovery settings and a second initializer. With Drafts absent, check all five editors for field search and zero draft requests or imports. |
| `RememberEdit.php` both records history and clears recovery copies. Product QuickEdit calls RecentEdits. | Navigation owns history. Core notifies history and recovery independently. Verify that failed saves preserve drafts and inline saves never clear them. Test each listener alone. |
| `category-editor.js` cleans the finder button and signals draft discard. | The switcher now disposes registered toolbar contributors after validating the response. Check that a cancelled switch or failed fetch preserves the editor. |
| `grid/columns/quick-look.js` owns pinning, bulk callbacks and keyboard movement. `return-position.js` looks for the eye button. | Grids owns the actions column, row identity and keyboard movement. Restore focus to the native link or menu when the preview button is absent. Quick Look supplies edit commands and an optional row template. The mass-action menu owns bulk callbacks. Test each workflow with the other removed. |
| Category search and assignment code serves three workflows. | Admin Catalog owns shared rules. Quick Look and Admin Usability own their endpoints and access checks. Grids supplies the category picker search helper. Test Quick Look without Admin Usability and bulk edits without Quick Look. |
| `cms-content.js` imports Page Builder modules on demand. | Keep the adapter in Drafts and load it only when supported. Test CMS with Page Builder absent, active and configured for delayed initialization. |

**Dependency rule.** Composer declares required packages. Magento module sequence orders configuration where needed. A missing optional module must never leave a required PHP constructor argument, layout reference, JavaScript import, CSS variable, route or action behind.

## Contracts, data and failure behavior

### Proposed runtime contracts

**Opening an editor.** The owner supplies an editor type, record and scope, plus a disposal handle. Consumers attach once. A category replacement validates the target before discarding the old instance. On interruption, retain the last usable form or offer the native edit link.

**Saving a record.** Native committed-save events and successful shortcut saves feed a single notification per operation. Include type, ID, store and an optional opaque draft receipt. Exclude labels, field values and customer details. A history or cache failure must leave a successful write successful. Bulk actions do not populate individual recent edits.

**Changing data.** Apply Magento authorization on each endpoint. Validate form keys for writes, store scope, original values and locks on the server. Recheck bulk selections when applying a preview. Report partial outcomes explicitly. Never assume several writes are atomic.

### Current state and proposed controls

| Location | Reference behavior | Before distribution |
| --- | --- | --- |
| Browser | IDs for favorite items and layout choices. Grid return uses session storage for up to 30 minutes. | Preserve preference keys or migrate once. Scope return state to the signed-in admin. Test blocked storage and shared browsers. |
| Grid bookmarks and admin session | Grid view settings, ten recent edit IDs and single-use preview state. | Recheck permissions when resolving links and applying changes. Do not expose a previous user's state. |
| Server cache | Encrypted drafts per admin, editor, record and store. New forms include creation context. Maximum lifetime is 24 hours. | Require explicit opt-in, review cache isolation and deletion, document eviction and keep payloads out of logs. Decide separately on customer data. |
| Magento records | Normal saves and permitted shortcuts can persist changes. Restore alone edits the open form. | Preserve existing access and validation. Disable both routes and UI for a disabled write feature. Test stale scopes and simultaneous edits. |

**Conflict limit.** Recovery compares the opening values with the stored baseline and later local edits. It cannot detect every change made elsewhere after the form opened. Require an explicit review, keep conflicting fields unchecked and avoid promising collaborative locking.

[Return to the plan](README.md) · [Review the measurement plan](benchmark-plan.md)
