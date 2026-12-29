# Community Edition integration

The [initial pilot](pilot.md) proposes five modules for Community Edition. Core, Navigation, Forms, Categories and Grids share a release tag. Composer installs the shared Admin Catalog module through Categories. Quick Look, Bulk Edit and Drafts remain optional. See the [rollout plan](../rfc/README.md) for scope and the [packaging guide](../packaging.md) for local builds.

See the [verification report](verification.md) for installation results, compatibility, timing data and open release checks.

## Distribution change

[community-edition.patch](community-edition.patch) targets [generate-mirror-repo-js at c648016](https://github.com/mage-os/generate-mirror-repo-js/tree/c648016eb58d72d2ae3b222ca473aaccbb18d289). It adds five entries to the Community Edition **product** template. The project template, Minimal Edition and earlier releases stay unchanged.

All five entries use the same Git URL because the [generator resolves dependency versions from tags](https://github.com/mage-os/generate-mirror-repo-js/blob/c648016eb58d72d2ae3b222ca473aaccbb18d289/src/package-modules.js#L578-L613). Publish all five modules and the shared Admin Catalog module as separate Composer packages for the same tag. Admin Catalog is a transitive dependency and needs no product template entry. Confirm the release team can ingest the archives, publish the accepted packages and verify each with `composer show --all` from a clean consumer before merging the distribution change. Tag lookup alone supplies no package contents.

From a clean checkout of the generator alongside this repository, check the proposed diff with

```sh
git apply --check ../module-admin-usability/docs/submission/community-edition.patch
```

For a review branch, apply the patch there and inspect the result. Follow the generator’s [release pin rules](https://github.com/mage-os/generate-mirror-repo-js/blob/c648016eb58d72d2ae3b222ca473aaccbb18d289/src/build-config/mage-os-release-refs/README.md) for the target line. A missing tag or unavailable package blocks the release build. Test a generated Community Edition install and verify the five modules and the compatible version of `mage-os/module-admin-catalog` in its lockfile. Check that the pilot pulls in none of the three optional modules. Compare Minimal Edition and the project template with the baseline. Run the [release checks](../rfc/release-plan.md) before promotion.

If the pilot needs to be withdrawn, revert the template change for the next build and restore the previous tested application release, lockfile and module configuration. Preserve published versions for reproducible installations.
