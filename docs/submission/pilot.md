# Include Admin Experience navigation, forms, categories and grids in Mage-OS Community Edition

## Description

A merchandiser comparing two categories called “Sale” can check each parent path, switch editors in the same tab and jump to the right field. When reviewing products, they can open a record from a filtered grid and return to the same row. The pilot preserves Magento’s save actions and permissions.

Request five first-party module packages in `mage-os/product-community-edition`.

| Package | What it provides |
| --- | --- |
| `mage-os/module-admin-experience-core` | Per-admin preference scope, editor lifecycle and successful-save notifications |
| `mage-os/module-admin-navigation` | Go to, menu favorites and [recently edited records](../screenshots/recently-edited.png) |
| `mage-os/module-admin-forms` | [Find a field](../screenshots/find-a-field.png), favorites, [error navigation](../screenshots/product-error-navigation.png), section layout, unsaved changes and undo |
| `mage-os/module-admin-categories` | [Same-tab category switching](../screenshots/category-switch.png), search by name or ID, history, unsaved edit warnings and deferred product loading |
| `mage-os/module-admin-grids` | [Filter shortcuts](../screenshots/filter-shortcuts.png), column pinning, keyboard navigation and row restoration |

Composer installs `mage-os/admin-catalog` through Categories. This PHP library needs no module enable step. The pilot excludes Quick Look, Bulk Edit and Drafts, so it adds no product cell editing, bulk preview actions or recovery storage. No upstream-derived source files change.

## Release note

Admins can search the menu, reopen recently saved records and jump to fields or validation errors on product, category, customer, CMS page and CMS block forms. Use Ctrl+K or Command+K for the menu and Alt+Shift+F or Option+Shift+F for field search. Search categories by name or ID, check the parent path and switch in the same tab. In supported grids, find filters, pin a column and return to the row you opened.

## Deployment impact

The pilot adds admin assets and module configuration without new tables. Navigation keeps up to ten distinct saved record identifiers with type and store context in the admin session. Favorites and layout preferences use browser storage scoped to the admin. Grid return positions expire after 30 minutes in tab storage. Review custom headers, form components, category trees, grid templates and keyboard shortcuts in third-party themes. Confirm the enablement policy for new installations and upgrades before release.

## Verification

| Environment | Evidence |
| --- | --- |
| Mage-OS source `f1456382a38d222e91c43778f71b2fe5a26fbc81`, PHP 8.4, Chromium | Local suite passed 183 PHP tests, 133 browser specs and 48 XML schema checks. |
| Composer 2, preview version 1.0.0 | Twelve local source selections resolved. Pilot and full suite installed from ZIPs against synthetic platform versions. All nine archives passed checksum verification. |
| Disposable Mage-OS source checkout with pilot ZIPs | The lockfile included exactly five pilot modules and Admin Catalog from the suite. All five modules were enabled and dependency injection compilation passed. |
| Release candidate | Verify the generated distribution with this exact selection on both backend themes. Repeat accessibility, permission and rollback checks and [measure tasks T1–T4](../rfc/benchmark-plan.md). |

## Manual review

1. Install [the pilot archives](../packaging.md#try-the-pilot). Verify the lockfile includes only the five modules above and Admin Catalog from this suite. Check for a single Go to button and a single form toolbar.
2. Sign in with a limited role. Search for an allowed menu entry and a forbidden one. Verify only the allowed destination appears. Star it, reload, then check that a different administrator has separate preferences.
3. On a product, search for `meta_title` and select the result. Verify the section opens and the input receives focus. Favorite the field with the keyboard. Change two fields, undo one and check the other remains dirty.
4. Trigger two validation errors. Navigate to each, correct them and save. Confirm the recent list includes the saved record once. Revoke access and confirm the record is unavailable.
5. Repeat field discovery in a category, customer, CMS page and block. Check the network log for unexpected draft requests. Disable Navigation and confirm field favorites still work.
6. Search for two categories with the same name under different parents. Switch between them and use Back and Forward. Verify the tree, editor, store and URL agree. Cancel a switch with unsaved changes and confirm the edit survives. Open **Products in Category** to load assignments.
7. Filter the product grid, pin a column and open a native Edit link on page two. Return to the grid and check the filter, page, row and focus. Verify that Quick Look and Bulk Edit controls are absent.
8. Disable Categories, Grids and Forms before Core. Rebuild assets and verify native category switching, grid actions and editing.

## Related materials

[Distribution patch](community-edition.patch) · [Package boundaries](../rfc/architecture.md) · [Workflow screenshots](../rfc/feature-inventory.md) · [Rollout and rollback](../rfc/release-plan.md)
