# MageOS_AdminBulkEdit

In **Catalog → Products**, select up to 200 products across pages. Choose **Actions → Bulk edit with preview** to change status, visibility or a fixed base price. Choose **Actions → Edit categories** to add or remove direct assignments. Review the scope and proposed changes, uncheck any rows you want to skip and choose **Apply**. Cancel keeps the grid selection.

With focus on **Actions**, press Enter to open the menu. Tab or use the arrow keys to reach the available Bulk Edit commands. Press Enter or Space to activate one. Escape closes the menu or dialog and returns focus to **Actions**. When searching for categories, press Escape once to clear the search and again to close the dialog. This also works while the search box has focus in WebKit.

The server resolves active filters and exclusions, checks permissions and rechecks the selection before writing. Previews expire after 15 minutes and are single use. Review each row in the result before retrying a partial update. Product and mass attribute update permissions are required. Category editing and the category picker also require category access.

The preview actions appear on the standard product mass-action menu. A replacement menu keeps its own actions. If the preview commands are missing, check both the admin role and the grid’s mass-action component.

If a checked product changes while the update is waiting to save, Bulk Edit stops the entire batch. Create a fresh preview and review the changed values before applying again.

## Install independently

Copy these directories from one revision. Admin Catalog is a shared module without a user interface.

| Source | Destination |
| --- | --- |
| `packages/module-admin-catalog` | `app/code/MageOS/AdminCatalog` |
| `packages/module-admin-experience-core` | `app/code/MageOS/AdminExperienceCore` |
| `packages/module-admin-grids` | `app/code/MageOS/AdminGrids` |
| `packages/module-admin-bulk-edit` | `app/code/MageOS/AdminBulkEdit` |

From the application root, run

```sh
bin/magento module:enable MageOS_AdminCatalog MageOS_AdminExperienceCore MageOS_AdminGrids MageOS_AdminBulkEdit
bin/magento setup:upgrade
bin/magento cache:clean
```

Refresh generated code and admin static content for your deployment. Reload open admin tabs and create new previews after upgrading. The signed routes are `adminbulkedit/product/bulkEdit`, `adminbulkedit/product/bulkCategories` and `adminbulkedit/category/search`.

## Verify and disable

Test both previews with Quick Look and the category switcher absent. On a partially assigned category, use **Remove from all** and **Undo**. Verify that focus stays on the same row. Check a selection with exclusions and verify that a changed value blocks stale updates. Run `bin/magento module:disable MageOS_AdminBulkEdit` and refresh caches and assets. The two extra actions disappear. Native mass actions and any separately installed Quick Look tools remain available.
