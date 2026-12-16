# MageOS_AdminExperienceCore

Core provides browser preferences for signed-in admins. It can run independently of Admin Usability and has no catalog, CMS or customer dependencies of its own. It adds no routes, database tables or background requests.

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

The standard key is `mageos.admin.<scope>.<name>`. Consumers with an existing key format may supply a function of the scope instead of a name. Menu favorites retain `admin.menu.favorites.<scope>`. The original Admin Usability AMD path forwards to this helper for existing consumers.
