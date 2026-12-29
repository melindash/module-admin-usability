# MageOS_AdminCategories

Find a category by name or ID, check its parent path and switch editors in the same tab. The tree, search results and recent links all use the selected store view. Browser Back and Forward follow category changes. The editor asks before discarding unsaved changes. Opening **Products in Category** loads the assignment grid on demand.

The Page Builder preview loads when you open its section. Once a Page Builder stage has started, the next switch uses a full page load in the same tab so the browser can release the stage and its document-wide listeners. The unsaved changes check still runs first.

## Install independently

Copy these directories from one revision. Admin Catalog is a shared module without a user interface. Categories works without Grids, Forms, Drafts or either product editing module.

| Source | Destination |
| --- | --- |
| `packages/module-admin-catalog` | `app/code/MageOS/AdminCatalog` |
| `packages/module-admin-experience-core` | `app/code/MageOS/AdminExperienceCore` |
| `packages/module-admin-categories` | `app/code/MageOS/AdminCategories` |

From the application root, run

```sh
bin/magento module:enable MageOS_AdminCatalog MageOS_AdminExperienceCore MageOS_AdminCategories
bin/magento setup:upgrade
bin/magento cache:clean
```

Refresh generated code and admin static content for your deployment. Reload admin tabs so they use the signed routes.

## Integration and verification

The category switcher uses `admincategories/category/search`. Editor replacements use Magento’s category edit URL with the `X-Category-Editor` request header. The standard assignment block uses `admincategories/category/products`. Custom assignment templates retain their own behavior. The admin session stores up to four recent editor IDs per store view.

Search for two categories with similar names and check the parent paths. Edit a value and cancel a switch to confirm your work stays in the editor. Switch categories, use Back and follow a recent link. Verify the assignment grid loads only when opened. With Forms and Drafts enabled, confirm that switching leaves one toolbar and one recovery notice.

To restore standard category navigation, save open work, run `bin/magento module:disable MageOS_AdminCategories`, refresh caches and rebuild assets. Keep `MageOS_AdminCatalog` enabled while Quick Look or Bulk Edit still uses it.
