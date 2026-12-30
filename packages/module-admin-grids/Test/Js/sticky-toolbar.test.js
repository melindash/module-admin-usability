/**
 * Copyright © Mage-OS. All rights reserved.
 * See COPYING.txt for license details.
 */
define(['uiClass', 'MageOS_AdminGrids/js/mixin/toolbar'], function (Class, toolbar) {
    'use strict';

    describe('Sticky grid toolbar', function () {
        var Toolbar = toolbar(Class.extend({
            onTableWidthChange: function () {},
            updateRightCap: function () {
                return this;
            }
        }));

        it('waits for the right cap before positioning it', function () {
            var sticky = new Toolbar();

            sticky._tableWidth = 900;
            sticky._toolbarWidth = 600;
            expect(function () {
                sticky.onTableWidthChange();
                sticky.updateRightCap();
            }).not.toThrow();
            sticky.$rightCap = document.createElement('span');
            sticky.onTableWidthChange();
            expect(sticky.$rightCap.style.translate).toBe('300px');
        });
    });
});
