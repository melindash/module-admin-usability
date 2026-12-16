# Contributing to Admin Experience

Use a focused pull request against `main`. Identify the admin workflow, the affected packages and the smallest selection needed to reproduce the issue. Follow the [Mage-OS contribution guidelines](https://mage-os.org/community/contributing/).

- Keep optional features independent. Update Composer requirements, Magento module sequence and the [install checks](dev/dependencies.py) together when a boundary changes.
- Add a regression test and run the [local checks](README.md#tests). For UI changes, verify keyboard access, restricted roles, native fallback and behavior with adjacent features disabled.
- Update affected package READMEs and include a merchant-facing release note. Use synthetic data in screenshots and logs. Mention any required DevDocs updates.
- Report sensitive issues privately to the repository maintainers. Omit credentials, customer information, recovery content and active admin URLs from public reports.

See the [package guide](docs/packaging.md) for release rehearsals and the [Community Edition integration guide](docs/submission/README.md) for distribution work.
