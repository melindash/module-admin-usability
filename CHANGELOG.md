# Admin Experience changelog

## Unreleased

This is the initial package set proposed for Mage-OS Community Edition. The local archive version in the [build instructions](docs/packaging.md) is a test value.

### Proposed pilot

| Package | Changes |
| --- | --- |
| [Admin Experience Core](packages/module-admin-experience-core/README.md) | Scopes preferences to the admin account and provides shared editor lifecycle and successful-save notifications. |
| [Navigation](packages/module-admin-navigation/README.md) | Adds menu search, favorites and recently edited records. Rechecks permissions before showing recent links. |
| [Forms](packages/module-admin-forms/README.md) | Adds field search, favorites, validation navigation, layout preferences, a list of unsaved changes and per-field undo on supported forms. |
| [Categories](packages/module-admin-categories/README.md) | Switches categories in the same tab, protects unsaved edits, supports browser history and loads product assignments on demand. Searches by name or ID use POST. |
| [Grids](packages/module-admin-grids/README.md) | Adds keyboard navigation, filter shortcuts, column pinning and return to the previous row. Clears stored return positions on sign-out and expiry. |
| [Admin Catalog](packages/module-admin-catalog/README.md) | Provides category lookup, assignment validation and shared product editing rules. Composer installs this shared module through Categories. |

### Optional packages

| Package | Changes |
| --- | --- |
| [Quick Look](packages/module-admin-quick-look/README.md) | Adds previews and focused edits on supported grids. Protects product and CMS edits against stale saves and preserves custom product cell templates. |
| [Bulk Edit](packages/module-admin-bulk-edit/README.md) | Previews product updates and category assignments, checks the selected rows again before applying and rejects stale previews. |
| [Drafts](packages/module-admin-drafts/README.md) | Adds encrypted, temporary recovery copies and selective restoration. Copies are stored in the database and survive cache flushes. Customer recovery requires explicit configuration. A purge command can remove customer drafts separately. |

### Deployment

Drafts adds the `mageos_admin_draft` table. The other packages add admin assets and configuration without new database tables. Deploy matching archive versions together and refresh PHP workers and admin assets on upgrade or rollback. See the [deployment policy](docs/rfc/release-plan.md#deployment-defaults) and [verification results](docs/submission/verification.md).
