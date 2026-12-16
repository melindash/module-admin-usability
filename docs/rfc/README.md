# Mage-OS Admin Experience Initiative

## A pilot for everyday admin work

**Implementation plan · 16 December 2026 · Revision 0.2**

**Start with navigation and forms.** Prepare the existing repository for transfer to the Mage-OS organization and test the pilot in parallel. Submit working changes as they become ready. Feedback can inform each phase as development proceeds. There is no RFC waiting period.

### The problem

A merchandiser needs to check the Meta Title on several categories. Two branches contain a category named “Sale”. Each switch can mean waiting for a new editor, finding the right section again and checking that the store view is still correct. Opening several tabs makes it easier to edit the wrong record.

The proposed workflow keeps the person in one tab. They search by name, check the parent path and store view, open a favorite field, save and move on. If a value fails validation, the editor takes them to the field. We can measure whether this saves time and whether it prevents mistakes.

### The first deliverable

Start with **Go to**, menu favorites, recently edited records, **Find a field**, favorite fields and validation navigation. Install Core, Navigation and Forms to try the pilot without enabling shortcut writes or storing recovery copies. Verify that form favorites still work when menu search is absent.

| Proposed step | What to verify |
| --- | --- |
| 1. Navigation and forms | Can people reach the right record and field with fewer detours? |
| 2. Categories and grids | Can people move through a catalog without losing context? |
| 3. Editing | Can people safely make and verify single and bulk changes? |
| 4. Recovery | Is temporary storage acceptable under an explicit merchant policy? |

**Available today.** [Reference implementation at f6f3cf8](https://github.com/melindash/module-admin-usability/tree/f6f3cf8fec689906bdfc0a172136451e6d9dc95a) is one optional module. It includes all four groups. The [current checkout](../../README.md) separates Core, Navigation, Forms, optional Drafts, Grids, Quick Look, Bulk Edit, Categories and the shared Admin Catalog library. Feature switches, distribution inclusion and performance targets remain proposals. No release or official sponsorship is assumed.

## How Mage-OS could ship it

The intended home is `mage-os/module-admin-usability` on GitHub. Transfer the existing repository with its history. Ship accepted, tagged packages as first-party dependencies of Community Edition. The [4.1.0 dependency history](https://github.com/mage-os/generate-mirror-repo-js/blob/c648016eb58d72d2ae3b222ca473aaccbb18d289/resource/history/mage-os/product-community-edition/4.1.0.json) shows this pattern for Admin Activity Log and Inventory Reservations Grid. It limits changes to files that receive upstream Magento merges.

### Alternatives and trade-offs

| Option | Consequence |
| --- | --- |
| Keep the single extension | Fastest route to an opt-in trial. A merchant wanting field search also receives draft storage and catalog editing code. |
| Change the upstream-derived modules directly | Useful if a shared extension point is missing. Broad edits would increase the cost of merging changes to grids, forms and the category tree. |
| First-party packages, recommended | Maintainers can accept features independently. The project must handle version constraints, more installation combinations and shared ownership. |

**Limits.** Keep the full editor, native validation, existing permissions and normal save actions available. Leave storefront behavior, record versioning, collaborative locks, new tabs and replacement admin themes outside this proposal. Treat automatic recovery as opt-in even if its package ships.

### Decisions to record during implementation

1. Confirm the receiving organization, package names and release process. Target Community Edition and keep Minimal Edition unchanged.
2. Who can sponsor the navigation and forms pilot, review accessibility and integrations, and maintain releases across supported versions?
3. Which pilot results would justify enabling a feature on a fresh install? Should existing stores have to opt in after an upgrade?
4. What restrictions should apply to customer drafts, retention and Page Builder compatibility before recovery can ship?

### Review material

- [Feature inventory and screenshots](feature-inventory.md) — current scope and limitations.
- [Architecture and dependency diagram](architecture.md) — responsibilities and extraction work.
- [Benchmark plan](benchmark-plan.md) — study protocol, thresholds and recording sheet.
- [Integration and release plan](release-plan.md) — acceptance, migration and rollback.

**Extraction progress.** Core now supplies the admin preference scope, editor lifecycle and successful-save notifications. Navigation, Forms and Grids each run with Core alone. Drafts extends Forms. Quick Look and Bulk Edit can be installed independently with Core, Grids and Admin Catalog. Categories runs with Core and Admin Catalog. The root package is a compatibility metapackage for Categories and Bulk Edit. See the [contribution guidelines](https://github.com/mage-os/mageos-magento2/blob/f1456382a38d222e91c43778f71b2fe5a26fbc81/.github/CONTRIBUTING.md).
