# Integration and release plan

## Start with a reviewable pilot

The initial Community Edition pilot combines phases 1 and 2 in one installation. Test Core, Navigation, Forms, Categories and Grids together with the shared Admin Catalog module against the same Mage-OS build without the suite. Keep the phase numbers for comparing earlier test results. Quick Look, Bulk Edit and Drafts remain separate decisions.

| Test phase | Candidate scope | Evidence needed before promotion |
| --- | --- | --- |
| 1 · Find | Pilot Core, Navigation and Forms, including layout and undo. | Run T1–T2. Verify access restrictions, keyboard shortcuts and focus, including with Navigation disabled. |
| 2 · Move | Pilot Categories and Grids alongside the phase 1 tools. Verify native grid actions without editing shortcuts. | Run T3–T4. Verify tree moves, dirty forms, history, lazy loading, custom grids and native fallback. |
| 3 · Edit | Test optional Bulk Edit independently of Quick Look and cell editing. | Run T5–T6. Verify native actions, store and website scopes, indexing, stale previews, concurrency, exclusions and failures partway through a batch. |
| 4 · Recover | Add Drafts under explicit opt-in. Require a separate decision on customer name and email retention. | Run T7 and the fault cases. Require privacy and security sign-off, recovery documentation and a tested deletion procedure. |

## Deployment defaults

