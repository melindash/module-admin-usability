# Community Edition integration

The [navigation and forms pilot](pilot.md) proposes three packages for Community Edition. Core, Navigation and Forms share a release tag. The other six packages remain optional. See the [rollout plan](../rfc/README.md) for scope and the [packaging guide](../packaging.md) for local builds.

## Distribution change

[community-edition.patch](community-edition.patch) targets [generate-mirror-repo-js at c648016](https://github.com/mage-os/generate-mirror-repo-js/tree/c648016eb58d72d2ae3b222ca473aaccbb18d289). It adds three entries to the Community Edition **product** template. The project template, Minimal Edition and earlier releases stay unchanged.

All three entries use the same Git URL because the [generator resolves dependency versions from tags](https://github.com/mage-os/generate-mirror-repo-js/blob/c648016eb58d72d2ae3b222ca473aaccbb18d289/src/package-modules.js#L578-L613). Each common release tag must correspond to separately available Composer packages at that exact version. Confirm the release team can ingest the archives, publish the accepted packages and verify each with `composer show --all` from a clean consumer before merging the distribution change. Tag lookup alone supplies no package contents.

From a clean checkout of the generator alongside this repository, check the proposed diff with

```sh
git apply --check ../module-admin-usability/docs/submission/community-edition.patch
```

For a review branch, apply the patch there and inspect the result. Follow the generator’s [release pin rules](https://github.com/mage-os/generate-mirror-repo-js/blob/c648016eb58d72d2ae3b222ca473aaccbb18d289/src/build-config/mage-os-release-refs/README.md) for the target line. A missing tag or unavailable package blocks the release build. Test a generated Community Edition install and verify the three versions in its lockfile. Compare Minimal Edition and the project template with the baseline. Run the [release checks](../rfc/release-plan.md) before promotion.

If the pilot needs to be withdrawn, revert the template change for the next build and restore the previous tested application release, lockfile and module configuration. Preserve published versions for reproducible installations.
