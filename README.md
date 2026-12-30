# Mage-OS Admin Experience

Choose the admin tools you need. Navigation, Forms and Grids each work with Admin Experience Core alone. Add Drafts to Forms for recovery copies. With Grids installed, choose Quick Look for single-record edits, Bulk Edit for product batches, or both. Categories provides same-tab editing independently of Grids. All modules use the bundled backend theme and existing Magento permissions. Drafts adds one database table. The modules add no storefront components.

| Module | Features | Directory |
| --- | --- | --- |
| [`MageOS_AdminExperienceCore`](packages/module-admin-experience-core/README.md) | Shared preferences, editor lifecycle and save notifications | `packages/module-admin-experience-core` |
| [`MageOS_AdminNavigation`](packages/module-admin-navigation/README.md) | Go to, menu favorites and recently edited records | `packages/module-admin-navigation` |
| [`MageOS_AdminForms`](packages/module-admin-forms/README.md) | Find a field, field favorites, layout, undo and validation navigation | `packages/module-admin-forms` |
| [`MageOS_AdminDrafts`](packages/module-admin-drafts/README.md) | Optional encrypted recovery for Forms, including CMS content | `packages/module-admin-drafts` |
| [`MageOS_AdminGrids`](packages/module-admin-grids/README.md) | Pinning, filter shortcuts, keyboard movement and row restoration | `packages/module-admin-grids` |
| [`MageOS_AdminQuickLook`](packages/module-admin-quick-look/README.md) | Record previews, single-record edits, product cells and Save and Next | `packages/module-admin-quick-look` |
| [`MageOS_AdminBulkEdit`](packages/module-admin-bulk-edit/README.md) | Bulk product attribute and category updates with previews | `packages/module-admin-bulk-edit` |
| [`MageOS_AdminCategories`](packages/module-admin-categories/README.md) | Category switching and deferred product loading | `packages/module-admin-categories` |

Quick Look, Bulk Edit and Categories require [`MageOS_AdminCatalog`](packages/module-admin-catalog/README.md). This shared module provides category lookup, assignment validation and product pricing and status scope. It has no user interface.

See the [Community Edition pilot](docs/submission/pilot.md), [verification results](docs/submission/verification.md) and [package changelog](CHANGELOG.md). The packages are available for local testing. Distribution inclusion is proposed.

## Install

The commands below install all eight feature modules and the shared Admin Catalog module. For the initial Community Edition pilot, install Core, Navigation, Forms, Categories and Grids with Admin Catalog. Enable only those modules. Leave out Quick Look, Bulk Edit and Drafts. For smaller installations, see the [Forms guide](packages/module-admin-forms/README.md) or [Quick Look guide](packages/module-admin-quick-look/README.md).

**Manual install.** Copy each directory into its own module root under `app/code/MageOS/`. Use the module name without the `MageOS_` prefix as the directory name, for example `app/code/MageOS/AdminForms`. For Quick Look, Bulk Edit or Categories, copy `packages/module-admin-catalog` to `app/code/MageOS/AdminCatalog`. Copy only the selected package directories.

**Composer archive install.** For a clean staging trial, [build a local Composer repository](docs/packaging.md) and install the pilot from its ZIP files.

**Composer development install.** Until the packages are separately published, use path repositories pointing to the same checkout of `main`. A single root VCS entry cannot resolve the nested packages. For a checkout next to the application, run these commands from the application root.