**Current behavior.** Magento module state controls these features. The [pilot installation](../packaging.md#try-the-pilot) explicitly enables five modules and the shared Admin Catalog module. The [full installation](../../README.md#install) enables the full suite. Neither the Composer dependency list nor the suite distinguishes fresh installations from upgrades. The suite has no global feature switch. Check the deployed module configuration and verify each workflow on staging.

| Situation | Proposed Community Edition policy | What to verify |
| --- | --- | --- |
| New installation | Enable the five pilot modules and Admin Catalog. Leave Quick Look, Bulk Edit and Drafts out of the distribution. | One menu search, one form toolbar, native grid Edit links and no draft requests. |
| Upgrade | Preserve the existing module state and admin preferences. Offer the pilot to existing stores by explicit opt-in. | Test an upgrade from an installation without the suite and one with a custom selection. Confirm that deployment tooling preserves the intended state before advertising this policy. |
| Optional features | Let merchants install and enable each optional module with its prerequisites. Customer recovery stays off by default even with Drafts enabled. | Verify write permissions and scope. Review retention and the [draft deletion procedure](../../packages/module-admin-drafts/README.md) before enabling customer recovery. |

The proposed split between new installations and upgrades requires a distribution decision and a tested deployment mechanism. Until then, describe the pilot as an explicit installation.

To withdraw one module, check its [dependencies](architecture.md) first. For example, in the pilot, run `bin/magento module:disable MageOS_AdminCategories` on staging. Run the normal upgrade, compilation, static deployment and cache refresh steps. Reload the admin and verify native tree navigation and editing. Keep Core enabled for the remaining modules. Avoid forced disablement.

## Maintenance and supported versions

The suite targets the [tested Mage-OS source revision](../submission/verification.md) with PHP 8.4 for the pilot. All nine manifests allow PHP `^8.3`. That constraint describes dependency resolution. Record results on each additional PHP and Mage-OS release combination before listing it as supported. The project has yet to select a Community Edition release line.

| Proposed responsibility | Scope |
| --- | --- |
| Suite maintainers | Triage issues, review changes across package boundaries, maintain regression tests and the [shared package changelog](../../CHANGELOG.md), and coordinate fixes across dependent packages. |
| Mage-OS release maintainers | Select the target release, agree on installation defaults, publish accepted packages, verify the generated lockfile and coordinate rollback. |
| Independent reviewers | Reproduce compatibility, accessibility and performance checks on the release candidate. Review permissions and data handling before expanding the pilot. |

These responsibilities are proposed. Confirm named maintainers, review coverage and the support period with Mage-OS before publishing a release. Follow the [contribution guide](../../CONTRIBUTING.md) for reports, including private security disclosures.

## From source to a distribution build

1. **Develop in one repository.** Give each component tests, Composer metadata and an entry in the shared changelog. Each Magento module owns its registration and configuration. Declare versioned dependencies explicitly. Confirm publishing rights under `mage-os` before releasing packages.
2. **Prove publication works.** Follow the [archive build guide](../packaging.md) for the selected tag. Test them in a clean Composer project without path repositories. If the project needs one Git URL per package, publish split repositories or adopt the maintainers' preferred workflow. Do not point multiple package definitions at a single manifest.
3. **Submit focused changes.** Link related issues and include a compatibility matrix. Provide one focused change per pull request, with tests, screenshots, release notes and applicable DevDocs changes. Propose an upstream-derived code change only if a necessary extension point is missing. Keep core naming and target `main` for any such change.
4. **Request distribution inclusion.** After independent package acceptance, propose the approved package entries in the [Community Edition product dependency template](https://github.com/mage-os/generate-mirror-repo-js/blob/c648016eb58d72d2ae3b222ca473aaccbb18d289/resource/composer-templates/mage-os/product-community-edition/dependencies-template.json). Coordinate [tag resolution and pins](https://github.com/mage-os/generate-mirror-repo-js/blob/c648016eb58d72d2ae3b222ca473aaccbb18d289/src/build-config/mage-os-release-refs/README.md) with the release team. Test an actual generated build. Leave the merchant's project template and minimal edition unchanged.
5. **Pilot the release candidate.** Have a second team run fresh install, upgrade, disable and rollback rehearsals. Publish measured outcomes, known conflicts and support contacts. Defer a failing package and its dependents without delaying unrelated packages.

### Ownership to confirm

| Proposed owner | Accountable for |
| --- | --- |
| Mage-OS sponsor and release lead | Distribution scope, package ownership, release line, allowed versions, final promotion and withdrawal. |
| Package maintainers | Compatibility fixes, security contact, integration fixtures, upgrade path, change log and user documentation. |
| Merchant and accessibility reviewers | Independent workflow trials, focus order, shortcuts, screen reader behavior and support burden. |
| Security and privacy reviewers | Endpoint access, session boundaries, retention, deletion, database dump and log exposure, private reporting channel. |

## Upgrade, verify and roll back

### Before enabling any package

Capture module state, lockfile, generated configuration, feature choices, grid bookmarks and representative preferences in staging. Save active work before changing the deployment. Plan a maintenance window and check for duplicate observers, mixins, toolbar buttons and shortcuts.

### Minimum release checks

| Test group | Pass condition |
| --- | --- |
| Package combinations | Test each feature with prerequisites alone, the full set and the full set minus one optional capability. Verify dependency resolution, DI compilation, static deployment, cache refresh and translations. |
| Compatibility and access | Check supported PHP and Mage-OS versions, backend and M137 themes, Page Builder on/off, custom attributes and grid replacements. Test full, limited and revoked roles, direct requests, form keys and expired sessions. |
| User experience | Exercise mouse, keyboard, assistive technology, smaller screens and multiple locales. Verify shortcuts do not intercept normal text entry. Preserve native links, validation and focus. |
| Release evidence | Run PHP unit and integration tests, JavaScript and browser suites, coding standards, benchmark tasks and failure cases. Attach results to the release decision. |

### Withdrawal procedure

On a safety failure, stop promotion and disable the affected capability and its write endpoints. Preserve evidence without capturing customer data. If package rollback is needed, disable dependents first and redeploy the last tested compatible lockfile, code, configuration and assets together. Recheck native login, category switching, grid navigation, save and permissions. Never remove a required dependency in isolation.

A code rollback does not reverse committed catalog changes. Reconcile affected records against the audit trail and backups under merchant approval. For sensitive disclosures, follow the project's private security process. Record the incident owner, affected versions, mitigation and the tests required for re-enablement.

[Return to the plan](README.md) · [Open the benchmark plan](benchmark-plan.md)
