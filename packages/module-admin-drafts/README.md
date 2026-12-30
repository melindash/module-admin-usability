# MageOS_AdminDrafts

Optional recovery for products, categories, CMS pages and CMS blocks. Install this package only if your organization permits temporary storage of unsaved edits. Customer recovery requires a separate opt-in.

Open **Review draft** and narrow the browser window. The dialog should stay in view with focus inside it. Escape returns to **Review draft**.

## Install

Install matching versions of `MageOS_AdminExperienceCore` and `MageOS_AdminForms`. Copy `packages/module-admin-drafts` to `app/code/MageOS/AdminDrafts` and run these commands from the application root.

```sh
bin/magento module:enable MageOS_AdminExperienceCore MageOS_AdminForms MageOS_AdminDrafts
bin/magento setup:upgrade
bin/magento cache:clean
```

Rebuild generated code and admin static assets as required by your deployment. Reload open tabs so they use the signed `admindrafts/draft/index` route.

### Upgrade from cache storage

Earlier previews kept drafts in Magento's cache. Those copies are not moved to the table and can no longer be restored. Ask admins to save their work before upgrading. The old copies expire within 24 hours, or sooner with `bin/magento cache:flush`. Reload open editor tabs, because backups from a page opened before the upgrade are refused.

## Customer privacy

**Allow Customer Drafts** defaults to **No**. Find a Field and per-field undo still work on customer forms. Review who has access to customer accounts, the Magento database and its backups before allowing temporary storage of customer names and email addresses.

To opt in for all store views, go to **Stores → Configuration → Advanced → Admin → Draft Recovery**, set **Allow Customer Drafts** to **Yes** and save the configuration. The corresponding configuration path is `admin/mageos_drafts/customer_enabled`. Refresh the configuration cache and reopen the customer editor.

Set the option back to **No** to stop new customer backups and block access to existing ones. Refresh the configuration cache and reload open forms. Unexpired copies can become available again if you turn recovery back on.

## Recover an edit

Wait for **Recovery copy updated** before leaving. Reopen the same record in the same store view with the same account. Choose **Review draft**, compare the changes and choose **Restore selected**. Customer values stay hidden until you choose **Compare**. CMS content restores as a whole, including Page Builder layouts when supported. Review the form and save normally.

Backups are encrypted in the `mageos_admin_draft` database table and expire 24 hours after the last update. They survive cache flushes. Magento cron deletes expired copies every hour. Deleting an admin account also deletes its copies. Deleting a customer, including through customer import, deletes every admin’s copies of that customer and refuses new ones from open tabs. Copies from the New Customer form are not linked to a customer and expire on their own.

Database dumps, including copies made for staging, contain up to 24 hours of encrypted drafts. Exclude `mageos_admin_draft` from dumps that leave production, or run the purge command on the copy.

Drafts checks the signed-in user and editor permissions on each request. Customer backups cover only name fields and email. Passwords, file uploads and address dialogs are excluded. A successful native save clears the matching draft. Failed validation and unrelated grid edits leave it available.

## Delete recovery copies

For a single draft, reopen the record in the original store view with the same admin account. Choose **Review draft → Discard draft** and confirm. Reopen the record to verify that the review prompt is gone.

For site-wide deletion, keep the module enabled until the purge finishes. Ask admins to save any work they want to keep, close affected tabs and let outstanding backup requests finish. For customer data, turn off **Allow Customer Drafts** and refresh the configuration cache first. An open editor with backup permission can create a new copy after deletion.

Choose one command from the application root. Each command deletes unsaved recovery data immediately for **every admin account** on this installation.

| Scope | Command |
| --- | --- |
| Customer form copies only | `bin/magento mageos:admin-drafts:purge customer` |
| Recovery copies for all supported forms | `bin/magento mageos:admin-drafts:purge all` |

The command deletes rows from `mageos_admin_draft`. It leaves saved records alone. A customer-only purge targets the customer editor. It cannot identify customer details entered in unrelated fields such as CMS content. Retention policies for infrastructure snapshots and backups still apply.

Check the command exit status. In a disposable environment, create a customer copy and a product copy using synthetic data. After a customer-only purge, verify that the product copy remains and the customer prompt stays absent even after re-enabling customer recovery. After a full purge, verify that neither prompt reappears. Use the same account, record and store view for each check. Return customer recovery to its intended setting.

## Disable and verify

Save or discard outstanding work before disabling recovery. Run `bin/magento module:disable MageOS_AdminDrafts`, refresh caches and generated assets, and reload open tabs. This removes the backup initializer, endpoint and save listener. The next `bin/magento setup:upgrade` drops the `mageos_admin_draft` table and every draft in it. Run it before removing the package or rolling back to a version without the table. Otherwise the table and its drafts stay in the database with no expiry. Verify that Find a field and undo still work and that the browser sends no draft requests.