```sh
composer config repositories.admin-core path ../module-admin-usability/packages/module-admin-experience-core
composer config repositories.admin-navigation path ../module-admin-usability/packages/module-admin-navigation
composer config repositories.admin-forms path ../module-admin-usability/packages/module-admin-forms
composer config repositories.admin-drafts path ../module-admin-usability/packages/module-admin-drafts
composer config repositories.admin-grids path ../module-admin-usability/packages/module-admin-grids
composer config repositories.admin-catalog path ../module-admin-usability/packages/module-admin-catalog
composer config repositories.admin-quick-look path ../module-admin-usability/packages/module-admin-quick-look
composer config repositories.admin-bulk-edit path ../module-admin-usability/packages/module-admin-bulk-edit
composer config repositories.admin-categories path ../module-admin-usability/packages/module-admin-categories
composer require 'mage-os/module-admin-experience-core:^1.0@dev' \
    'mage-os/module-admin-forms:^1.0@dev' 'mage-os/module-admin-drafts:dev-main' \
    'mage-os/module-admin-grids:^1.0@dev' 'mage-os/module-admin-navigation:dev-main' \
    'mage-os/module-admin-catalog:^1.0@dev' 'mage-os/module-admin-quick-look:dev-main' \
    'mage-os/module-admin-bulk-edit:dev-main' 'mage-os/module-admin-categories:dev-main'
```

For either method, enable the selected modules from the application root.

```sh
bin/magento module:enable MageOS_AdminExperienceCore MageOS_AdminNavigation \
    MageOS_AdminForms MageOS_AdminDrafts MageOS_AdminGrids MageOS_AdminQuickLook \
    MageOS_AdminBulkEdit MageOS_AdminCategories MageOS_AdminCatalog
bin/magento setup:upgrade
bin/magento cache:clean
```

Earlier checkouts provided Admin Catalog as the library `mage-os/admin-catalog` in `packages/admin-catalog`. Remove that requirement and repository path before updating.

For production deployments, compile dependencies and deploy admin static content for your locales using your normal deployment process. Reload any open admin tabs.

Category search in Categories, Quick Look and Bulk Edit sends the search text and store view in a POST body with the admin form key. Deploy the matching Grids assets with the product pickers. Exclude admin request bodies from proxy and application logs.

## Use

- With Navigation enabled, press Ctrl+K or Command+K to search accessible menu entries and mark favorites.
- With Forms enabled, press Alt+Shift+F or Option+Shift+F to find a field. Add Drafts to recover interrupted edits.
- With Grids enabled, pin a column, search the filters and use **↑** or **↓** on Edit, View or Select to move between rows. See the [Grids guide](packages/module-admin-grids/README.md) for supported listings and shortcuts.
- With Bulk Edit enabled, preview bulk product changes or update categories for a selection of products.
- With Categories enabled, search by name or ID, revisit recent categories and switch editors in the same tab. Open **Products in Category** to load assignments. The editor asks before discarding unsaved changes.
- With Quick Look enabled, click Name, Price, Visibility or Status in Products to edit a cell. You can also use the keyboard to move between and edit products on the current page.
- Open Quick Look with the eye icon. Products, CMS pages and CMS blocks support focused edits and Save and Next on the current page. Customers, orders, invoices, shipments and credit memos are read-only in Quick Look.

### Return to a recent edit with Admin Navigation

Open **Go to** (Ctrl+K or Command+K) and choose **Recently edited**. Search by name, title, ID, SKU, identifier or store view and press Enter to reopen the first match in this tab. **Admin pages** returns to menu search.

![Recently edited in Go to lists a product, a CMS block and a CMS page with their identifiers.](docs/screenshots/recently-edited.png)

The list remembers up to ten distinct saved products, categories, customers, CMS pages and CMS blocks during this admin session, including product cell edits and Quick Look saves. Opening a record or running a bulk product update does not add it. Repeated saves move a record to the top with its latest store view. Titles, permissions and edit links are resolved when you request the list. For customers, the list shows the current name and ID only if you have permission to manage customers. It omits email addresses.

### Form tools

`MageOS_AdminForms` adds **Find a field**, **★** favorites, **Layout**, unsaved changes with per-field undo and validation navigation to the following editors. Preferences are separate for each type of form. Undo works within the current form even when recovery is disabled.

