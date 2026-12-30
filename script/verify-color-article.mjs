import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "playwright-core";
const base=process.env.TEST_BASE||"http://127.0.0.1:8765";
const file="article-color-psychology.html";
const html=fs.readFileSync(file,"utf8");
const doc=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
assert.equal(doc["@type"],"BlogPosting");
assert.equal(doc.datePublished,"2026-12-27");
assert.equal(doc.mainEntityOfPage["@id"],"https://abilitiesads.com/"+file);
assert.match(html,/content="index, follow, max-image-preview:large"/);
assert.match(fs.readFileSync("sitemap.xml","utf8"),/article-color-psychology\.html/);
const paths=["hero","context","saturation","fit"].flatMap(n=>["article_photo/color-"+n+".webp","article_photo/mobile/color-"+n+".webp"]);
for(const p of paths)assert.ok(fs.statSync(p).size>0,p);
assert.ok(doc.image.every(u=>paths.includes(u.replace("https://abilitiesads.com/",""))));
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length);
for(const m of html.matchAll(/href="#([^"]+)"/g))assert.ok(ids.includes(m[1]),m[1]);
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:["--no-sandbox"]});
try{
 for(const [device,viewport] of [["mobile",{width:390,height:844}],["desktop",{width:1440,height:900}]]){
  const page=await browser.newPage({viewport,reducedMotion:"reduce"});
  const errors=[],bad=[];
  page.on("pageerror",e=>errors.push(String(e)));
  page.on("response",r=>{if(r.status()>=400&&r.url().startsWith(base)&&!r.url().includes("favicon"))bad.push(r.url()+": "+r.status())});
  let r=await page.goto(base+"/Articles.html",{waitUntil:"domcontentloaded"});assert.equal(r.status(),200);
  const card=page.locator('a.article-service-image[href="./'+file+'"]');assert.equal(await card.count(),1);
  await card.scrollIntoViewIfNeeded();
  await card.locator("img").evaluate(img=>img.decode());
  await card.click();await page.waitForURL("**/"+file);
  await page.evaluate(()=>document.fonts.ready);
  const result=await page.evaluate(async()=>{
    const pictures=[...document.querySelectorAll("picture[data-image] img")];
    for(const img of pictures){img.loading="eager";await img.decode()}
    const css=el=>{const s=getComputedStyle(el);return [s.fontFamily,s.fontSize,s.fontWeight,s.lineHeight]};
    return {pics:pictures.map(img=>({url:img.currentSrc,w:img.naturalWidth,h:img.naturalHeight,alt:img.alt})),overflow:document.documentElement.scrollWidth>innerWidth+2,refs:document.querySelectorAll(".references li").length,toc:document.querySelectorAll("#articleToc a").length,headline:css(document.querySelector("h1")),paragraph:css(document.querySelector(".article-section p")),font:document.fonts.check("16px Vazirmatn")};
  });
  assert.equal(result.pics.length,4);assert.equal(result.refs,10);assert.equal(result.toc,12);assert.ok(result.font);assert.equal(result.overflow,false);
  for(const img of result.pics){assert.ok(img.alt);assert.match(img.url,/\.webp(?:\?|$)/);assert.equal(img.w,device==="mobile"?768:1536);assert.equal(img.h,device==="mobile"?512:1024);assert.equal(img.url.includes("/mobile/"),device==="mobile")}
  await page.locator('#articleToc a[href="#references"]').click();await page.waitForURL(/#references$/);assert.equal(await page.locator("#references").count(),1);
  await page.screenshot({path:"color-article-"+device+".png",fullPage:true});
  await page.goto(base+"/article-visual-attention-video.html",{waitUntil:"domcontentloaded"});await page.evaluate(()=>document.fonts.ready);
  const original=await page.evaluate(()=>{const css=el=>{const s=getComputedStyle(el);return [s.fontFamily,s.fontSize,s.fontWeight,s.lineHeight]};return {headline:css(document.querySelector("h1")),paragraph:css(document.querySelector(".article-section p"))}});
  assert.deepEqual(result.headline,original.headline,device+" headline typography");assert.deepEqual(result.paragraph,original.paragraph,device+" paragraph typography");
  assert.deepEqual(errors,[],device+" page errors");assert.deepEqual(bad,[],device+" HTTP errors");
  console.log("COLOR_ARTICLE_PASS "+JSON.stringify({device,...result,previousArticleFontMatch:true}));
  await page.close();
 }
} finally { await browser.close(); }
