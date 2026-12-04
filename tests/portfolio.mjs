import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve, extname, basename } from 'node:path';
import { chromium } from 'playwright';

const root = resolve('docs');
const mime = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.mjs':'text/javascript; charset=utf-8' };
const server = createServer(async (req,res) => {
  try {
    const pathname = new URL(req.url,'http://127.0.0.1').pathname;
    const file = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(root + '/')) { res.writeHead(403).end(); return; }
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type':mime[extname(file)] || 'application/octet-stream' }).end(data);
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
const url = 'http://127.0.0.1:' + server.address().port;
await mkdir('test-output',{recursive:true});
const browser = await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors = [];
try {
  const desktop = await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
  desktop.on('pageerror',e=>errors.push(e.message));
  // Serve the exact pinned production module locally, so CDN outages do not
  // make WebGL rendering tests flaky. This tests the real Three.js renderer.
  await desktop.route('https://cdn.jsdelivr.net/npm/three@0.182.0/build/**', async route => {
    const file = basename(new URL(route.request().url()).pathname);
    if (!/^three[.\w-]*\.js$/.test(file)) { await route.abort(); return; }
    const body = await readFile(resolve('node_modules/three/build',file));
    await route.fulfill({status:200,contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},body});
  });
  await desktop.goto(url);
  await desktop.locator('#viewport.ready').waitFor({timeout:30000});
  assert.equal(await desktop.locator('.project').count(),8);
  assert.equal(await desktop.locator('#status').textContent(),'3D ATLAS / ONLINE');
  assert.equal(await desktop.locator('#motion').textContent(),'Resume motion');
  await desktop.screenshot({path:'test-output/desktop.png',fullPage:true});
  await desktop.locator('[data-project="3"]').click();
  assert.match(await desktop.locator('#selection').textContent(),/NEXUS \/ NODE 04/);
  assert.equal(await desktop.locator('.project.selected h3').textContent(),'NEXUS');
  await desktop.locator('#motion').click();
  assert.equal(await desktop.locator('#motion').textContent(),'Pause motion');
  await desktop.locator('#motion').click();
  assert.equal(await desktop.locator('#motion').textContent(),'Resume motion');
  await desktop.screenshot({path:'test-output/selected-node.png'});
  await desktop.close();
  const mobile = await browser.newPage({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:1,reducedMotion:'reduce'});
  mobile.on('pageerror',e=>errors.push(e.message));
  await mobile.route('https://cdn.jsdelivr.net/**',route=>route.abort());
  await mobile.goto(url);
  await mobile.getByText('STATIC ATLAS / 3D UNAVAILABLE',{exact:true}).waitFor();
  assert.equal(await mobile.locator('.project').count(),8);
  assert.equal(await mobile.locator('#fallback').isVisible(),true);
  assert.equal(await mobile.locator('#motion').isVisible(),false);
  assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true,'mobile horizontal overflow');
  assert.equal(await mobile.locator('.project a').count(),8);
  await mobile.screenshot({path:'test-output/mobile-fallback.png',fullPage:true});

  // The distributable file must work without an HTTP server or internet.
  const offline = await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
  await offline.context().setOffline(true);
  await offline.goto(new URL('../offline-preview/ZeroSixLab-Atlas.html',import.meta.url).href);
  await offline.locator('#viewport.ready').waitFor({timeout:30000});
  await offline.locator('[data-project="7"]').click();
  assert.match(await offline.locator('#selection').textContent(),/BILLORA \/ NODE 08/);
  await offline.screenshot({path:'test-output/offline-preview.png'});
  await offline.close();
  assert.deepEqual(errors,[]);
  console.log('PASS: real Three.js renderer, node selection, reduced motion, pause/resume, mobile fallback and links');
} finally {
  await browser.close();
  await new Promise(resolve=>server.close(resolve));
}
