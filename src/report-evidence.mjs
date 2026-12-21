// Restricted, data-only normalization. Never read arbitrary snippets, headers,
// request bodies, or use report-supplied selectors as executable input.
export const str=(v,max=180)=>typeof v==='string'?v.slice(0,max):'';
export const num=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
export const fmtBytes=v=>v===null?'Unavailable':v>=1048576?(v/1048576).toFixed(2)+' MiB':v>=1024?(v/1024).toFixed(1)+' KiB':Math.round(v)+' B';
export const fmtMs=v=>v===null?'Unavailable':v>=1000?(v/1000).toFixed(2)+' s':Math.round(v)+' ms';
export const fmtTTL=v=>v===null?'Unavailable':v>=86400000?(v/86400000).toFixed(1)+' days':v>=3600000?(v/3600000).toFixed(1)+' h':v>=60000?(v/60000).toFixed(1)+' min':Math.round(v/1000)+' s';
export function urlInfo(value){
  if(typeof value!=='string'||value.length>8192)return null;
  try{
    const u=new URL(value);
    if(!['http:','https:'].includes(u.protocol))return null;
    // Never expose credentials, query values or fragment in display.
    return {display:(u.origin+u.pathname).slice(0,500),key:u.origin+u.pathname+u.search+u.hash,origin:u.origin};
  }catch{return null;}
}
const pickNum=(...values)=>{for(const v of values){const n=num(v);if(n!==null)return n;}return null;};
function rowData(r,origin){
 if(!r||typeof r!=='object'||Array.isArray(r))return null;
 const node=r.node&&typeof r.node==='object'?r.node:r.element&&typeof r.element==='object'?r.element:r.target&&typeof r.target==='object'?r.target:null;
 const u=urlInfo(r.url)||urlInfo(r.url?.value)||urlInfo(r.url?.url)||urlInfo(r.request?.url)||urlInfo(r.resource?.url)||urlInfo(r.source?.url)||urlInfo(r.source?.value)||(r.type==='url'?urlInfo(r.value):null);
 const selector=str(node?.selector||r.selector,500);
 const name=str(node?.nodeLabel||r.nodeLabel,100);
 const bytes=pickNum(r.totalBytes,r.transferSize,r.resourceSize,r.resourceBytes,r.totalSize);
 const savings=pickNum(r.wastedBytes,r.byteSavings);
 const ttl=pickNum(r.cacheLifetimeMs);
 const ms=pickNum(r.wastedMs,r.duration,r.durationMs,r.totalTime,r.timingMs,r.timing);
 const score=pickNum(r.score,r.layoutShiftScore);
 const width=pickNum(r.originalWidth,r.naturalWidth),height=pickNum(r.originalHeight,r.naturalHeight);
 const renderedWidth=pickNum(r.displayedWidth,r.renderedWidth),renderedHeight=pickNum(r.displayedHeight,r.renderedHeight);
 // Lighthouse image insight subItems can provide description/byte-saving reasons.
 const reasons=[];
 const nested=r.subItems?.items;
 if(Array.isArray(nested))for(const s of nested.slice(0,4)){
   const text=str(s?.reason||s?.description||s?.label,180);
   if(text)reasons.push(text);
 }
 const label=str(r.label||r.phase||r.property||r.group||r.name,100);
 const detail=str(r.reason,160);
 const fields=[];
 if(bytes!==null)fields.push(['Reported size',fmtBytes(bytes)]);
 if(savings!==null)fields.push(['Est. savings',fmtBytes(savings)]);
 if(ttl!==null)fields.push(['Cache TTL',fmtTTL(ttl)]);
 if(ms!==null)fields.push(['Reported time',fmtMs(ms)]);
 if(score!==null)fields.push(['Reported score',String(Math.round(score*10000)/10000)]);
 if(width!==null&&height!==null)fields.push(['Source dimensions',width+' × '+height]);
 if(renderedWidth!==null&&renderedHeight!==null)fields.push(['Rendered dimensions',renderedWidth+' × '+renderedHeight]);
 if(u&&origin)fields.push(['Origin',u.origin===origin?'Same origin':'External origin']);
 if(label)fields.push(['Reported label',label]);
 if(detail)fields.push(['Reported reason',detail]);
 if(!u&&!selector&&!name&&!fields.length&&!reasons.length)return null;
 return {url:u?.display||'',urlKey:u?.key||'',selector,name,fields,reasons,bytes,savings,ttl,ms};
}
export function extractEvidence(details,origin){
 const out=[],seen=new Set();let visited=0,limited=false;
 // Visit tables and list/report detail containers only, not arbitrary object graphs.
 function scan(d,depth){
  if(!d||typeof d!=='object'||depth>4||visited>=400||out.length>=50){if(d)limited=true;return;}
  const items=Array.isArray(d.items)?d.items:[];
  for(const r of items){
   if(visited++>=400||out.length>=50){limited=true;break;}
   const row=rowData(r,origin);
   if(row){
    const key=JSON.stringify([row.urlKey,row.selector,row.name,row.fields,row.reasons]);
    if(!seen.has(key)){seen.add(key);out.push(row);}
   }
   if(r?.type==='table'||r?.type==='list'||r?.type==='opportunity')scan(r,depth+1);
   if(r?.details&&typeof r.details==='object')scan(r.details,depth+1);
   if(r?.subItems&&typeof r.subItems==='object')scan(r.subItems,depth+1);
  }
 }
 scan(details,0);
 out.sort((a,b)=>(b.savings??0)-(a.savings??0)||(b.bytes??0)-(a.bytes??0));
 return {rows:out,limited};
}
export function relatedFindings(findings){
 const keys=new Map();
 for(const f of findings){
  for(const e of f.rows||[]){
   for(const key of [e.urlKey?'url:'+e.urlKey:'',e.selector?'selector:'+e.selector:'']){
    if(!key)continue;if(!keys.has(key))keys.set(key,new Set());keys.get(key).add(f.id);
   }
  }
 }
 const related=new Map();
 for(const ids of keys.values()){
  if(ids.size<2)continue;
  for(const id of ids){if(!related.has(id))related.set(id,new Set());for(const other of ids)if(other!==id)related.get(id).add(other);}
 }
 for(const f of findings)f.related=[...(related.get(f.id)||[])].slice(0,8).map(id=>findings.find(x=>x.id===id)?.title||id);
 return findings;
}
