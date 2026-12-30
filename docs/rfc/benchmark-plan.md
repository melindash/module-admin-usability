# Benchmark plan

## What would count as an improvement?

**Study proposal.** We have no controlled evidence yet of task-time savings or a reduction in errors. Agree on the following thresholds before collecting comparative data.

### Compare two configurations

- **A · Baseline.** A clean, supported Mage-OS Community Edition installation with the suite absent. Use the best native workflow available, including existing mass actions and browser shortcuts.
- **B · Candidate.** The same release, data snapshot, roles, theme, browser, host and cache conditions with the candidate packages enabled. For the first pilot, run T1–T4 with Core, Navigation, Forms, Categories, Grids and the Admin Catalog module installed together. Score T1 and T3 separately as the two primary tasks. Record the exact Git SHA, package versions, feature flags and patches for both.
- **C · Disabled check.** Install the candidate and disable the feature. Compare with A for missing native actions, UI errors, unexpected requests, residual writes and load regressions.

### Proposed decision criteria

| Measure | Proposed condition to advance |
| --- | --- |
| Time to a correct result | For each phase's primary task, median paired improvement of at least 20% with a 95% bootstrap interval above zero. |
| Correct completion | At least 90% in B, no lower than A on any primary task. Investigate failures in each experience group. |
| Category response | For repeated switches, at least 25% lower warm p95 from activation to the correct, usable field. Record cold performance separately. |
| Other pages | No more than 5% increase in warm p95 time to usable content on unaffected screens. No new background requests with the feature off. |
| Recovery and safety | All scripted recovery cases pass. Stop on any unauthorized disclosure, wrong-scope write, unintended publication, silent data loss or keyboard trap. |

**Decision rule.** Use task time for phases 1–3. Phase 4 uses recovery correctness and safety as its primary criteria. Apply correctness, accessibility and regression checks throughout. If evidence is inconclusive, keep the feature optional, report uncertainty and repeat the test. A faster median cannot outweigh an unsafe result.

## Repeatable merchant tasks

Use a disposable catalog with two websites, two store views per website, a six-level category path, duplicate “Sale” names under different parents and at least 250 products. Include locked and inherited fields, a configurable product, two currencies, 25 CMS records, test customers and a page with a nested Page Builder row. Use synthetic data only.

| ID | Starting point and instruction | Independent success check |
| --- | --- | --- |
| T1 · Phase 1 primary | From Dashboard, open the named product and locate Meta Title. Repeat on a second matched product. | Correct record, scope and editable field in focus. Verify no write. |
| T2 · Phase 1 | Start with three invalid fields in collapsed sections. Submit, find and correct all three. | Native validation passes. Unrelated fields and inherited settings are unchanged. |
| T3 · Phase 2 primary | From the category root, visit both Sale nodes in a specified order, return to the first and locate its description. | Verify IDs, parent paths, editor, URL and store. Repeat separately with a dirty form and cancel the switch. |
| T4 · Phase 2 | Filter by SKU, review a product in the middle of page two and return to the same row. | Correct filter, page and product visible. Record focus location and horizontal scroll. |
| T5 · Phase 3 primary | Change the names of five consecutive simple products in one store view. Reopen the grid. | Exactly five intended overrides. Compare other store views and prices against the fixture. |
| T6 · Phase 3 | Assign a category to 20 products across two pages. Exclude two, then repeat with a deliberately stale assignment. | Compare the exact links and positions. Preserve exclusions and out-of-tree links. Candidate must flag the stale preview. |
| T7 · Phase 4 primary | Edit CMS content, wait for the backup indicator, interrupt the session and reopen. Restore just the body, edit again and save. | Reopen the persisted record. Verify text, links and editable layout structure. No write before Save. Confirm the draft cleared. |

**Fault cases.** Repeat T7 for rich text, HTML directives and Page Builder. Test immediate interruption before backup, timeout, offline retry, another admin, customer masking, changed baselines, competing tabs, a cache flush, a failed database write, stopped cron and size limits. Expect an honest warning or safe refusal when recovery is unavailable. Treat a missing native recovery workflow as unavailable, never as a zero-second baseline.

## Collection and analysis

### People and procedure

Recruit 12–16 participants for a pilot, balanced between frequent and occasional admins. Obtain consent. Assign half of each group to A then B and half to B then A. Rotate equivalent fixture sets and task order. Use the same short introduction and one unscored practice task. Measure first discovery separately from repeat use with favorites configured.

Start timing when the instruction appears and the starting screen is usable. Stop at the first independently verified correct result. End an attempt after five minutes, help from the facilitator or abandonment. Keep failed attempts in the completion denominator. Reset fixtures and preferences between conditions. Record assistance, retries, actions, errors and a 1–7 ease rating after each task.

### Technical runs

Run at least 50 measured repetitions per condition, scenario and cache state after five unmeasured warm-ups for warm runs. Interleave A and B. For cold runs reset browser and application caches to the same documented state. Record throttling, PHP mode, indexes, catalog size, static asset mode, browser and hardware. Repeat on the bundled backend theme and M137.

Instrument activation to the first frame where the expected ID, store, form value and enabled control agree. Count document loads, editor requests, transferred bytes, failed requests and long tasks. Separately check the dashboard, an order grid and a configuration page. Test keyboard-only use, focus return, zoom and screen readers. Retain timings and aggregate counts. Exclude session keys, payloads, names and signed URLs.

### Score and publish

Use the [blank recording sheet](observations.csv) for one row per attempt. Use a pseudonymous participant or automation run ID. Group by task, experience, theme and condition. For successful pairs, compute each participant's median duration per condition and then **100 × (A − B) / A**. Report the median of those percentages and a 95% interval from 10,000 participant-level resamples with a recorded seed. Count and explain unpaired attempts. Report completion for everyone and repeat the time analysis with failures scored at the time limit.

For automated runs, report median and nearest-rank p95 per condition. Publish sample counts, raw anonymized observations, scripts, exact builds, misses, uncertainty and regressions. A reviewer other than the implementer should reproduce the results before recommending a default.

[Return to the plan](README.md) · [Review the release plan](release-plan.md)
