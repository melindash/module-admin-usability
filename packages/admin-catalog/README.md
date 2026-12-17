# Admin Catalog

`mage-os/admin-catalog` is a PHP library shared by Quick Look, Bulk Edit and Categories. It has no module registration, routes, plugins, observers or user interface.

| Service | Purpose |
| --- | --- |
| `MageOS\AdminCatalog\Model\Category\NavigationSearch` | Find categories by ID or name and resolve assignments within the selected store tree. |
| `MageOS\AdminCatalog\Model\Category\AssignmentChanges` | Validate explicit additions and removals, reject duplicate or overlapping IDs and normalize posted values. |
| `MageOS\AdminCatalog\Model\ProductEditContext` | Determine price and status scope, currency and decimal format, and validate base prices. |
| `MageOS\AdminCatalog\Model\ProductEditTransaction` | Lock selected products and edited attribute values across store views before reloading and saving them. |

Consumers own authorization, record loading, conflict checks and writes. Parsing an assignment change alone does not establish that the categories are available in the chosen store.

Install the library through Composer or copy this directory to `app/code/MageOS/AdminCatalog` for Magento’s standard application autoloader. Use the same revision as the modules. Omit the library from `bin/magento module:enable` and keep it installed while any consumer is present.
