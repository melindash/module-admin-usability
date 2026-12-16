# Admin Experience submission

Submit the working [navigation and forms pilot](pilot.md) for Community Edition. The [plan](../rfc/README.md) provides design background. Review can begin with the code and test results. There is no separate RFC comment period.

## Repository transfer

| Item | Proposed handoff |
| --- | --- |
| Source | [melindash/module-admin-usability](https://github.com/melindash/module-admin-usability) on `main` |
| Destination | `mage-os/module-admin-usability` on GitHub, preserving history, issues and pull requests |
| Description | Modular Mage-OS admin tools for navigation, forms, catalog editing, grids and recovery |
| Suggested topics | `mage-os`, `magento2`, `admin`, `accessibility` |
| Package ownership | Eight `mage-os/module-admin-*` packages and `mage-os/admin-catalog` in [one repository](../../README.md) |
| Initial scope | Core, Navigation and Forms only. The other six packages remain outside the distribution request. |

### Before transfer

- [ ] Confirm a receiving organization owner, a maintainer team, the destination name and rights to publish all nine package names. Check for conflicting repositories and package registrations.
- [ ] Record the full `main` SHA, branches, tags, open work, rulesets and collaborators. Review license files, attribution, webhooks, deploy keys, GitHub Apps, Actions permissions and secrets with the owners. Revoke obsolete access.
- [ ] Attach the [pilot proposal](pilot.md), CI run, reproducible [archive build](../packaging.md) and outstanding checks to the submission. Confirm who handles maintenance, private vulnerability reports and releases.

### At transfer

- [ ] Have the current owner use [GitHub’s transfer process](https://docs.github.com/en/repositories/creating-and-managing-repositories/transferring-a-repository). Confirm the destination with the receiving owner. Preserve the existing repository history.
- [ ] Verify the recorded SHA and refs, issue and pull request links, redirects and team access. Avoid reusing the original repository name. Update remotes and any CI or package registry integrations that retain the original owner.
- [ ] Review branch protection and required checks under the new owner. Run the workflow from the transferred repository. Confirm the security contact and package publication credentials with the release team before tagging.

## Distribution change

[community-edition.patch](community-edition.patch) targets [generate-mirror-repo-js at c648016](https://github.com/mage-os/generate-mirror-repo-js/tree/c648016eb58d72d2ae3b222ca473aaccbb18d289). It adds three entries to the Community Edition **product** template. The project template, Minimal Edition and earlier releases stay unchanged.

All three entries use the same Git URL because the [generator resolves dependency versions from tags](https://github.com/mage-os/generate-mirror-repo-js/blob/c648016eb58d72d2ae3b222ca473aaccbb18d289/src/package-modules.js#L578-L613). Each common release tag must correspond to separately available Composer packages at that exact version. Confirm the release team can ingest the archives, publish the accepted packages and verify each with `composer show --all` from a clean consumer before merging the distribution change. Tag lookup alone supplies no package contents.

From a clean checkout of the generator alongside this repository, check the proposed diff with

```sh
git apply --check ../module-admin-usability/docs/submission/community-edition.patch
```

For a review branch, apply the patch there and inspect the result. Follow the generator’s [release pin rules](https://github.com/mage-os/generate-mirror-repo-js/blob/c648016eb58d72d2ae3b222ca473aaccbb18d289/src/build-config/mage-os-release-refs/README.md) for the target line. A missing tag or unavailable package blocks the release build. Test a generated Community Edition install and verify the three versions in its lockfile. Compare Minimal Edition and the project template with the baseline. Run the [release checks](../rfc/release-plan.md) before promotion.

If the pilot needs to be withdrawn, revert the template change for the next build and restore the previous tested application release, lockfile and module configuration. Preserve published versions for reproducible installations.
