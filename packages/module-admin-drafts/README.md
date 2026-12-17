# MageOS_AdminDrafts

Optional recovery for products, categories, CMS pages and CMS blocks. Install this package only if your organization permits temporary storage of unsaved edits. Customer recovery requires a separate opt-in.

## Install

Install matching versions of `MageOS_AdminExperienceCore` and `MageOS_AdminForms`. Copy `packages/module-admin-drafts` to `app/code/MageOS/AdminDrafts` and run these commands from the application root.

```sh
bin/magento module:enable MageOS_AdminExperienceCore MageOS_AdminForms MageOS_AdminDrafts
bin/magento setup:upgrade
bin/magento cache:clean
```

Rebuild generated code and admin static assets as required by your deployment. Reload open tabs so they use the signed `admindrafts/draft/index` route.

## Customer privacy

**Allow Customer Drafts** defaults to **No**. Find a Field and per-field undo still work on customer forms. Review who has access to customer accounts, the encrypted cache and its backups before allowing temporary storage of customer names and email addresses.

To opt in for all store views, go to **Stores → Configuration → Advanced → Admin → Draft Recovery**, set **Allow Customer Drafts** to **Yes** and save the configuration. The corresponding configuration path is `admin/mageos_drafts/customer_enabled`. Refresh the configuration cache and reopen the customer editor.

Set the option back to **No** to stop new customer backups and block access to existing ones. Refresh the configuration cache and reload open forms. Unexpired copies can become available again if you turn recovery back on.

## Recover an edit

Wait for **Recovery copy updated** before leaving. Reopen the same record in the same store view with the same account. Choose **Review draft**, compare the changes and choose **Restore selected**. Customer values stay hidden until you choose **Compare**. CMS content restores as a whole, including Page Builder layouts when supported. Review the form and save normally.

Backups use the encrypted Magento server cache and expire 24 hours after the last update. Cache eviction or cleaning can remove them earlier. Drafts checks the signed-in user and editor permissions on each request. Customer backups cover only name fields and email. Passwords, file uploads and address dialogs are excluded. A successful native save clears the matching draft. Failed validation and unrelated grid edits leave it available.

## Disable and verify

Save or discard outstanding work before disabling recovery. Run `bin/magento module:disable MageOS_AdminDrafts`, refresh caches and generated assets, and reload open tabs. This removes the backup initializer, endpoint and save listener. It does not immediately purge existing cache entries. Verify that Find a field and undo still work and that the browser sends no draft requests.
