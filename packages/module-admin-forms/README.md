# MageOS_AdminForms

Press **Alt+Shift+F** (**Option+Shift+F** on Mac) to find a field by label, code or section in products, categories, customers, CMS pages and CMS blocks. Use the arrow keys and Enter to open a result. Hover over a label or use the keyboard to star a field. Use **Layout** to personalize sections, review changes to undo individual edits, or follow the validation summary to invalid fields.

## Install field tools alone

Copy these two package directories from the same revision into a Magento application.

| Source | Destination |
| --- | --- |
| `packages/module-admin-experience-core` | `app/code/MageOS/AdminExperienceCore` |
| `packages/module-admin-forms` | `app/code/MageOS/AdminForms` |

From the application root, run

```sh
bin/magento module:enable MageOS_AdminExperienceCore MageOS_AdminForms
bin/magento setup:upgrade
bin/magento cache:clean
```

Rebuild generated code and admin static assets as required by your deployment. If upgrading from the combined module, replace the old Admin Usability directory with the matching revision to avoid duplicate toolbar buttons and outdated scripts.

## Preferences and recovery

Field favorites and layout choices use the existing per-admin browser keys. Undo applies to supported fields in the open form. Forms alone sends no recovery requests and keeps no backup of your edits. Install `MageOS_AdminDrafts` separately if you need to recover changes after a reload.

To remove the field tools, save open edits and disable Drafts first if enabled. Run `bin/magento module:disable MageOS_AdminForms`, refresh caches and rebuild assets. Keep Core enabled for any remaining features.

## Verify

With only Core and Forms enabled, open each supported editor. Confirm there is one **Find a field** button. Search for a field, change its value and undo the change. Verify that a starred field survives a reload and the browser made no draft requests. Enable Drafts and repeat to check that only one recovery notice appears.
