// Run: npm install --no-save playwright@1.51.1 leaflet@1.9.4
// npx playwright install chromium && node tests/map-browser.cjs
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../my-website');
const leaflet = path.dirname(require.resolve('leaflet/dist/leaflet.js'));
const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+fX1sAAAAASUVORK5CYII=', 'base64');
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'};
const server = http.createServer((req,res) => {
    const file = path.join(root, req.url === '/' ? 'index.html' : new URL(req.url,'http://localhost').pathname);
    if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    fs.readFile(file,(err,data) => {
        if (err) { res.writeHead(404).end(); return; }
        res.writeHead(200,{'Content-Type':mime[path.extname(file)] || 'application/octet-stream'}).end(data);
    });
});
(async () => {
    await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
    let browser;
    try {
        browser = await chromium.launch({headless:true});
        for (const scenario of ['normal','primary-fails','css-fails','js-fails','tiles-fail','mobile']) {
            const page = await browser.newPage({viewport: scenario === 'mobile' ? {width:360,height:740} : {width:1100,height:800}});
            const errors = [];
            let backupRequests = 0;
            page.on('pageerror', error => errors.push(error.message));
            await page.route(/https:\/\/(unpkg\.com|cdn\.jsdelivr\.net)\/.*leaflet\.(js|css)$/, async route => {
                const url = route.request().url();
                const kind = url.endsWith('.js') ? 'js' : 'css';
                const backup = url.includes('cdn.jsdelivr.net');
                if (backup) backupRequests++;
                if ((scenario === 'primary-fails' && !backup) || (scenario === 'css-fails' && kind === 'css') || (scenario === 'js-fails' && kind === 'js')) return route.abort();
                await route.fulfill({path:path.join(leaflet,'leaflet.'+kind),contentType:kind === 'js'?'text/javascript':'text/css',headers:{'Access-Control-Allow-Origin':'*'}});
            });
            await page.route('https://tile.openstreetmap.org/**', route => scenario === 'tiles-fail' ? route.abort() : route.fulfill({body:pixel,contentType:'image/png'}));
            await page.goto('http://127.0.0.1:'+server.address().port+'/');
            await page.waitForFunction(() => document.querySelectorAll('#location-list article').length === 4);
            if (['css-fails','js-fails'].includes(scenario)) {
                await page.waitForFunction(() => document.getElementById('map').hidden && document.getElementById('location-directory').open);
                assert.match(await page.locator('#map-status').innerText(), /组件加载失败/);
            } else {
                await page.waitForFunction(() => document.querySelectorAll('.study-marker').length === 4);
                assert.equal(await page.locator('.leaflet-map-pane').count(),1);
                if (scenario === 'tiles-fail') await page.waitForFunction(() => document.getElementById('map-status').textContent.includes('底图'));
                if (scenario === 'primary-fails') assert.equal(backupRequests,2);
                await page.locator('.study-marker').first().click();
                await page.locator('.leaflet-popup .carousel-img').waitFor();
                const before = await page.locator('.leaflet-popup .carousel-img').getAttribute('src');
                await page.locator('.leaflet-popup .next-btn').click();
                assert.notEqual(await page.locator('.leaflet-popup .carousel-img').getAttribute('src'),before);
                await page.locator('.leaflet-popup .prev-btn').click();
                assert.equal(await page.locator('.leaflet-popup .carousel-img').getAttribute('src'),before);
                if (scenario === 'mobile') assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
            }
            assert.deepEqual(errors,[], scenario);
            console.log('PASS',scenario);
            await page.close();
        }
    } finally { if (browser) await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
