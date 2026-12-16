# MageOS_AdminGrids

Use the standard Magento grid to find records, keep a column visible and return to the same row after opening a record. Grids adds no write endpoints. Its only dependency within Admin Experience is Core.

## Install

Copy both package directories from the same checkout.

| Source | Destination |
| --- | --- |
| `packages/module-admin-experience-core` | `app/code/MageOS/AdminExperienceCore` |
| `packages/module-admin-grids` | `app/code/MageOS/AdminGrids` |

From the application root, run

```sh
bin/magento module:enable MageOS_AdminExperienceCore MageOS_AdminGrids
bin/magento setup:upgrade
bin/magento cache:clean
```

Rebuild generated code and admin static content as needed for your deployment. If upgrading the earlier combined module, replace the old Admin Usability directory with the matching revision to avoid duplicate mixins. Disable Quick Look and Admin Usability before disabling Grids.

## Working with grids

Products, customers, CMS pages, CMS blocks, orders, invoices, shipments and credit memos support the following controls.

- In **Columns**, choose a field under **Pin column** or select **None**. The choice follows the column when it moves and is saved with the grid view.
- Focus **Edit**, **View** or **Select** in the actions column. Use **↑** and **↓** to move between rows or **Home** and **End** to reach the first and last available controls on the current page. An open actions menu retains its own keyboard behavior.
- Open an Edit or View link in the same tab. Return to the listing with the record still on the page to restore the scroll position and focus. The row is highlighted briefly. The tab keeps the listing name, record ID, scroll coordinates and timestamp in session storage. Positions expire after 30 minutes. Blocked storage leaves normal navigation available.

Standard Magento UI filter panels with more than five visible fields also offer search and up to three shortcuts. The shortcuts favor recently applied fields. Searching the field list leaves your filter values intact.

## Editing integrations

Quick Look supplies product cell editing. Admin Usability supplies bulk actions. Grids works independently of both packages. The Grids actions column renders Magento’s native actions template and accepts an optional `extraActionsTmpl` for an additional control. Quick Look supplies the preview button and edit commands. Bulk editing uses the product mass-action menu and its selection provider.

## Verify

With only Core and Grids, test pinning after a reload, filter search and clearing, arrow keys and a round trip through a native Edit link. Confirm the browser requests no Quick Look or bulk assets. With Quick Look enabled, test returning from a preview and moving between product cells. Enable Admin Usability to check both bulk previews. Check extensions that customize action columns, the product mass-action component or Magento UI templates during upgrades.
