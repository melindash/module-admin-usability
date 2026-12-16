# MageOS_AdminNavigation

Use **Go to** in the admin header or press **Ctrl+K** (**Command+K** on Mac). Search by page name or menu path, star a result, or switch to **Recently edited**. Use the up and down arrows to move through results, Enter to open and Escape to close.

## Install

Navigation requires `MageOS_AdminExperienceCore` and the standard Magento backend, catalog, CMS, customer and store modules. It runs independently of `MageOS_AdminUsability`. To install just navigation from this checkout, copy the two package directories into the following locations.

| Source | Destination |
| --- | --- |
| `packages/module-admin-experience-core` | `app/code/MageOS/AdminExperienceCore` |
| `packages/module-admin-navigation` | `app/code/MageOS/AdminNavigation` |

From the application root, run

```sh
bin/magento module:enable MageOS_AdminExperienceCore MageOS_AdminNavigation
bin/magento setup:upgrade
bin/magento cache:clean
```

Refresh generated code and admin static content for your deployment. To remove the header shortcut, recent edits endpoint and history listener, run `bin/magento module:disable MageOS_AdminNavigation` and refresh caches and generated assets. Keep Core enabled while other features use it.

## Data and permissions

- Menu search uses accessible links in the rendered admin menu. Favorites store only menu identifiers in this browser under the existing per-admin key. Blocked storage limits changes to the current page.
- Core sends successful single-record saves to the Navigation listener. The admin session keeps the ten most recent distinct record identifiers with their type and store view. Reopening a record or running a bulk update leaves this list unchanged.
- The dialog requests `adminnavigation/recent/index` on demand. The controller checks the admin session. Link generation checks current permissions before loading each record and skips missing records and unavailable store views. The response contains current titles and signed edit URLs. Customer results omit email addresses.
- Product cell and CMS Quick Look saves appear when Quick Look is enabled. Admin Usability provides category switching and bulk edits. Forms owns field favorites and Drafts adds recovery.

## Verify

Test a full customer save with only Core and Navigation enabled. Confirm that the entry reopens the saved customer and that an admin without customer access cannot resolve it. Install Admin Catalog and enable Grids and Quick Look to test grid edits, then enable Forms and Drafts. Disable Navigation and verify that field favorites and recovery still work.
