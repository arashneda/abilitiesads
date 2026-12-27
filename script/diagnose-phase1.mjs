import fs from 'node:fs';
import path from 'node:path';
function files(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(path.join(dir,e.name)):[path.join(dir,e.name)]);}
const reports=files(process.argv[2]||'prior').filter(f=>f.endsWith('.json')).flatMap(f=>{try{const r=JSON.parse(fs.readFileSync(f,'utf8'));return r.finalDisplayedUrl&&r.categories?.performance&&!r.runtimeError?[{f,r}]:[]}catch{return []}});
const groups={};
for(const rec of reports){const type=rec.f.includes('candidate')?'candidate':rec.f.includes('baseline')?'baseline':'unknown';const key=type+':'+new URL(rec.r.finalDisplayedUrl).pathname;(groups[key]??=[]).push(rec)}
for(const [page,list] of Object.entries(groups)){
 list.sort((a,b)=>a.r.audits['largest-contentful-paint'].numericValue-b.r.audits['largest-contentful-paint'].numericValue);const {r,f}=list[Math.floor(list.length/2)];const a=r.audits;
 const relevant=Object.keys(a).filter(k=>/lcp|largest-contentful|render-blocking|image-delivery|font-display|third-parties|network-dependency|unused-css|uses-responsive-images|offscreen-images/i.test(k));
 const auditDetails=Object.fromEntries(relevant.map(k=>[k,{score:a[k].score,displayValue:a[k].displayValue,items:a[k].details?.items?.map(x=>{const y={...x};if(y.screenshot)delete y.screenshot;return y})}]));
 const net=(a['network-requests']?.details?.items||[]).map(x=>({url:x.url,resourceType:x.resourceType,transferSize:x.transferSize,resourceSize:x.resourceSize,startTime:x.networkRequestTime??x.startTime,endTime:x.networkEndTime??x.endTime,priority:x.priority,status:x.statusCode})).filter(x=>x.url&&!x.url.startsWith('data:'));
 const big=[...net].sort((a,b)=>(b.transferSize||0)-(a.transferSize||0)).slice(0,20);
 const info={page,file:f,device:r.configSettings?.formFactor,score:Math.round(r.categories.performance.score*100),LCP:a['largest-contentful-paint']?.numericValue,CLS:a['cumulative-layout-shift']?.numericValue,blocking:a['total-blocking-time']?.numericValue,networkCount:net.length,bigRequests:big,initialImages:net.filter(x=>x.resourceType==='Image').slice(0,16),details:auditDetails};
 console.log('PHASE3_DIAGNOSTIC '+JSON.stringify(info));
}
if(Object.keys(groups).length<8)throw Error('Missing prior reports: '+Object.keys(groups).join(','));
