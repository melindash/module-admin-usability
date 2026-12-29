# Admin Experience verification

The [Community Edition pilot](pilot.md) includes Core, Navigation, Forms, Categories and Grids. Categories requires the shared Admin Catalog module. The full suite adds Quick Look, Bulk Edit and Drafts. The results below distinguish those installations because the optional packages change the editor and grid workflows.

## Automated checks

[GitHub Actions run 50109746533](https://github.com/melindash/module-admin-usability/actions/runs/50109746533) passed at `af0037f` against [Mage-OS source f145638](https://github.com/mage-os/mageos-magento2/tree/f1456382a38d222e91c43778f71b2fe5a26fbc81) on PHP 8.4. The workflow builds nine ZIPs, installs the pilot via Composer, compiles it, runs integration tests, adds the optional modules and repeats compilation and integration testing. It uses MariaDB 11.8 and OpenSearch 2.19.3.

| Check | Result | Coverage |
| --- | --- | --- |
| Unit and browser tests | 186 PHP tests, 143 Jasmine specs | PHP services and JavaScript behavior in isolated admin components |
| Packaging | 3 archive tests, 48 XML validations | Twelve source selections, matching dependency versions, archive timestamps and Magento schemas |
| Installed pilot | 9 tests, 19 assertions | Category POST, form keys, permissions, recent edits and product grid and form controls |
| Installed full suite | 20 tests, 54 assertions, including the pilot checks | Draft ownership and recovery, preview replay, stale updates, checked rows and category reordering |

See [how to run the tests](../../README.md#tests). These checks run on pull requests and pushes to main. The following audits were separate exercises on disposable installations with synthetic data. Revision IDs identify the changes under test.

## Compatibility and audit results

| Area | Tested configurations and outcomes | Limits |
| --- | --- | --- |
| Desktop browsers · `26e65ea` | Chromium 156.0.8078.79, Firefox ESR 153.5.1 and WebKitGTK 2.52.6 on Linux with Magento/backend. Each passed 38 installed pilot checks, 48 full-suite checks and 143 Jasmine specs. The 258 installed checks include keyboard dismissal, focus return, category history and grid navigation. | WebKitGTK does not establish Safari support on macOS or iOS. Touch input needs separate review. |
| Accessibility · `eb53b4b` | On each of Magento/backend and M137, 79 interaction checks passed alongside 28 axe scans. Retested dialog sizing, control names, contrast, keyboard access and focus after undo. | Screen-reader testing with users remains open. These checks do not certify WCAG conformance. |
| Extensions · `47f3ffe` | Checked AvS ScopeHint 2.0.2, Hyvä Admin 2.0.0 and a replacement grid fixture. Quick Look preserved custom cell templates and Bulk Edit hid actions without a compatible handler. With Page Builder on and off across both themes, 400 retired category editors and providers became eligible for garbage collection. | Other extensions, component replacements and load orders need site-specific checks. |
| Concurrent writes · `8300350` | All 141 original checks and 26 additional checks passed after fixing overlapping product updates and stale CMS edits. Retested price and store scope, previews, category order and native CMS editing. | Controller and service tests used MariaDB with synthetic writers. Production contention and custom write handlers remain unmeasured. |
| Privacy and access · `54c7e69` | Across two roles and both installations, 110 PHP checks, 52 browser checks and two web log comparisons passed. Grid return positions are scoped per admin and cleared on sign-out or expiry. Category searches use form-key-protected POST. Customer draft recovery defaults to off. Targeted deletion preserved unrelated cache entries. | Keep request bodies out of logs. The audit covered suite behavior, excluding third-party infrastructure. |
| Installation and rollback · `0df06c1` | The 154 checks covered clean installation, enablement, upgrade, disabling and rollback to native admin. Product and bookmark hashes matched across seven checkpoints. Composer rejected incompatible partial upgrades. | Local ZIPs used a test version. Verify the published packages in an actual generated Community Edition build. |

**Separate core finding.** Rapid sign-out during a pending grid request sometimes produced a JavaScript error on the native installation and the pilot. The [Magento_Ui fix](https://github.com/melindash/mageos-magento2/commit/21191b9ff8de1a36fa1c09c74947ed605ffd90cd) belongs to the platform. Admin Experience does not ship it. The error occurred in 3 of 5 attempts per configuration before the fix and in 0 of 11 native and 0 of 6 pilot attempts with the fix. These small samples illustrate a timing-sensitive reproduction.

## Category switching and other screens

With warm caches, the full suite reduced the 95th percentile of category switching time by 62.8% on Magento/backend and 50.7% on M137. The table reports the 95th percentile in milliseconds.

| Theme | Cache | Native | Full suite | Suite disabled | Full suite vs native |
| --- | --- | ---: | ---: | ---: | ---: |
| Magento/backend | Warm | 1,242.6 | 462.1 | 1,250.5 | −62.8% |
| M137 | Warm | 1,257.2 | 620.1 | 1,235.6 | −50.7% |
| Magento/backend | Cleared | 6,702.4 | 2,933.3 | 6,689.8 | −56.2% |
| M137 | Cleared | 6,950.4 | 2,844.3 | 7,021.9 | −59.1% |

The test alternated between two categories named “Sale”. Timing began when the browser clicked the tree node. It ended on the first frame where the expected ID, URL, store and editable name agreed and Save was available. The browser already had the tree open when caches were cleared. This measures editor response. Merchant task time, discovery and error rates require a separate study.

**Dashboard result needs replication.** The first Magento/backend dashboard run exceeded the proposed 5% slowdown limit with the suite enabled (+8.5%) and disabled (+24.3%). A separate 100-round repeat on the same host measured 629.0 ms native, 629.8 ms enabled (+0.1%) and 638.8 ms disabled (+1.6%). The enabled change had a wide 95% paired bootstrap interval from −9.9% to +10.3%. Keep the runs separate and repeat on an independent host before deciding defaults.

The other warm screens stayed within the proposed 5% limit in the primary series. Compared with native, the full suite changed the 95th percentile for configuration, orders and products by −0.9%, +1.3% and −0.8% on Magento/backend and −5.3%, −6.1% and −0.6% on M137. The M137 dashboard changed by +2.6%. The fixture had only one order.

### Data and method

The [timing data](timings.csv) contain 700 matched rounds and 2,100 durations. Group by series, theme, cache state and scenario. Sort each duration column independently and take rank 48 of 50 for the primary run or rank 95 of 100 for the dashboard repeat. Calculate the percentage change as `100 × (suite_ms / native_ms − 1)` using the two percentiles. The repeat used 10,000 paired resamples with seed 16122026.

- The retest used Magento/backend and M137 1.3.6 with the full suite from `d9c816e` with the three compatibility fixes through `47f3ffe`. Third-party probes ran separately. Native had no suite packages. Disabled had the packages with all eight modules disabled.
- Each round ran three installations concurrently with rotating start order. Warm measurements followed five warm-ups. The primary run covered category switching, dashboard, configuration, orders and products on both themes, with an extra cleared-cache series for categories.
- Chromium 156 at 1440 × 960 drove three PHP 8.4.27 CLI servers sharing four CPUs. Mage-OS used default mode, OPcache, deployed static assets, file caches, MariaDB 11.8.9 and OpenSearch 2.19.3. The fixture had two websites, four store views, 250 products, 25 CMS pages, one order and one customer.

Before recommending defaults, repeat on the exact five-module distribution with PHP-FPM and a representative order volume. Run [merchant tasks T1–T4](../rfc/benchmark-plan.md) with frequent and occasional admins. Keep the technical timings separate from those observations.