| Editor | Try this | Layout options |
| --- | --- | --- |
| Products | Find Special Price inside Advanced Pricing. | Reorder sections and choose which ones open. |
| Categories | Find Meta Title, then switch categories and jump to the same favorite. | Reorder sections and choose which ones open. |
| Customers | Find Email from Customer View to open Account Information. | Reorder the sidebar tabs and choose a starting tab. |
| CMS pages | Search for Content to focus the editor, or URL Key to open SEO. | Reorder sections and choose which ones open. |
| CMS blocks | Jump to Identifier or Content. | Reorder the standard fields above the content editor. |

The customer tools sit below the account actions. Separate address dialogs, embedded grids and tabs supplied as HTML keep their native controls. On CMS forms, use **Find a field** to open Content. Its editor handles undo, and the optional [Drafts module](#recover-cms-content) can back up the content itself.

### Find a field

Choose **Find a field** in the toolbar or press **Alt+Shift+F** (**Option+Shift+F** on Mac). Magento's **/** shortcut still opens global search.

Search by field label, attribute code or section. For example, try `meta_title`, `SEO title` or `special price`. The section and code beside each result help distinguish similar labels. Click a result or use **↑** and **↓** followed by **Enter**. **Escape** closes the finder.

The finder opens the relevant section or tab, scrolls to the field and briefly highlights it. It can also open Advanced Pricing and Advanced Inventory when those controls are available. Read-only fields keep their current settings. For an inherited value, review the override control before deciding whether to change it.

<details>
<summary>See how to find and open Meta Title</summary>

![Searching for “meta” in Find a field highlights Meta Title and shows its attribute code and section.](docs/screenshots/find-a-field.png)

![The finder expands Search Engine Optimization and focuses the Meta Title input.](docs/screenshots/find-a-field-focus.png)

</details>

Search runs locally against the current form each time you open the finder. It covers labeled Magento UI fields, including collapsed sections. Hidden fields, dynamic table rows and unrelated dialogs are excluded. Custom editors that render their own controls may need an integration.

<details>
<summary>See field search in Categories and CMS pages</summary>

![Find a field shows Meta Title inside the current category’s Search Engine Optimization section.](docs/screenshots/category-field-search.png)

![Meta Title in the CMS page field finder with the section name and attribute code.](docs/screenshots/cms-page-field-search.png)

</details>

### Favorite fields

Hover over a field label or press Tab to focus its star. On touch devices, the stars stay visible. Select the star to add or remove a favorite. You can also star the selected result in **Find a field**, including fields without a standard label.

Open **★** on the form toolbar to jump to a favorite, move it up or down, or remove it. Unavailable fields stay in your saved order until they appear on the form again.

![The Favorite fields menu lists Meta Title and Product Name with arrows to reorder them and stars to remove them.](docs/screenshots/product-favorite-fields.png)

Favorites are saved per admin in this browser. Only field identifiers are stored. If browser storage is blocked, changes last until reload.

### Personalize the form

Open **Layout** and use the arrows to change the order. Check sections to open by default, or select a starting tab for customers. **Compact spacing** reduces whitespace between fields. Layout choices apply immediately and persist for your admin account in this browser.

![Layout shows Search Engine Optimization first, checked to open by default, with Compact spacing enabled.](docs/screenshots/product-form-layout.png)

Opening or closing a section outside Layout affects the current form only. **Reset layout** clears the preferences for this type of form, restores the original order and spacing, and leaves favorite fields and draft values alone. Sections with validation errors stay open.

<details>
<summary>See customer tab and CMS block layout options</summary>

![The customer layout menu sets Account Information as the starting tab and moves it above Customer View.](docs/screenshots/customer-tab-layout.png)

![The CMS block layout menu moves Block Title above Enable Block while the content editor stays below the fields.](docs/screenshots/cms-block-layout.png)

</details>

### Review and undo unsaved changes

After editing a tracked field, select the **changes** count in the form toolbar. For customer accounts, the summary omits values until you choose **Compare** beside a field. Choose **Hide** to conceal them again. Choose a field to jump to it, or **Undo** to restore its value when the form opened. Magento still applies its normal field dependencies and validation. Choose **Save** to apply the changes to the record. With the optional Drafts module enabled, supported fields also have a temporary recovery copy.

![Unsaved field changes compares the original and draft values for Product Name, Price and Meta Title, with Undo beside each field.](docs/screenshots/product-field-undo.png)

The count covers visible, editable standard text, email, number, textarea, select, date and switch controls with scalar values. Inherited or disabled fields, rich text, category pickers, media, multi-value controls, dynamic rows and custom widgets can have changes outside this count. A shared value, such as Quantity, appears once.

<details>
<summary>See the customer changes summary before selecting Compare</summary>

![The customer changes panel shows the Email field with Compare and Undo controls, without repeating the values in the panel.](docs/screenshots/customer-compare.png)

</details>

### Recover an interrupted edit

With `MageOS_AdminDrafts` enabled, the editor backs up supported changes after a short pause in typing. If you refresh the page, close the tab or lose your session, sign in with the same admin account and reopen the record in the same store view. For a new record, reopen the same creation form with the same parent category or product type and attribute set.

1. Choose **Review draft** below the toolbar. Backups pause while a previous draft is waiting for review.
2. Compare the values on the form with the draft. On a customer account, choose **Compare** to reveal a value. Fields that changed since the draft, already match it or are no longer editable are skipped.
3. Choose **Restore selected** to put the checked values into the form. Confirm before dropping any unselected values. **Discard draft** leaves the current form alone.
4. Review the result, then choose **Save**. A successful save clears this editor's recovery copy. A validation error leaves it available.

![Recover unsaved changes shows the product name and meta title selected for restoration, with price unchecked.](docs/screenshots/draft-recovery.png)

Drafts cover standard single-value fields and the main Content field on CMS pages and blocks. Customer recovery is off by default. To include customer name fields and email, enable **Allow Customer Drafts** under **Stores → Configuration → Advanced → Admin → Draft Recovery** after reviewing your retention policy. Passwords, inherited fields, other rich-text fields, media uploads, assignments, address dialogs and complex widgets are excluded. Save these changes before leaving. A browser may ask before leaving a changed form. If a session warning appears, choose **Stay signed in** while the session is still active. The module sends no idle keepalive requests.

Each admin has one encrypted recovery copy per editor, record and store view in the Magento database. Draft values stay out of browser storage. Copies expire 24 hours after the last backup and survive cache flushes. Database dumps include them in encrypted form. A backup can contain up to 150 fields. Standard fields share a 48 KiB limit. CMS drafts can include up to 1 MiB of JSON in total, including the original and edited content. If a backup fails, keep the tab open and choose **Retry**. Recovery compares against the values loaded into this form. It cannot detect saves by someone else after the form opened.

See [Delete recovery copies](packages/module-admin-drafts/README.md#delete-recovery-copies) for individual, customer-only and site-wide deletion.

#### Recover CMS content

On a CMS page or block, **Review draft** shows excerpts from the current and draft content. Expand **Compare HTML** to inspect the full source, including formatting, links and Magento directives. The comparison displays markup as text. Select **Content** to restore the entire body, independently of the title, URL key or other fields. Check the result in the editor before saving.

![A block draft adds “This week only!” to a Page Builder layout. Compare HTML reveals the full source before restoration.](docs/screenshots/cms-draft-recovery.png)

The module supports the standard rich-text editor, HTML source mode and Page Builder when installed. Page Builder restores the editable layout as a whole. Changes inside an open settings dialog become eligible once you apply them to the layout and Page Builder finishes rendering. Wait for **Recovery copy updated** before leaving, especially for large drafts. The copy includes media references, so the original files must still exist.

### Review validation errors

When Magento reports field errors, a count appears beside **Find a field** in the toolbar. Select the count to review the field names, sections and messages. Choose a field to open its section, or use the up and down arrows in the toolbar to move between errors in form order. Press **Escape** to close the list.

A failed validation on Save takes you to the first available field with an error. As Magento rechecks each edit, corrected fields drop out of the list. Once you finish an edit inside Advanced Pricing or Advanced Inventory, choose **Done** to return to the product form. Save again when ready.

<details>
<summary>See the error navigation controls and all four field messages</summary>

![The toolbar counts four errors and provides previous and next arrows while the missing SKU is highlighted.](docs/screenshots/product-error-navigation.png)

![Review field errors lists messages for SKU, Price, URL Key and Special Price with links to their fields.](docs/screenshots/product-error-review.png)

</details>

The navigator uses the active form's validation rules and the same field coverage as Find a field. Hidden and disabled fields are excluded. General server messages and errors from custom widgets or dynamic rows remain in Magento's usual locations.

### Category assignments in Product Quick Look

In **Catalog → Products**, open the eye icon and expand **Categories**. Assignments load when you expand the section. This requires both Products and Categories permissions.

- Type at least two characters of a name or an exact category ID such as `#42`. Check the parent path to distinguish categories with the same name.
- Check a category to add it or uncheck it to remove it. Choose **Show assigned** or press Escape inside the search results to review pending additions and removals. Toggle a change again to undo it.
- Choose **Save** or **Save and Next** to apply category changes alongside any other product edits. If the assignments have changed since you opened the section, reopen Quick Look to review the latest assignments before trying again.

**Assignments apply across store views.** Selecting a store view limits the picker to that store’s category tree. Links outside the tree and positions in unchanged categories are preserved. Choose **All Store Views** to work across trees.

<details>
<summary>See category changes in Product Quick Look</summary>

![Quick Look shows pending category additions and removals above the product fields and Save and Next button.](docs/screenshots/product-categories.png)

</details>

### Edit categories in bulk

Select up to 200 products in **Catalog → Products** and choose **Actions → Edit categories**. This action requires Products, Categories and Mass Update Attributes permissions. The selection includes products across pages and respects active filters and exclusions.

1. Search by category name or ID. The count shows how many selected products are currently assigned. A dash means the category contains some of the selection.
2. Check a category to add missing assignments. Uncheck it to remove existing assignments. For a partially assigned category, **Remove from all** removes it from the selected products. **Undo** restores the original mix. Untouched categories stay as they are.
3. Choose **Preview changes** to see additions and removals for each product. Locked products and products with no changes are skipped. Uncheck any other products to leave them out, or use **Back** to revise the category choices.
4. **Apply** saves the checked rows. Cancel keeps your grid selection. A preview expires after 15 minutes, after one apply attempt, or when another category preview replaces it in the same admin session.

Assignments apply across store views. The selected store limits which categories you can edit. The server rechecks the requested categories and included products before writing. If a conflict blocks the batch, review a fresh preview. Existing positions are preserved and new assignments start at position zero. Storefront updates follow the catalog indexing schedule.

<details>
<summary>See the category picker and per-product preview</summary>

![The category picker shows assignment counts for three selected products and pending additions and removals.](docs/screenshots/bulk-category-assignments.png)

![The preview lists category changes per product with two products selected for update and one excluded.](docs/screenshots/bulk-category-preview.png)

</details>

### Keyboard editing in Products

Tab to an editable cell. The outline marks the active cell. Movement follows your visible column order and skips cells you cannot edit.

| From a focused cell | Action |
| --- | --- |
| Arrow keys | Move to an editable cell in the same row or column |
| Home / End | First or last editable cell in the row |
| Ctrl or Command + Home / End | First or last editable cell on this page |
| Enter / F2 | Open the editor with the current value |
| Type in a Name or Price cell | Start a replacement draft with the typed character |
| Shift+Enter | Open the editor with **Keep editing** enabled |

Normally, Tab moves between controls without saving. Enter saves a text or price input. Ctrl+S or Command+S saves any changed field and ends the edit. Escape closes the editor and asks before discarding a change.

**Keep editing** applies only to the current editing session. You can also turn it on with the checkbox in the editor. While the field has focus, Tab saves and opens the next editable field, wrapping to the next row. Enter saves and opens the same field on the next eligible product. Hold Shift to go backwards. Unchanged cells move without a save request. An error leaves the draft open for correction.

<details>
<summary>See the keyboard shortcuts in the price editor</summary>

![The base price editor has Keep editing checked and shows the Tab, Enter, Shift and Escape shortcuts.](docs/screenshots/product-keyboard-editing.png)

</details>

Each successful save takes effect immediately. Escape ends the sequence without undoing earlier saves. The sequence stops at the page boundary or if the intended next cell disappears after a refresh.

### Bulk edit with preview

Select up to 200 products in **Catalog → Products**, then choose **Actions → Bulk edit with preview**. Choose one status, visibility or fixed base price and select **Preview changes**. The preview includes selected products across pages and respects filters and exclusions. Check the scope, current values and proposed values. Uncheck individual products or use the header checkbox to clear or select all eligible rows. Only **Apply** writes changes. Back lets you revise the proposal. Cancel or Escape leaves the grid selection intact.

<details>
<summary>See a bulk visibility change before applying it</summary>

![The bulk edit preview compares current and proposed visibility for five products, with two selected for update.](docs/screenshots/product-bulk-edit.png)

</details>

Products that are already set to the proposed value, locked or unsupported are skipped. A preview lasts 15 minutes, is valid for one apply attempt and is replaced by the next preview in the same admin session. The server rechecks the scope and each included row before writing. A detected conflict stops the batch. Review again before applying. The action requires Products and Mass Update Attributes permissions. Magento's existing mass actions remain available.

### Product scope and pricing

Alongside category assignments, Quick Look offers the editable product fields from the visible grid columns. Check the scope beside each field. Name and visibility use the selected store view. Status applies to the website. The base price applies globally or to a website according to the catalog price configuration. With All Store Views selected, changes to website-scoped fields set the default and preserve existing overrides. Editing a website-scoped field in one store view sets the value for all views on that website.

<details>
<summary>See field scopes and pricing in Product Quick Look</summary>

![Product Quick Look shows the store or website scope beside each editable field, including the base price in USD.](docs/screenshots/product-quick-look.png)

</details>

Enter the base price in the displayed currency, using the admin decimal separator and up to six decimal places. Omit currency symbols and thousands separators. The editor uses the unrounded amount. Only simple, virtual and downloadable products with a numeric base price support this shortcut. Use the full product editor for composite products, special prices, tier pricing and restoring inherited values.

Only changed fields are submitted. The server checks product access, locked attributes, prior values and the active price or status scope before writing. Price and status changes follow the configured price indexing schedule.

## Disable

Save work before disabling modules or clearing the cache. Run `bin/magento module:disable MageOS_AdminDrafts` to stop backups and remove recovery while retaining the field tools. Disable Drafts before disabling Forms. Disable Quick Look and Bulk Edit before disabling Grids. To remove previews and cell editing while keeping bulk actions, run `bin/magento module:disable MageOS_AdminQuickLook`. Keep `MageOS_AdminCatalog` enabled while Quick Look, Bulk Edit or Categories is enabled. Navigation and Categories can each be disabled independently. Clear the application cache and rebuild generated assets as appropriate for the deployment. Reload open admin tabs. Disable `MageOS_AdminExperienceCore` last if no remaining modules need it. Disabling the modules leaves saved records intact. Grid preferences may remain in admin bookmarks, favorites and layouts in browser storage and recent records in the admin session.

## Integrating with other extensions

Use the signed URLs generated by each module. Forms owns the editor toolbar. Drafts adds a separate initializer and a save listener. Quick Look extends the Grids actions column, while Bulk Edit uses the product mass-action menu. Check extensions that replace the same columns, templates or category tree. The category editor returns a fragment only for requests with the `X-Category-Editor` header.

## Tests

To run the database-free checks from [CI](.github/workflows/checks.yml), use PHP 8.4, Composer 2, Python 3.10+ and Node 22 with a Mage-OS source checkout. Use the platform revision pinned in the workflow for reproducible results. From this repository, run

```sh
export MAGENTO_ROOT="$(realpath ../mageos-magento2)"
composer install --working-dir="$MAGENTO_ROOT"
npm ci --prefix dev --ignore-scripts
dev/node_modules/.bin/playwright install --with-deps chromium
bash dev/check.sh
```

Set `CHROMIUM_PATH` to use an existing browser instead of downloading Chromium. The runner loads Magento’s source assets in an isolated document with an empty translation dictionary. It needs no database or signed-in session. The Composer checks use synthetic platform versions to exercise package boundaries independently, the five-module pilot with Admin Catalog and the full suite. Run `python3 dev/dependencies.py` for those checks alone.

### Integration tests

[CI](.github/workflows/checks.yml) installs the built Composer archives into a disposable Mage-OS checkout and compiles each configuration. The five-module pilot exercises admin permissions, category search, recent edits and product form and grid controls. The full suite repeats those checks with Quick Look, Bulk Edit and Drafts installed. It also tests draft recovery, preview reuse, stale product updates and category reordering against real storage.

**Magento drops and recreates the integration database.** Use a disposable checkout, a dedicated empty database and an isolated OpenSearch instance. Never point these tests at a live site or a database you want to keep.

For a local run, follow the workflow’s package installation steps for the configuration you want to test. Install the MariaDB client tools, including the dump utility. Copy [the CI configuration](dev/Test/Integration/ci-config.php) to `$MAGENTO_ROOT/dev/tests/integration/etc/install-config-mysql.php` in the disposable checkout and adjust the database and OpenSearch settings for your test services. CI uses MariaDB 11.8 and OpenSearch 2.19.3.

Run `bash dev/integration.sh pilot` with only the pilot installed or `bash dev/integration.sh full` with the full suite installed. The command checks the installed configuration and runs Magento’s integration framework. It does not install or switch packages.

### Checks in an installed application

Run the unit suites from a development checkout where the selected modules are autoloaded. Omit test paths for modules you have left out.

```sh
vendor/bin/phpunit -c dev/tests/unit/phpunit.xml.dist --no-extensions \
    app/code/MageOS/AdminExperienceCore/Test/Unit app/code/MageOS/AdminNavigation/Test/Unit \
    app/code/MageOS/AdminForms/Test/Unit app/code/MageOS/AdminDrafts/Test/Unit \
    app/code/MageOS/AdminCatalog/Test/Unit app/code/MageOS/AdminQuickLook/Test/Unit \
    app/code/MageOS/AdminBulkEdit/Test/Unit app/code/MageOS/AdminCategories/Test/Unit
```

For Composer installations, use the installed package paths. Run each module’s `Test/Js` Jasmine specs with the admin RequireJS configuration in an isolated document without a live menu or admin context. Verify that form preferences survive a reload with Navigation disabled. Check that another signed-in administrator sees only their own favorites.

With only Core and Grids, switch the pinned column, apply and clear a filter, open a native Edit link and return to the same row. Enable Admin Catalog. Check Quick Look and product cell shortcuts with Bulk Edit absent. Verify both bulk previews with Bulk Edit enabled and Quick Look disabled. Then test both modules together.

With only Core, Admin Catalog and Categories, test name and ID search, the dirty-form warning, browser history, recent links and deferred product loading. Repeat with Forms and Drafts enabled and check for duplicate controls.

With only Core and Forms, check all five editors for one toolbar, working field search and no draft requests. Enable Drafts and verify recovery after a refresh, a failed save and a concurrent edit. Test CMS rich text, HTML source and a nested Page Builder layout. Edit the restored layout again and confirm that a successful save clears the recovery copy. Test field search on new and existing products, inherited values and advanced pricing. Test favorite fields across in-place category switches, customer tab activation and Compare, and CMS editor focus after changing the layout. Test an invalid save with multiple fields, then correct them and check the count and focus. Check same-tab category switching, browser history, dirty forms, product assignment loading, store-specific product edits and concurrent edits. Verify Quick Look permissions and CMS design settings. Repeat with the module disabled to check the standard admin.
