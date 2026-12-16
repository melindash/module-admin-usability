# MageOS_AdminExperienceCore

Core provides browser preferences, editor lifecycle hooks and successful-save notifications for admin features. It can run independently of all feature modules and has no catalog, CMS or customer dependencies of its own. It adds no routes, database tables or background requests.

## Installation

Install `mage-os/module-admin-experience-core` from this package directory or copy the directory into `app/code/MageOS/AdminExperienceCore`. Enable `MageOS_AdminExperienceCore`, run the normal Magento upgrade and refresh admin static assets. Enable dependent modules after Core. Disable them before disabling Core.

## Preference lists

The admin layout renders a hidden context in `after.body.start` when the current admin has a positive user ID. The context is independent of the menu, record and editor. Keep that container in custom admin themes.

```js
define(['MageOS_AdminExperienceCore/js/personal-list'], function (preferences) {
    'use strict';

    return function () {
        return preferences.create('product.fields');
    };
});
```

Create the list when the feature mounts. Each instance captures its owner at creation. `read()` returns a copy of the list. `write(ids)` updates the in-memory list and returns whether persistence succeeded. If the scope is missing or storage is blocked, changes live only in that instance. `swap(ids, first, second)` swaps two known identifiers in place without disturbing other entries.

Use stable identifiers only. Keep customer data, record values, signed URLs and session keys out of preferences. Browser storage is local to the origin and accessible to scripts on that origin. Enforce authorization on the server.

The standard key is `mageos.admin.<scope>.<name>`. Consumers with an existing key format may supply a function of the scope instead of a name. Menu favorites retain `admin.menu.favorites.<scope>`. Core maps the original `MageOS_AdminUsability/js/personal-list` path to this helper for existing consumers.

## Editor lifecycle

Use `MageOS_AdminExperienceCore/js/editor-lifecycle` to attach independent `data-mage-init` components to the same toolbar trigger. Each initializer runs once per mounted trigger, regardless of load order. Only the component that owns a feature should receive its settings.

```js
define(['MageOS_AdminExperienceCore/js/editor-lifecycle', 'uiRegistry'], function (lifecycle, registry) {
    'use strict';

    return lifecycle.hook(function (config, trigger, editor) {
        registry.get(editor.form, function (form) {
            if (!editor.active()) {
                return;
            }
            var subscription = form.elems.subscribe(function () {
                // Update this feature as fields change.
            });

            editor.onDispose(function () {
                subscription.dispose();
            });
        });
    });
});
```

The shared handle contains `form`, `type`, `recordId` and `storeId`. Use `active()` in delayed callbacks. Knockout cleanup ends the lifetime and runs disposal callbacks in reverse order. Call `lifecycle.disposeWithin(toolbar, true)` just before replacing a toolbar after a confirmed discard and a validated response. The boolean passed to each cleanup callback distinguishes discard from ordinary removal. Leave the existing editor mounted after cancelled or failed navigation.

## Successful saves

Core observes matching native admin save events for products, categories, customers, CMS pages and blocks. A full form reports its first successful save in the request. Inline editing reports each committed row once. A custom single-record editor calls `MageOS\AdminExperienceCore\Model\EditorSaves::notify($type, $id, $store)` after its write succeeds. Use one delivery path per operation. Bulk updates and failed validation have no notification.

Implement `MageOS\AdminExperienceCore\Api\SaveListenerInterface` and add a uniquely named item to the `listeners` argument of `EditorSaves` in the consuming module's `etc/adminhtml/di.xml`. A proxy lets Magento defer construction until dispatch. Each listener receives a record type, positive ID, store ID and nullable recovery receipt. The type is `catalog_product`, `catalog_category`, `customer`, `cms_page` or `cms_block` for native saves. Only full form saves forward a submitted receipt. Treat it as opaque, untrusted input. Keep field values, URLs and record labels out of notifications.

Listeners may update secondary state such as history and draft cache. Each runs independently, and an exception leaves the committed save successful. Perform validation and permission checks in the original write path.
