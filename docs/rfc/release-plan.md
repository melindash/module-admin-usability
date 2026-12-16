# Integration and release plan

## Start with a reviewable pilot

**Work in parallel.** Begin the pilot in the existing repository while arranging transfer to Mage-OS. Keep the reference build available for comparison. Collect feedback through issues and pull requests as work progresses. The checks below apply to shipping each phase. The current Forms package already includes layout and undo. Drafts is available separately for testing and can stay out of the pilot.

| Phase | Candidate scope | Evidence needed before promotion |
| --- | --- | --- |
| Alongside phase 1 · Transfer | Arrange the GitHub transfer with both owners. Preserve history and tags. Check team access, CI, release credentials, branch rules and Composer source URLs. | Verify the new repository, published package ownership, licensing, support contacts and installation from a clean checkout. |
| 1 · Find | Pilot Core, Navigation and the field discovery and validation parts of Forms. Keep changes to recent edits and favorites independently controllable. | Run T1–T2. Verify access restrictions, keyboard shortcuts and focus, including with Navigation disabled. |
| 2 · Move | Verify Categories with Core and the shared catalog library. Test the standalone Grids package with and without editing commands. | Run T3–T4. Verify tree moves, dirty forms, history, lazy loading, custom grids and native fallback. |
| 3 · Edit | Test Bulk Edit independently of Quick Look and cell editing. Enable optional layout and undo capabilities within Forms. | Run T5–T6. Verify native actions, store and website scopes, indexing, stale previews, concurrency, exclusions and failures partway through a batch. |
| 4 · Recover | Add Drafts under explicit opt-in. Require a separate decision on customer name and email retention. | Run T7 and the fault cases. Require privacy and security sign-off, recovery documentation and a tested deletion procedure. |

### Suggested defaults after acceptance

**Fresh installs.** Enable accepted navigation, form discovery, validation, category switching and grid navigation. Offer layout and favorites as personal choices. Keep editing shortcuts and bulk writes opt-in during evaluation. Review each write capability separately before enabling it by default.

**Upgrades.** Preserve existing preferences and native behavior unless an administrator opts in. Implement explicit installation and upgrade state before promising different defaults. Give the merchant a documented way to disable one capability. A package dependency alone does not establish the runtime policy.

## From source to a distribution build

1. **Develop in one repository.** Give each component tests, Composer metadata and a changelog. Each Magento module owns its registration and configuration. Declare versioned dependencies explicitly. Confirm publishing rights under `mage-os` before releasing packages.
2. **Prove publication works.** Generate separately installable packages with reproducible tags and distribution archives. Test them in a clean Composer project without path repositories. If the project needs one Git URL per package, publish split repositories or adopt the maintainers' preferred workflow. Do not point multiple package definitions at a single manifest.
3. **Submit focused changes.** Link related issues and include a compatibility matrix. Provide one focused change per pull request, with tests, screenshots, release notes and applicable DevDocs changes. Propose an upstream-derived code change only if a necessary extension point is missing. Keep core naming and target `main` for any such change.
4. **Request distribution inclusion.** After independent package acceptance, propose the approved package entries in the [Community Edition product dependency template](https://github.com/mage-os/generate-mirror-repo-js/blob/c648016eb58d72d2ae3b222ca473aaccbb18d289/resource/composer-templates/mage-os/product-community-edition/dependencies-template.json). Coordinate [tag resolution and pins](https://github.com/mage-os/generate-mirror-repo-js/blob/c648016eb58d72d2ae3b222ca473aaccbb18d289/src/build-config/mage-os-release-refs/README.md) with the release team. Test an actual generated build. Leave the merchant's project template and minimal edition unchanged.
5. **Pilot the release candidate.** Have a second team run fresh install, upgrade, disable and rollback rehearsals. Publish measured outcomes, known conflicts and support contacts. Defer a failing package and its dependents without delaying unrelated packages.

### Ownership to confirm

| Proposed owner | Accountable for |
| --- | --- |
| Mage-OS sponsor and release lead | Distribution scope, package ownership, release line, allowed versions, final promotion and withdrawal. |
| Package maintainers | Compatibility fixes, security contact, integration fixtures, upgrade path, change log and user documentation. |
| Merchant and accessibility reviewers | Independent workflow trials, focus order, shortcuts, screen reader behavior and support burden. |
| Security and privacy reviewers | Endpoint access, session boundaries, retention, deletion, cache and log exposure, private reporting channel. |

## Upgrade, verify and roll back

### Before enabling any package

Capture module state, lockfile, generated configuration, feature choices, grid bookmarks and representative preferences in staging. Save active work and resolve drafts before disabling the reference module or clearing cache. Plan a maintenance window. Existing recovery copies are temporary and cannot be promised across a package migration.

Distinguish the legacy Magento module from the current `mage-os/module-admin-usability` metapackage. When release versions are assigned, declare conflicts with incompatible legacy versions. Detect legacy copies installed under `app/code` too. Disable and remove the old registration through the original installation method before activating replacements. Prevent duplicate observers, mixins, toolbar buttons and shortcuts. Preserve preference identifiers where safe. Document any reset explicitly.

### Minimum release checks

| Test group | Pass condition |
| --- | --- |
| Package combinations | Test each feature with prerequisites alone, the full set, the full set minus one optional capability and the legacy migration. Verify dependency resolution, DI compilation, static deployment, cache refresh and translations. |
| Compatibility and access | Check supported PHP and Mage-OS versions, backend and M137 themes, Page Builder on/off, custom attributes and grid replacements. Test full, limited and revoked roles, direct requests, form keys and expired sessions. |
| User experience | Exercise mouse, keyboard, assistive technology, smaller screens and multiple locales. Verify shortcuts do not intercept normal text entry. Preserve native links, validation and focus. |
| Release evidence | Run PHP unit and integration tests, JavaScript and browser suites, coding standards, benchmark tasks and failure cases. Attach results to the release decision. |

### Withdrawal procedure

On a safety failure, stop promotion and disable the affected capability and its write endpoints. Preserve evidence without capturing customer data. If package rollback is needed, disable dependents first and redeploy the last tested compatible lockfile, code, configuration and assets together. Recheck native login, category switching, grid navigation, save and permissions. Never remove a required dependency in isolation.

A code rollback does not reverse committed catalog changes. Reconcile affected records against the audit trail and backups under merchant approval. For sensitive disclosures, follow the project's private security process. Record the incident owner, affected versions, mitigation and the tests required for re-enablement.

[Return to the plan](README.md) · [Open the benchmark plan](benchmark-plan.md)
