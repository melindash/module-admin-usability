// Exercise the deployed CSS behavior that cannot be checked in unstyled Jasmine fixtures.
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

module.exports = async function checkAccessibility(page, platform, assets) {
    const admin = path.join(platform, 'app/design/adminhtml/Magento/backend/web/css/source/variables');
    const lib = path.join(platform, 'lib/web/css/source/lib/variables');
    const read = (module, file) => fs.readFileSync(path.join(assets.get(module)[0], file), 'utf8');
    const styles = [
        "@baseDir: ''; @validation__color: red;",
        ...[lib, admin].flatMap(dir => ['_colors.less', '_typography.less'].map(file =>
            fs.readFileSync(path.join(dir, file), 'utf8'))),
        read('MageOS_AdminForms', 'css/source/_field-tools.less'),
        read('MageOS_AdminQuickLook', 'css/source/_quick-look.less'),
        read('MageOS_AdminBulkEdit', 'css/source/_bulk-edit.less'),
        'a, .action-tertiary { color: @link__color; }'
    ];
    const css = execFileSync('php', [path.join(platform, 'vendor/bin/lessc'), '-'], {
        input: styles.join('\n'), encoding: 'utf8'
    });
    await page.addStyleTag({content: css});
    await page.evaluate(() => {
        const tools = require('MageOS_AdminForms/js/form/field-tools');
        const trigger = document.createElement('button');
        document.body.append(trigger);
        const panel = tools.panel(trigger, 'test-panel', 'Layout', 'Product form layout', () => {});
        panel.toggle.style.cssText = 'position:fixed;left:1000px;top:500px';
        panel.toggle.click();
    });
    const dialog = page.locator('dialog.test-panel');
    assert.ok((await dialog.boundingBox()).x > 640, 'Open the panel near the desktop trigger');
    for (const width of [640, 320, 1400]) {
        await page.setViewportSize({width, height: 640});
        const {x, y, width: w, height: h} = await dialog.boundingBox();
        assert.ok(x >= 8 && x + w <= width - 8 && y >= 8 && y + h <= 640, 'Panel must fit at ' + width);
        assert.equal(await dialog.locator('button:focus').count(), 1, 'Resizing must preserve focus');
    }
    await page.keyboard.press('Escape');

    // Use the actual templates, including actions normally shown only with a selection.
    for (const [module, template, className] of [
        ['MageOS_AdminQuickLook', 'quick-edit', 'grid-cell-editor'],
        ['MageOS_AdminQuickLook', 'quick-look', 'grid-quick-look'],
        ['MageOS_AdminBulkEdit', 'bulk-edit', 'mageos-bulk-edit']
    ]) {
        const ratios = await page.evaluate(({className, html}) => {
            const root = document.createElement('dialog');
            root.className = className;
            root.innerHTML = html;
            document.body.append(root);
            const values = Array.from(root.querySelectorAll('a, .action-tertiary'), action => {
                const [r, g, b] = getComputedStyle(action).color.match(/\d+/g).map(channel => {
                    const c = Number(channel) / 255;
                    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
                });
                return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
            });
            root.remove();
            return values;
        }, {className, html: read(module, 'template/grid/' + template + '.html')});
        assert.ok(ratios.length && ratios.every(ratio => ratio >= 4.5), template + ' action contrast on white');
    }
    console.log('Passed dialog resize, focus and text contrast checks');
};
