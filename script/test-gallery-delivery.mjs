import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright-core';
const manifest=JSON.parse(fs.readFileSync('gallery-performance-manifest.json','utf8'));
assert.equal(manifest.images.length,110);
assert.ok(manifest.result.newCardBytes<manifest.result.previousCardBytes);
assert.ok(manifest.result.photo109.display<manifest.result.photo109.original/5);
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox']});
try {
  for(const viewport of [{width:375,height:667},{width:1440,height:900}]){
    const page=await browser.newPage({viewport});
    const errors=[],bad=[],requests=[];
    page.on('pageerror',e=>errors.push(String(e)));
    page.on('response',r=>{if(r.status()>=400)bad.push(r.url()+' '+r.status());});
    page.on('request',r=>requests.push(new URL(r.url()).pathname));
    await page.goto('http://127.0.0.1:8765/Photography.html',{waitUntil:'load'});
    const cards=page.locator('.service-image img');
    assert.equal(await cards.count(),110);
    for(let i=0;i<110;i++){
      const img=cards.nth(i);
      await img.scrollIntoViewIfNeeded();
      await img.evaluate(async e=>{await e.decode(); if(!e.naturalWidth)throw Error('Missing image '+e.src);});
    }
    const card=page.locator('.service-image img[data-full-src="photo/109.webp"]');
    await card.click();
    await page.waitForFunction(()=>document.querySelector('#lightbox-img').complete&&document.querySelector('#lightbox-img').naturalWidth>0&&document.querySelector('#lb-status').textContent==='');
    assert.equal(new URL(await page.locator('#lightbox-img').getAttribute('src'),page.url()).pathname,'/'+manifest.result.photo109.displayPath);
    assert.ok(!requests.includes('/photo/109.webp'),'Original #109 was requested automatically');
    assert.ok((await page.locator('#lb-full').getAttribute('href')).endsWith('/109.webp'));
    await page.locator('.next').click();
    await page.locator('.prev').click();
    await page.waitForFunction(()=>document.querySelector('#lb-full').href.endsWith('/109.webp')&&document.querySelector('#lb-status').textContent==='');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#lightbox').evaluate(e=>e.classList.contains('active')),false);
    await page.locator('#genreSearch').fill('Nature Photography');
    const visible=await page.locator('.service-section:not(.hide)').count();
    assert.ok(visible>0&&visible<110);
    await page.locator('#genreSearch').fill('');
    assert.equal(await page.locator('.service-section:not(.hide)').count(),110);
    assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);
    const remoteFonts=await page.evaluate(()=>performance.getEntriesByType('resource').filter(r=>r.name.includes('.woff2')).map(r=>r.name));
    assert.ok(remoteFonts.some(u=>u.includes('/fonts/')));
    assert.ok(remoteFonts.every(u=>u.startsWith(locationOrigin())));
    function locationOrigin(){return 'http://127.0.0.1:8765/';}
    console.log('PASS '+viewport.width+'px: all 110 images decode; slider next/previous, close, genre filter, local fonts, no original #109 request, no page/HTTP errors.');
    await page.close();
  }
} finally {await browser.close();}
