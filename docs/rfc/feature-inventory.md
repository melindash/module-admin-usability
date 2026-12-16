# Feature inventory

## 1 · Reach the right field

**Status key.** Every capability below exists in the [single reference module](https://github.com/melindash/module-admin-usability/tree/f6f3cf8fec689906bdfc0a172136451e6d9dc95a). The numbers indicate proposed rollout order. The limits describe the current implementation. The current checkout supports independent installation. Acceptance for distribution is still pending.

![Find a field lists matching product fields, their attribute codes and their sections.](../screenshots/find-a-field.png)

| Implemented capability | Try it | Boundary to check |
| --- | --- | --- |
| Go to and menu favorites | Press Ctrl+K or Command+K. Search and star an admin page. | Search uses accessible links in the rendered menu. |
| [Recently edited](../screenshots/recently-edited.png) | Reopen a saved product from Go to. | Ten distinct records per session. Opening a record alone does not add it. |
| [Find a field](../screenshots/find-a-field-focus.png) | Press Alt+Shift+F and enter `meta_title`. | Hidden fields and dynamic rows are excluded. Inherited values stay inherited. |
| [Favorite fields](../screenshots/product-favorite-fields.png) | Hover over a label or use keyboard focus to reveal the star. | Preferences are specific to the admin, browser and form type. |
| [Validation](../screenshots/product-error-review.png) | Attempt an invalid save and [step through errors](../screenshots/product-error-navigation.png). | Native rules determine validity. General server errors retain their usual location. |

**Form coverage.** Products, [categories](../screenshots/category-field-search.png), customers, [CMS pages](../screenshots/cms-page-field-search.png) and CMS blocks. Customer account tabs and collapsed sections are supported. Separate address dialogs keep their own controls.

## 2 · Move between categories and rows

![The category editor stays on Shoes while a search for Waterproof shows its ID and parent path.](../screenshots/category-switch.png)

| Implemented capability | Try it | Boundary to check |
| --- | --- | --- |
| Category search and recent categories | Search by name or ID, then check the parent path. | Test duplicate names and different store roots. |
| Same-tab switching | Select a result and use Back and Forward. Cancel a switch with unsaved edits. | Tree, form, URL and store scope must agree. Failed loads must preserve the active record. |
| Deferred product grid | Open Products in Category only when needed. | Product assignments must survive an unrelated category save. |
| [Filter shortcuts](../screenshots/filter-shortcuts.png) | Search for a filter or select a recent field. | Searching for a filter must leave applied values alone. |
| Pinning and row return | Pin an eligible column. Open a full record and return. | The saved view must still contain the row. The temporary position expires after 30 minutes. |
| [Keyboard navigation](../screenshots/product-keyboard-editing.png) | Use arrows, Home and End in editable product cells. | Current page only. Today editing and navigation share code. The pilot separates movement from writes. |

**Local check.** In one Chromium run, six transitions through tree clicks, search, Back and Forward produced six category editor requests and zero full-page navigations after initial load. We checked the active category ID and name each time. This establishes how switching works. A controlled timing comparison is still needed.

## 3 · Make and verify changes

![A category assignment preview shows which selected products would change before Apply.](../screenshots/bulk-category-preview.png)

| Implemented capability | Current scope and safeguards |
| --- | --- |
| [Quick Look](../screenshots/product-quick-look.png) and Save and Next | Product, CMS page and CMS block edits. Customers, orders, invoices, shipments and credit memos are read-only. CMS shortcuts cover title and enabled status. |
| Product cell editing | Visible Name, Price, Visibility and Status cells where eligible. Keep editing can save on Tab or Enter. Earlier saves survive Escape. |
| [Category assignments](../screenshots/product-categories.png) | Product and category access required. Store selection limits the tree. Assignments apply across store views. |
| [Bulk attributes](../screenshots/product-bulk-edit.png) and [bulk categories](../screenshots/bulk-category-assignments.png) | Up to 200 products. Preview one attribute or category changes, exclude rows and apply. Single-use previews expire in 15 minutes. Recheck permissions, scope and conflicts server-side. |
| [Layout](../screenshots/product-form-layout.png) and [field undo](../screenshots/product-field-undo.png) | Reorder sections, choose defaults and compact spacing. Undo resets tracked scalar values to the opening value. [Customer comparisons](../screenshots/customer-compare.png) require an explicit reveal. |

**Check scope before saving.** Name and visibility follow the store view. Status applies to a website. Price follows catalog scope. Fixed price edits cover eligible simple, virtual and downloadable products. Keep the full editor available for complex pricing.

**Other layouts.** Inspect [customer tab order](../screenshots/customer-tab-layout.png) and [CMS block field order](../screenshots/cms-block-layout.png).

## 4 · Recover interrupted work

![The CMS recovery dialog compares the current and draft content of a Page Builder block.](../screenshots/cms-draft-recovery.png)

| Implemented capability | Current behavior |
| --- | --- |
| Exit and session warnings | Warn on tracked unsaved work. Stay signed in makes an authenticated request. There is no idle polling. |
| [Selective recovery](../screenshots/draft-recovery.png) | Review changed fields after reopening. Skip changed baselines and newer local edits. Restoring updates the form. Save remains explicit. |
| CMS body recovery | Compare inert HTML and restore the whole main Content field in rich text, HTML source or Page Builder. Apply open settings and wait for rendering and backup. Uploads are excluded. |
| Private copies | Encrypted server cache, up to 24 hours. Eviction can end recovery earlier. Customer drafts cover names and email only. Review retention and access before any rollout. |

**Evidence at the reference revision.** Local runs passed 123 PHP unit tests and 96 JavaScript specs. Browser checks included recovery in all five editors, failed validation, fresh login, rich text, an 81 KB HTML draft, and restoring, editing and saving a nested Page Builder layout.

**Still unverified.** The full release matrix, merchant productivity gains, M137 compatibility, independent accessibility review and production-scale performance remain open. The screenshots use test data. They illustrate workflows rather than performance results.

[Return to the plan](README.md) · [Review the architecture](architecture.md)
