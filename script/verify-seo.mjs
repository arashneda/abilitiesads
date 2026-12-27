import assert from "node:assert/strict";
import fs from "node:fs";
const base = "https://abilitiesads.com/";
const files = fs.readdirSync(".").filter(p => p.endsWith(".html"));
const read = p => fs.readFileSync(p, "utf8");
const sitemap = read("sitemap.xml");
const attrs = tag => Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*["']([^"']*)["']/g)].map(([,k,v])=>[k.toLowerCase(),v]));
let links=0, schemas=0;
function checkPath(value, page) {
  if (value.startsWith(base)) value=value.slice(base.length);
  else if (/^(?:https?:|mailto:|tel:|data:|#|javascript:|\/\/)/i.test(value)) return;
  const path=decodeURIComponent(value.split(/[?#]/)[0].replace(/^\.?\//,""));
  if(path){assert.ok(fs.existsSync(path),page+": "+path);links++;}
}
for (const page of files) {
  const html=read(page), head=html.match(/<head\b[\s\S]*?<\/head>/i)?.[0];
  assert.ok(head,page+": head");
  const tags=[...head.matchAll(/<(?:meta|link)\b[^>]+>/gi)].map(m=>attrs(m[0]));
  const canonical=base+(page==="index.html"?"":page);
  assert.equal(tags.filter(t=>t.rel==="canonical").length,1,page);
  assert.equal(tags.find(t=>t.rel==="canonical").href,canonical,page);
  assert.ok(sitemap.includes("<loc>"+canonical+"</loc>"),page);
  assert.ok(tags.find(t=>t.name==="description")?.content,page);
  for(const key of ["og:title","og:description","og:image","og:url"]){
    const tag=tags.find(t=>t.property===key);assert.ok(tag?.content,page+": "+key);
    if(key==="og:image")checkPath(tag.content,page);
    if(key==="og:url")assert.equal(tag.content,canonical,page);
  }
  assert.ok(tags.find(t=>t.name==="twitter:card")?.content,page);
  for(const m of html.matchAll(/\b(?:href|src|srcset|poster|data-full-src|data-display-src)\s*=\s*["']([^"']+)["']/gi))checkPath(m[1],page);
  for(const m of head.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){
    const j=JSON.parse(m[1]);schemas++;
    for(const image of [].concat(j.image||[]))if(typeof image==="string")checkPath(image,page);
  }
  if(page.startsWith("article-"))assert.match(head,/BlogPosting/,page);
}
assert.match(read("robots.txt"),/Sitemap: https:\/\/abilitiesads\.com\/sitemap\.xml/);
console.log("PASS: "+files.length+" pages, "+links+" local references, "+schemas+" JSON-LD blocks.");
