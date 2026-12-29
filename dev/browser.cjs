// Run Jasmine with Magento's RequireJS loader in an isolated admin document.
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const platform = path.resolve(process.env.MAGENTO_ROOT);
const packages = path.resolve(__dirname, '../packages');
const magento = path.join(platform, 'app/code/Magento');
const assets = new Map();
const specs = [];
const configs = [
    'Theme/view/base', 'Translation/view/base', 'Theme/view/adminhtml', 'Backend/view/adminhtml', 'Ui/view/base'
].map(dir => path.join(magento, dir, 'requirejs-config.js'));

for (const name of fs.readdirSync(packages).sort()) {
    const dir = path.join(packages, name);
    const manifest = require(path.join(dir, 'composer.json'));
    if (manifest.type !== 'magento2-module') continue;
    const id = Object.keys(manifest.autoload['psr-4'])[0].split('\\').filter(Boolean).join('_');
    const view = path.join(dir, 'view/adminhtml');
    if (!fs.existsSync(view)) continue;
    assets.set(id, [path.join(view, 'web')]);
    const config = path.join(view, 'requirejs-config.js');
    if (fs.existsSync(config)) configs.push(config);
    assets.set('spec-' + id, [path.join(dir, 'Test/Js')]);
    for (const file of fs.readdirSync(path.join(dir, 'Test/Js')).sort()) {
        if (file.endsWith('.test.js')) specs.push('spec-' + id + '/' + file.slice(0, -3));
    }
}

function asset(url) {
    const [prefix, ...parts] = url.slice(1).split('/');
    let roots = assets.get(prefix);
    if (/^Magento_\w+$/.test(prefix)) {
        roots = ['adminhtml', 'base'].map(area => path.join(magento, prefix.slice(8), 'view', area, 'web'));
    }
    if (!roots) {
        roots = [path.join(platform, 'app/design/adminhtml/Magento/backend/web'), path.join(platform, 'lib/web')];
        parts.unshift(prefix);
    }
    return roots.map(root => path.join(root, ...parts)).find(file => fs.existsSync(file) && fs.statSync(file).isFile());
}

async function test() {
    const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH});
    try {
        const page = await browser.newPage({viewport: {width: 1400, height: 960}});
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        page.on('console', message => console.log(message.text()));
        await page.route('**/*', route => {
            const url = new URL(route.request().url());
            if (url.origin !== 'http://localhost') return route.abort();
            if (url.pathname === '/') {
                return route.fulfill({contentType: 'text/html', body:
                    '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
                    '<script>window.FORM_KEY="test";window.BASE_URL="/";window.require={baseUrl:"/"};</script>' +
                    '<script src="/requirejs/require.js"></script><script src="/mage/requirejs/mixins.js"></script>' +
                    '</head><body></body></html>'});
            }
            // Static deployment generates an empty dictionary for the default test locale.
            if (url.pathname === '/js-translation.json') return route.fulfill({json: {}});
            const file = asset(url.pathname);
            if (file) return route.fulfill({path: file});
            errors.push('Missing asset ' + url.pathname);
            return route.fulfill({status: 404, body: ''});
        });
        await page.goto('http://localhost/');
        for (const config of configs) {
            await page.addScriptTag({content: '(function(){\n' + fs.readFileSync(config, 'utf8') +
                '\nrequire.config(config);})();'});
        }
        for (const script of ['jasmine', 'jasmine-html', 'boot0']) {
            await page.addScriptTag({path: require.resolve('jasmine-core/lib/jasmine-core/' + script + '.js')});
        }
        const result = await page.evaluate(async names => {
            await new Promise((resolve, reject) => {
                setTimeout(() => reject(new Error('RequireJS timed out')), 30000);
                require(names, () => resolve(), reject);
            });
            let count = 0;
            const pending = [];
            const env = jasmine.getEnv();
            env.configure({failSpecWithNoExpectations: true});
            env.addReporter({
                specDone(spec) {
                    count++;
                    if (spec.status === 'pending') pending.push(spec.fullName);
                    for (const failure of spec.failedExpectations) console.error(spec.fullName, failure.stack);
                }
            });
            const run = await env.execute();
            pending.forEach(name => console.error('Pending spec', name));
            const status = pending.length ? 'pending' : run.overallStatus;
            return {count, status, failures: run.failedExpectations.map(e => e.message)};
        }, specs).finally(() => errors.forEach(error => console.error(error)));
        console.log('Jasmine', result);
        await require('./accessibility.cjs')(page, platform, assets);
        if (errors.length || !result.count || result.status !== 'passed') process.exitCode = 1;
    } finally {
        await browser.close();
    }
}

test().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
