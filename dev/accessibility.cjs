// Exercise the deployed CSS behavior that cannot be checked in unstyled Jasmine fixtures.
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

module.exports = async function checkAccessibility(page, platform, assets) {
    const source = 'web/css/source/variables';
    const admin = path.join(platform, 'app/design/adminhtml/Magento/backend', source);
    const lib = path.join(platform, 'lib/web/css/source/lib/variables');
    const styles = [
        "@baseDir: ''; @validation__color: red;",
        ...[lib, admin].flatMap(dir => ['_colors.less', '_typography.less'].map(file =>
            fs.readFileSync(path.join(dir, file), 'utf8'))),
        fs.readFileSync(path.join(assets.get('MageOS_AdminForms')[0], 'css/source/_field-tools.less'), 'utf8')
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
};
