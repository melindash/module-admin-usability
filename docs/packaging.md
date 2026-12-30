# Building Admin Experience packages

Build from a clean Git checkout with Python 3.10+, PHP 8.4 and Composer 2. The nine packages share a version for this first release. The example uses **1.0.0 as a local test version**. No release, tag or public repository is created.

```sh
python3 dev/build.py 1.0.0 dist/preview
(cd dist/preview && sha256sum --check SHA256SUMS)
```

Use a fresh directory for every build. Each archive contains the tracked runtime files from one package, its own versioned Composer manifest, README and the distribution licenses. The builder excludes tests, fixes ZIP order and permissions, and uses the source commit time in UTC for every entry. It checks both the pilot and the full suite with offline Composer installs. It uses the same synthetic platform constraints as the source checks. A successful build ends with a checksum file. Discard incomplete output.

## Package metadata and licenses

Every package, including the shared Admin Catalog module, declares Composer type `magento2-module`. Each package declares `OSL-3.0` and `AFL-3.0`. The builder includes [COPYING.txt](../COPYING.txt), [LICENSE.txt](../LICENSE.txt) and [LICENSE_AFL.txt](../LICENSE_AFL.txt) in each ZIP. Keep those notices and the per-package Composer manifest intact when publishing. Consult the [changelog](../CHANGELOG.md) for the contents of each package.

## Upgrading or rolling back

Release archives require the exact same version of their Admin Experience dependencies. For example, Grids uses Core’s browser API and shares the category search client with Quick Look and Bulk Edit. Composer rejects incompatible partial updates. The source manifests retain their development ranges. Install development packages from one checkout.

Change the versions of all directly required suite packages together. Allow Composer to update their shared dependencies with `--with-dependencies`. Review the lockfile before deployment, then run the normal Magento upgrade, regenerate code and deploy matching admin assets. Before rolling back or removing Drafts, [disable it and run `setup:upgrade`](../packages/module-admin-drafts/README.md#disable-and-verify) while its code is still installed, so its table is dropped. For rollback, restore the previous lockfile, code, module configuration and assets together. Restart PHP workers or invalidate OPcache during deployment and rollback. Timestamp checks can be disabled, and ZIP timestamps have two-second precision. See the [withdrawal procedure](rfc/release-plan.md#withdrawal-procedure).

## Try the pilot

From a disposable Mage-OS application next to this checkout, run

```sh
composer config repositories.admin-preview composer "file://$(realpath ../module-admin-usability/dist/preview)"
composer require mage-os/module-admin-experience-core:1.0.0 \
    mage-os/module-admin-navigation:1.0.0 mage-os/module-admin-forms:1.0.0 \
    mage-os/module-admin-categories:1.0.0 mage-os/module-admin-grids:1.0.0
bin/magento module:enable MageOS_AdminExperienceCore MageOS_AdminNavigation MageOS_AdminForms \
    MageOS_AdminCategories MageOS_AdminGrids MageOS_AdminCatalog
bin/magento setup:upgrade
bin/magento cache:clean
```

Verify that the lockfile includes the five pilot modules and the shared Admin Catalog module required by Categories. Quick Look, Bulk Edit and Drafts stay outside the pilot.

The local index uses absolute file URLs. Keep its directory in place for the trial. Never commit a trial application's local repository setting or lockfile to a deployment. For a different selection, use the package names in the [module list](../README.md). Draft recovery requires a separate install of `mage-os/module-admin-drafts`.

## Staging for distribution

1. Confirm the source revision, approved tag, package ownership and hosting location with release engineering. Build with `python3 dev/build.py "$VERSION" "dist/$VERSION" --base-url "$ARCHIVE_DIRECTORY_URL"` using an HTTPS directory. This changes the URLs in the index after local verification. It performs no upload.
2. Check the ZIP hashes against a second build with the same toolchain. The index digest depends on its URLs. Preserve the source SHA, tooling versions and checksums. Keep published archives immutable.
3. Have the distribution repository ingest the approved ZIPs and corresponding metadata. The generated `packages.json` describes one build. Merge versions through the repository’s usual publication process so prior versions stay available. A GitHub tag alone cannot register nine nested Composer manifests.
4. Verify downloads and a clean install using the real package repository, with no path overrides or synthetic replacements. Confirm the exact versions in the lockfile, then exercise module enablement, DI compilation, static deployment, permissions and rollback in [the release plan](rfc/release-plan.md). Keep the local preview separate from the published channel.
