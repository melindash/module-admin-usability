/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['ko', 'mage/translate'], function (ko, $t) {
    'use strict';

    function text(value) {
        return value === null || value === undefined ? '' : String(value);
    }

    function describe(component, value) {
        var option = component.indexedOptions && component.indexedOptions[value],
            map = component.valueMap,
            result = text(value);

        if (option && option.label) {
            return String(ko.unwrap(option.label));
        }
        if (map && map.true !== undefined && map.false !== undefined) {
            if (text(map.true) === result) {
                return $t('Yes');
            }
            if (text(map.false) === result) {
                return $t('No');
            }
        }

        return result.trim() ? result : $t('(empty)');
    }

    // Only offer value-level undo for native, scalar controls. Rich editors, inherited
    // switches and collections can own additional state that a value write cannot restore.
    function supported(field) {
        var component = field.component;

        return !field.disabled && ko.isWriteableObservable(component.value) &&
            'initialValue' in component && !component.multiple &&
            !ko.unwrap(component.readonly) && !ko.unwrap(component.isUseDefault) &&
            !['password', 'file', 'hidden'].includes(component.formElement) &&
            component.inputType !== 'password' &&
            /^(ui\/form\/element\/(input|select|textarea|date|email)|ui\/form\/components\/single\/switcher)$/
                .test(component.elementTmpl);
    }

    return {text: text, supported: supported, describe: describe};
});
