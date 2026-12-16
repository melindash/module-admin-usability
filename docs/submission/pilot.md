# Include Admin Experience navigation and form tools in Mage-OS Community Edition

## Description

Admins often know the field they want to edit but must first navigate a long menu and several collapsed sections. This pilot adds a searchable admin menu, recent edits and field navigation to the existing editors. It keeps the native save flow and permissions.

Request three first-party Composer dependencies in `mage-os/product-community-edition`.

| Package | What it provides |
| --- | --- |
| `mage-os/module-admin-experience-core` | Per-admin preference scope, editor lifecycle and successful-save notifications |
| `mage-os/module-admin-navigation` | Go to, menu favorites and [recently edited records](../screenshots/recently-edited.png) |
| `mage-os/module-admin-forms` | [Find a field](../screenshots/find-a-field.png), favorites, [error navigation](../screenshots/product-error-navigation.png), section layout, unsaved changes and undo |

Forms includes layout and undo in the current implementation. Navigation and Forms can each run with Core alone. The pilot leaves out draft storage, category switching, grid enhancements, single and bulk editing shortcuts and the catalog library. No upstream-derived source files change.

## Release note

Admins can search the menu, reopen recently saved records and jump to fields or validation errors on product, category, customer, CMS page and CMS block forms. Use Ctrl+K or Command+K for the menu and Alt+Shift+F or Option+Shift+F for field search.

## Deployment impact

The pilot adds admin assets and module configuration without new tables. Navigation keeps up to ten distinct saved record identifiers with type and store context in the admin session. Favorites and layout preferences use browser storage scoped to the admin. Review header overrides, custom form components and keyboard shortcuts in third-party themes. Confirm the enablement policy for new installations and upgrades before release.

## Verification

| Environment | Evidence |
| --- | --- |
| Mage-OS source `f1456382a38d222e91c43778f71b2fe5a26fbc81`, PHP 8.4, Chromium | Local suite passed 153 PHP tests, 108 browser specs and 45 XML schema checks. |
| Composer 2, preview version 1.0.0 | Eleven local source selections resolved. Pilot and full suite installed from ZIPs against synthetic platform versions. Repeated builds produced identical ZIP hashes. |
| Disposable Mage-OS source checkout with pilot ZIPs | All three modules enabled and DI compiled. Backend static assets deployed for `en_US` with a test store database. |
| Release candidate | Still needed are a generated distribution install, M137 and accessibility checks, an independent permission and rollback trial and [measured workflow results](../rfc/benchmark-plan.md). |

## Manual review

1. Install [the pilot archives](../packaging.md#try-the-pilot). Verify the lockfile includes only the three pilot packages from this suite. Check for a single Go to button and a single form toolbar.
2. Sign in with a limited role. Search for an allowed menu entry and a forbidden one. Verify only the allowed destination appears. Star it, reload, then check that a different administrator has separate preferences.
3. On a product, search for `meta_title` and select the result. Verify the section opens and the input receives focus. Favorite the field with the keyboard. Change two fields, undo one and check the other remains dirty.
4. Trigger two validation errors. Navigate to each, correct them and save. Confirm the recent list includes the saved record once. Revoke access and confirm the record is unavailable.
5. Repeat field discovery in a category, customer, CMS page and block. Check the network log for unexpected draft requests. Disable Navigation and confirm field favorites still work. Disable Forms and Core, rebuild assets and verify native editing.

## Related materials

[Distribution patch](community-edition.patch) · [Package boundaries](../rfc/architecture.md) · [Workflow screenshots](../rfc/feature-inventory.md) · [Rollout and rollback](../rfc/release-plan.md)
