# MageOS_AdminDrafts

Optional recovery for products, categories, customers, CMS pages and CMS blocks. Install this package only if your organization permits temporary storage of unsaved edits, including customer names and email addresses.

## Install

Install matching versions of `MageOS_AdminExperienceCore` and `MageOS_AdminForms`. Copy `packages/module-admin-drafts` to `app/code/MageOS/AdminDrafts` and run these commands from the application root.

```sh
bin/magento module:enable MageOS_AdminExperienceCore MageOS_AdminForms MageOS_AdminDrafts
bin/magento setup:upgrade
bin/magento cache:clean
```

Rebuild generated code and admin static assets as required by your deployment. Navigation and Admin Usability are optional. If upgrading from the combined module, resolve pending edits first and replace Admin Usability with the matching revision. Reload open tabs so they use the new signed `admindrafts/draft/index` route.

## Recover an edit

Wait for **Recovery copy updated** before leaving. Reopen the same record in the same store view with the same account. Choose **Review draft**, compare the changes and choose **Restore selected**. Customer values stay hidden until you choose **Compare**. CMS content restores as a whole, including Page Builder layouts when supported. Review the form and save normally.

Backups use the encrypted Magento server cache and expire 24 hours after the last update. Cache eviction or cleaning can remove them earlier. Drafts retains the previous recovery keys and checks the signed-in user and editor permissions on each request. Customer backups cover only name fields and email. Passwords, file uploads and address dialogs are excluded. A successful native save clears the matching draft. Failed validation and unrelated grid edits leave it available.

## Disable and verify

Save or discard outstanding work before disabling recovery. Run `bin/magento module:disable MageOS_AdminDrafts`, refresh caches and generated assets, and reload open tabs. This removes the backup initializer, endpoint and save listener. It does not immediately purge existing cache entries. Verify that Find a field and undo still work and that the browser sends no draft requests.
