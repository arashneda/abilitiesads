import fs from 'node:fs';
const dir='.lighthouseci',files=fs.readdirSync(dir).filter(p=>p.endsWith('.json'));const x=[];
for(const f of files){try{const r=JSON.parse(fs.readFileSync(dir+'/'+f,'utf8'));if(!r.finalDisplayedUrl||!r.categories?.performance||r.runtimeError)continue;const a=r.audits;x.push({page:new URL(r.finalDisplayedUrl).pathname,score:Math.round(r.categories.performance.score*100),LCP_ms:Math.round(a['largest-contentful-paint'].numericValue),CLS:a['cumulative-layout-shift'].numericValue,TBT_ms:Math.round(a['total-blocking-time'].numericValue),transferBytes:a['total-byte-weight'].numericValue})}catch{}}
if(x.length!==3)throw Error('Expected three valid trials, got '+x.length);
const median=Object.fromEntries(['score','LCP_ms','CLS','TBT_ms','transferBytes'].map(k=>[k,x.map(x=>x[k]).sort((a,b)=>a-b)[1]]));
console.log('R4_METRICS '+JSON.stringify({page:x[0].page,median,runs:x,rangeLCP_ms:[Math.min(...x.map(x=>x.LCP_ms)),Math.max(...x.map(x=>x.LCP_ms))]}));
