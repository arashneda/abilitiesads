import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:["--no-sandbox"]});
const base="http://127.0.0.1:8765";
for(const [device,viewport] of [["mobile",{width:390,height:844}],["desktop",{width:1440,height:900}]]){
 const context=await browser.newContext({viewport});
 const p=await context.newPage();const issues=[];let requests=[];
 p.on("request",r=>requests.push(r.url()));
 p.on("pageerror",e=>issues.push(String(e)));
 p.on("response",r=>{if(r.url().startsWith(base)&&r.status()>=400)issues.push(r.status()+" "+r.url())});
 for(const page of ["/Services.html","/Web-Design.html","/aboutus.html"]){
   requests=[];assert.equal((await p.goto(base+page,{waitUntil:"domcontentloaded"})).status(),200);
   await p.evaluate(()=>document.fonts.ready);
   assert.ok(requests.some(r=>r.endsWith("/css/site-icon-pack.css")),page+" no local icon pack");
   assert.ok(!requests.some(r=>r.includes("font-awesome")),page+" external icon request");
   const icon=p.locator(".site-icon:visible").first();await icon.waitFor({state:"visible"});
   assert.ok(await icon.evaluate(i=>getComputedStyle(i).maskImage.startsWith('url("data:image/svg+xml')),page+" icon mask");
 }
 for(const [page,sel,expected] of [
  ["/Graphic-Design.html",'img[data-full-src="Graphicdesign/004.gif"]',"/Graphicdesign/mobile/004.webp"],
  ["/addVideoAi.html",'img[data-deferred-src="videoAi/004.webp"]',"/videoAi/004.webp"]
 ]){
   requests=[];await p.goto(base+page,{waitUntil:"domcontentloaded"});
   if(device==="mobile") {
      const ig=p.locator(sel).first();
      assert.equal(await ig.getAttribute("src"),null,page+" deferred initially");
      assert.ok(!requests.some(r=>r.endsWith(expected)),page+" far asset requested");
      await ig.scrollIntoViewIfNeeded();
      await p.waitForFunction(({page})=>document.querySelector(page)?.naturalWidth>0,{page:page==="/Graphic-Design.html"?'img[data-full-src="Graphicdesign/004.gif"]':'img[data-full-src="videoAi/004.webp"]'});
      assert.ok(requests.some(r=>r.endsWith(expected)),page+" not requested after scroll");
   } else {
      await p.waitForFunction(()=>![...document.querySelectorAll('img[data-deferred-src]')].length);
   }
 }
 assert.deepEqual(issues,[],device+" page errors");
 console.log("R4_RELEASE_SMOKE "+JSON.stringify({device,icons:"local",deferred:"passed",issues}));
 await context.close();
}
await browser.close();
