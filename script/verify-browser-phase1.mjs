import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const browser = await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:["--no-sandbox"]});
const base="http://127.0.0.1:8765";
const results=[];
for(const [device,viewport] of [["mobile",{width:390,height:844}],["desktop",{width:1440,height:900}]]){
 const context=await browser.newContext({viewport});
 const page=await context.newPage();
 const errors=[], requests=[];
 page.on("pageerror", e=>errors.push(String(e)));
 page.on("request",r=>requests.push(r.url()));
 async function go(path){const r=await page.goto(base+path,{waitUntil:"domcontentloaded"});assert.equal(r.status(),200,path);}
 async function visible(selector){await page.locator(selector).waitFor({state:"visible"});}
 async function click(selector){const el=page.locator(selector).first();await el.scrollIntoViewIfNeeded();await el.click({force:true});}
 await go("/Graphic-Design.html");
 await page.waitForFunction(()=>document.querySelector('.service-image img')?.naturalWidth>0);
 assert.ok(!requests.some(u=>/\/Graphicdesign\/\d+\.gif(?:$|\?)/.test(u)),"No original GIF on initial viewport");
 await click('.service-image img[data-full-src="Graphicdesign/001.gif"]');
 await visible("#lightbox.active");
 assert.equal(await page.locator("#lightbox-img").getAttribute("src"),"Graphicdesign/001.gif");
 await page.keyboard.press("Escape");assert.equal(await page.locator("#lightbox-img").getAttribute("src"),null);
 await page.locator("#genreSearch").fill("Book design"); assert.ok(await page.locator(".service-section:visible").count()>0);assert.ok(await page.locator(".service-section:visible").count()<await page.locator(".service-section").count());
 await page.locator("#genreSearch").fill("");
 await go("/Photography.html");
 await page.locator("#genreSearch").fill("Landscape Photography");
 assert.ok(await page.locator(".service-section:visible").count()>0);
 await page.locator("#genreSearch").fill("");
 await click('.service-image img[data-full-src="photo/017.webp"]');
 await visible("#lightbox.active");assert.equal(await page.locator("#lightbox-img").getAttribute("src"),"photo/017.webp");
 await page.keyboard.press("Escape");assert.equal(await page.locator("#lightbox-img").getAttribute("src"),null);
 requests.length=0;
 await go("/addVideoAi.html");
 await page.waitForFunction(()=>document.querySelector('.video-preview img')?.naturalWidth>0);
 assert.ok(!requests.some(u=>/\.mp4(?:$|\?)/i.test(u)),"No MP4 until play");
 assert.equal(await page.locator("#lightbox-video").getAttribute("src"),null);
 await click(".video-preview");await visible("#lightbox.active");
 const src=await page.locator("#lightbox-video").getAttribute("src");assert.match(src,/\.mp4$/i);
 await page.waitForFunction(()=>document.getElementById("lightbox-video").readyState>=1,{},{timeout:20000});
 await page.keyboard.press("Escape");assert.equal(await page.locator("#lightbox-video").getAttribute("src"),null);
 await go("/Articles.html");await page.waitForFunction(()=>document.querySelector(".article-service-image img")?.naturalWidth>0);
 await page.locator(".article-service-image").first().click();await page.waitForURL(/article-visual-attention\.html/);
 assert.equal(await page.locator(".article-hero-image img").first().getAttribute("width"),"1536");
 assert.deepEqual(errors,[],device+" page JS errors");
 results.push({device,checks:"Graphic animation original on click, gallery filters, photography original, video defer/play/release, article link and dimensions"});
 await context.close();
}
await browser.close();
console.log("GRAPHIC_SMOKE_PASS "+JSON.stringify(results));
