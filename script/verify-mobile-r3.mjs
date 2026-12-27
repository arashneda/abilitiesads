import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:["--no-sandbox"]});
const base="http://127.0.0.1:8765",previous="http://127.0.0.1:8766";
const pages=["/","/Services.html","/Photography.html","/Graphic-Design.html","/Web-Design.html","/addVideoAi.html","/Articles.html","/article-visual-attention.html","/article-mental-imagery.html","/article-ai-product-photography.html","/article-visual-complexity-brand-status.html","/article-visual-attention-video.html","/aboutus.html","/contactus.html"];
const targets=["/Photography.html","/Graphic-Design.html","/Articles.html"];
for(const [device,viewport] of [["mobile",{width:390,height:844}],["desktop",{width:1440,height:900}]]){
 const context=await browser.newContext({viewport,deviceScaleFactor:device==="mobile"?1.75:1});
 const p=await context.newPage();const issues=[],checks=[];let requests=[];
 p.on("request",r=>requests.push(r.url()));
 p.on("response",r=>{if(r.url().startsWith(base)&&r.status()>=400)issues.push(r.status()+" "+r.url())});
 p.on("pageerror",e=>issues.push(String(e)));
 for(const page of pages){
   requests=[];const resp=await p.goto(base+page,{waitUntil:"domcontentloaded"});
   assert.equal(resp.status(),200,page);
   await p.evaluate(()=>document.fonts.ready);
   assert.ok(requests.some(r=>r===base+"/css/fonts-local.css"),page+" must load local font CSS");
   if([...targets,"/addVideoAi.html"].includes(page)) assert.ok(requests.some(r=>r.startsWith(base+"/fonts/")&&r.endsWith(".woff2")),page+" must load a local font");
   assert.ok(!requests.some(r=>/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(r)),page+" must not contact Google Fonts after localization");
   if([...targets,"/addVideoAi.html"].includes(page))assert.ok(!requests.some(r=>r.includes("font-awesome")),page+" must not fetch external icons");
   if(targets.includes(page)){
     const pic=p.locator("picture.mobile-preview img").first();await pic.scrollIntoViewIfNeeded();
     await p.waitForFunction(()=>document.querySelector("picture.mobile-preview img")?.naturalWidth>0);
     const src=await pic.evaluate(el=>el.currentSrc);
     assert.equal(src.includes("/mobile/"),device==="mobile",page+" responsive source "+src);
     const after=await pic.boundingBox();
     // Compare gallery card image geometry before/after; layout should not move by more than five px.
     const prior=await context.newPage();await prior.goto(previous+page,{waitUntil:"domcontentloaded"});
     await prior.evaluate(()=>document.fonts.ready);
     const sel=page==="/Articles.html"?".article-service-image img":".service-image img";
     const img=prior.locator(sel).first();await img.scrollIntoViewIfNeeded();
     const before=await img.boundingBox();await prior.close();
     assert.ok(Math.abs(before.width-after.width)<=5&&Math.abs(before.height-after.height)<=5,page+" image geometry "+JSON.stringify({before,after}));
     checks.push({page,src:src.replace(base,""),geometry:{width:Math.round(after.width),height:Math.round(after.height)}});
   }
 }
 assert.deepEqual(issues,[],device+" page JS/local HTTP errors");
 console.log("R3_BROWSER "+JSON.stringify({device,pages:pages.length,responsive:checks,issues}));
 await context.close();
}
await browser.close();
