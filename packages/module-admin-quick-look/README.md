# MageOS_AdminQuickLook

Use the eye button to preview a record without leaving its grid. **Save and Next** advances to the next record on the current page. **Open full record** uses the grid’s original destination and lets Grids restore your position on return.

| Listing | Supported actions |
| --- | --- |
| Products | Edit name, visibility, status, eligible base prices and direct category assignments. |
| CMS pages and blocks | Edit title and enabled status through Magento’s inline editing endpoints. |
| Customers, orders, invoices, shipments and credit memos | Review visible details and open the full record. |

In the product grid, focus an editable cell and use the arrow keys to move. Press Enter or F2 to edit, Shift+Enter to keep editing, or Escape to cancel. Check the scope beside the field before saving. Category assignments apply across store views. The category picker requires category access and loads assignments on demand.

In the category picker, press **Escape** to clear the current search and review pending assignments. With the search box empty, **Escape** closes Quick Look. If there are unsaved edits, you can cancel the discard prompt and keep working.

Quick Look adds cell editing to standard product columns. When an extension supplies a custom column or cell template, its renderer stays in place. Use the eye button to open the row preview and edit supported fields there.

If another editor changes the same product field while you save, Quick Look keeps your proposed changes open and asks you to refresh. Copy any text you want to keep before refreshing.

CMS page and block edits check the title or enabled status you changed. If someone else saved a different value first, Save and Next stays on the current record with your proposed edits intact. Copy your changes before refreshing the grid. Reload open grids after deploying the updated JavaScript.

## Install Quick Look independently

Copy the four directories from the same checkout. Admin Catalog is a shared module without a user interface.

| Source | Destination |
| --- | --- |
| `packages/module-admin-catalog` | `app/code/MageOS/AdminCatalog` |
| `packages/module-admin-experience-core` | `app/code/MageOS/AdminExperienceCore` |
| `packages/module-admin-grids` | `app/code/MageOS/AdminGrids` |
| `packages/module-admin-quick-look` | `app/code/MageOS/AdminQuickLook` |

From the application root, run

```sh
bin/magento module:enable MageOS_AdminCatalog MageOS_AdminExperienceCore MageOS_AdminGrids MageOS_AdminQuickLook
bin/magento setup:upgrade
bin/magento cache:clean
```

Rebuild generated code and admin static content for your deployment. Reload open admin tabs to refresh signed URLs.

## Integration and removal

Quick Look extends the Grids actions column. The product editor uses `adminquicklook/product/quickEdit`, `adminquicklook/product/categories` and `adminquicklook/category/search`. Product saves notify Core so Navigation can update Recently edited when enabled. Bulk Edit independently provides product mass actions.

Save open work before running `bin/magento module:disable MageOS_AdminQuickLook`. Refresh caches and generated assets. The eye buttons and product cell editors disappear. Pinning, filtering, normal record links and bulk actions from Bulk Edit remain available.

## Verify

Check that **Cancel** in the cell editor and **Open full record** in Quick Look remain readable on hover and show a focus ring with the keyboard. Test Save and Next on two products, reopen the first and confirm its values. Check a stale edit, a store-specific price, an account without category access, a CMS title edit and a read-only customer preview. Repeat with Bulk Edit absent. Then disable Quick Look and verify that native row navigation and both bulk previews work with Bulk Edit enabled.
