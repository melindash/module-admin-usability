/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
// Preserve the original AMD path for extensions using the combined module.
var config = {
    map: {
        '*': {
            'MageOS_AdminUsability/js/personal-list': 'MageOS_AdminExperienceCore/js/personal-list'
        }
    }
};
