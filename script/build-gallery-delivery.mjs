// Produce display-only derivatives; never write into the original photo files.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
const file = 'Photography.html';
let html = fs.readFileSync(file, 'utf8');
const read = p => fs.statSync(p).size;
function convert(src, out, edge, quality, limit) {
  fs.mkdirSync(path.dirname(out), {recursive:true});
  for (let q = quality; q >= quality-18; q -= 6) {
    const r = spawnSync('ffmpeg', ['-hide_banner','-loglevel','error','-nostdin','-y','-i',src,'-frames:v','1','-vf',"scale=w='min(iw,"+edge+")':h='min(ih,"+edge+")':force_original_aspect_ratio=decrease",'-c:v','libwebp','-quality',String(q),'-compression_level','5',out],{encoding:'utf8'});
    assert.equal(r.status,0,r.stderr);
    if (read(out) <= limit) break;
  }
  assert.ok(read(out)>0);
}
function pick(src, baseline, dir, edge, quality, limit) {
  if(read(baseline) <= limit*0.55) return baseline;
  const out = 'photo/'+dir+'/'+path.basename(src);
  let maxEdge=edge;
  convert(src,out,maxEdge,quality,limit);
  while (read(out)>limit && maxEdge>320) {
    maxEdge=Math.floor(maxEdge*0.78);
    convert(src,out,maxEdge,quality,limit);
  }
  if (read(out)>=read(baseline) || (read(baseline)<=limit && read(out)>=read(baseline)*0.92)) {fs.unlinkSync(out);return baseline;}
  return out;
}
const stats=[];
html=html.replace(/<img\b[^>]*\bsrc="(?:\.\/)?photo\/(?:previews\/|gallery\/)?(\d{3}\.webp)"[^>]*>/g,(tag,name)=>{
  const src='photo/'+name;
  const current=tag.match(/\bsrc="([^"]+)"/)[1];
  const old=current.includes('/gallery/')?(fs.existsSync('photo/previews/'+name)?'photo/previews/'+name:src):current;
  const preview=pick(src,old,'gallery',700,76,90000);
  const oldDisplay=fs.existsSync('photo/previews/'+name)&&read('photo/previews/'+name)<read(src)?'photo/previews/'+name:src;
  const display=pick(src,oldDisplay,'lightbox',1400,82,300000);
  const clean=tag.replace(/\sdata-(?:full|display)-src="[^"]*"/g,'');
  stats.push({name,original:read(src),old:read(old),card:read(preview),display:read(display),preview,displayPath:display});
  return clean.replace(/\bsrc="[^"]+"/,'src="'+preview+'" data-display-src="'+display+'" data-full-src="'+src+'"');
});
assert.equal(stats.length,110,'Expected every photography card');
assert.ok(stats.every(x=>x.card<=x.old && x.display<=x.original));
assert.ok(stats.every(x=>x.display<=350000),'Oversized display: '+JSON.stringify(stats.filter(x=>x.display>350000)));
if(!html.includes('id="lb-full"')) html=html.replace('<p class="lb-desc" id="lb-info"></p>','<p class="lb-desc" id="lb-info"></p>\n      <p class="lb-status" id="lb-status" role="status" aria-live="polite"></p>\n      <a class="lb-full" id="lb-full" target="_blank" rel="noopener">View full-resolution photo</a>');
if(!html.includes('as="font"')) html=html.replace('<link rel="stylesheet" href="./css/fonts-local.css">','<link rel="preload" href="./fonts/font-890de452eac592c6.woff2" as="font" type="font/woff2" crossorigin>\n  <link rel="stylesheet" href="./css/fonts-local.css">');
fs.writeFileSync(file,html);
const sum = k=>stats.reduce((n,x)=>n+x[k],0);
const result={cards:stats.length,previousCardBytes:sum('old'),newCardBytes:sum('card'),originalBytes:sum('original'),displayBytes:sum('display'),largestDisplay:Math.max(...stats.map(x=>x.display)),photo109:stats.find(x=>x.name==='109.webp')};
console.log('GALLERY_RESULT '+JSON.stringify(result));
fs.writeFileSync('gallery-performance-manifest.json',JSON.stringify({result,images:stats},null,2)+'\n');
