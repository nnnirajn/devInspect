// Only consumes normalized, bounded snapshots/reports. No inspection or network calls.
import {urlInfo,str,num} from './report-evidence.mjs';
const rank={High:3,Medium:2,Review:1};
const moduleOrder={Security:0,Accessibility:1,Performance:2,SEO:3,Technical:4};
const order=(a,b)=>(rank[b.severity]??0)-(rank[a.severity]??0)||(moduleOrder[a.module]??9)-(moduleOrder[b.module]??9);
const cap=(arr,n)=>Array.isArray(arr)?arr.slice(0,n):[];
const max=(a,b)=>a===null?b:b===null?a:Math.max(a,b);
const byteValue=x=>num(x)!==null&&x>0&&x<=1e12?x:null;
const timeValue=x=>num(x)!==null&&x<=86400000?x:null;
const unique=xs=>[...new Set(xs)];
export const SOURCE_LABELS={live:'Live page snapshot',baseline:'Lighthouse baseline',after:'Lighthouse after-fix',element:'Selected element snapshot'};

function sourceData(kind,data){
 if(kind==='live')return {url:data.snapshot.page.url,findings:data.result.issues,resources:data.snapshot.resources,metrics:[],nav:data.snapshot.nav,accessibility:data.snapshot.accessibility||null,seo:data.snapshot.seo||null,performanceAudit:data.snapshot.performanceAudit||null,integrityAudit:data.snapshot.integrityAudit||null,partial:data.snapshot.partial,scanTiming:data.snapshot.scanTiming||null,resourceCount:data.snapshot.resourceCount};
 if(kind==='element')return {url:data.snapshot.page.url,findings:data.result.issues,resources:[],metrics:[],nav:null,accessibility:data.snapshot.accessibility?.coverage||null,seo:data.snapshot.seo?.coverage||null,performanceAudit:data.snapshot.performanceAudit?.coverage||null,integrityAudit:data.snapshot.integrityAudit?.coverage||null,partial:true,resourceCount:null,selector:data.snapshot.element?.selector||''};
 if(kind==='baseline'||kind==='after')return {url:data.url,findings:data.findings,resources:[],metrics:data.metrics,nav:null,partial:data.limited,deep:data.deep,version:data.version,resourceCount:null};
 return null;
}
function correlation(findings,kind,s){
 const grouped=new Map();
 const add=(type,key,label,f)=>{
  if(!key||!label)return;
  const identity=type+':'+key;
  if(!grouped.has(identity))grouped.set(identity,{type,label,findings:new Map()});
  grouped.get(identity).findings.set(f.id,f);
 };
 for(const f of findings){
  for(const r of cap(f.rows,50)){
   if(r.contextOnly)continue;
   if(r.selector)add('selector',r.selector,r.selector,f);
   // Lighthouse has exact private URL keys. Live data omits query/fragment at collection.
   if(kind==='live'&&r.url)add('redacted path',r.url,r.url,f);
   else if(r.urlKey&&r.url)add('exact resource',r.urlKey,r.url,f);
  }
  if(kind==='element'&&s.selector)add('selector',s.selector,s.selector,f);
  // Attach reported informational metric targets to the metric finding only.
  const deep=f.id==='lh:largest-contentful-paint'?s.deep?.lcp:f.id==='lh:cumulative-layout-shift'?s.deep?.cls:null;
  if(deep){
   for(const n of cap(deep.nodes,16))add('selector',n.selector,n.selector,f);
   for(const r of cap(deep.resources,16))add('exact resource',r.key,r.display,f);
  }
 }
 return [...grouped.values()].filter(g=>g.findings.size>1).map(g=>({type:g.type,label:g.label,ids:[...g.findings.keys()],titles:[...g.findings.values()].map(f=>f.title)})).sort((a,b)=>b.ids.length-a.ids.length||Number(a.type==='redacted path')-Number(b.type==='redacted path')).slice(0,36);
}
function roadmap(findings,groups,s){
 const sorted=[...findings].sort(order),seen=new Set(),items=[];
 for(const f of sorted){
  if(seen.has(f.id))continue;
  // Exact selector/resource groups only. Redacted-path matches are leads, not identity.
  const group=groups.find(g=>g.type!=='redacted path'&&g.ids.includes(f.id)&&g.ids.filter(id=>!seen.has(id)).length>=2);
  const members=group?sorted.filter(x=>group.ids.includes(x.id)&&!seen.has(x.id)):[f];
  for(const m of members)seen.add(m.id);
  const part=f.id==='lh:largest-contentful-paint'?s.deep?.lcp?.largest:null;
  items.push({title:group?'Investigate shared '+group.type:f.title,priority:f.severity,module:f.module,
   reason:part?.value>0?'Largest available reported LCP subpart: '+part.label+'. Confirm in Performance before editing.':group?'Same '+group.type+' appears in '+members.length+' findings. Review each independently.':'Prioritized by existing finding priority; '+f.module+' investigation.',
   target:group?.label||'',ids:members.map(x=>x.id),findings:members.map(m=>({id:m.id,title:m.title,next:m.fix||'Inspect the evidence.',verify:m.verify||'Repeat the relevant check.'}))});
 }
 return items;
}
// Recognize only known public asset path patterns, not installed components.
export function wordPressPathClue(url){
 let path;try{path=new URL(url).pathname;}catch{return '';}
 const component=path.match(/\/wp-content\/(plugins|themes)\/([a-zA-Z0-9_-]{1,80})\//i);
 if(component)return (component[1].toLowerCase()==='plugins'?'Plugin path: ':'Theme path: ')+component[2];
 if(/\/wp-includes\//i.test(path))return 'Core-style path: wp-includes';
 if(/\/wp-content\/uploads\//i.test(path))return 'Media-style path: uploads';
 return '';
}
function resourceInventory(kind,s){
 const pageOrigin=urlInfo(s.url)?.origin||'';
 const entries=[];
 if(kind==='live'){
  for(const r of cap(s.resources,300)){const u=urlInfo(r.url);if(u)entries.push({url:u.display,origin:u.origin,kind:str(r.kind,40)||'Other',bytes:byteValue(r.bytes),ms:timeValue(r.ms)});}
 }else if(kind==='baseline'||kind==='after'){
  const seen=new Set();
  const add=(key,url)=>{
   const u=urlInfo(url);if(!u)return;const identity=key||u.display;
   if(seen.has(identity)||entries.length>=300)return;seen.add(identity);
   // Do not merge or sum sizes/durations across Lighthouse audits.
   entries.push({url:u.display,origin:u.origin,kind:'Reported evidence',bytes:null,ms:null});
  };
  for(const f of cap(s.findings,350))for(const r of cap(f.rows,50))add(r.urlKey,r.url);
  for(const deep of [s.deep?.lcp,s.deep?.cls])for(const r of cap(deep?.resources,16))add(r.key,r.display);
 }
 const groups=new Map();
 const makeGroup=key=>({key,count:0,known:0,bytes:0,longest:null,scripts:0,styles:0,examples:[]});
 const add=(map,key,entry)=>{
  if(!map.has(key))map.set(key,makeGroup(key));
  const g=map.get(key);g.count++;
  if(entry.bytes!==null){g.known++;g.bytes+=entry.bytes;}
  if(entry.ms!==null)g.longest=max(g.longest,entry.ms);
  if(entry.kind==='script')g.scripts++;if(['css','link'].includes(entry.kind))g.styles++;
  if(g.examples.length<3&&!g.examples.includes(entry.url))g.examples.push(entry.url);
 };
 const wp=new Map();
 for(const e of entries){
  add(groups,e.origin,e);
  const clue=wordPressPathClue(e.url);if(clue)add(wp,clue,e);
 }
 const finish=map=>[...map.values()].map(g=>({...g,bytes:g.known?g.bytes:null,scripts:kind==='live'?g.scripts:null,styles:kind==='live'?g.styles:null})).sort((a,b)=>(b.bytes??0)-(a.bytes??0)||b.count-a.count);
 const origins=finish(groups).map(g=>({...g,relation:pageOrigin?g.key===pageOrigin?'Same origin':'External origin':'Unknown page origin'}));
 return {kind:kind==='live'?'timing entries':'reported resource identities',count:entries.length,cap:300,bufferCount:s.resourceCount,origins:origins.slice(0,24),originCount:origins.length,
  externalCount:pageOrigin?entries.filter(e=>e.origin!==pageOrigin).length:null,wp:finish(wp).slice(0,24),wpGroupCount:wp.size,
  entriesLimited:entries.length>=300||(kind==='live'&&s.resourceCount>300)};
}

// Surface actual truncation/unavailable passes, not merely unknown timing fields.
function coverageLimits(kind,s,resources){
 const limits=[];
 if(kind==='element')return ['Selected element only'];
 if(kind!=='live')return s.partial?['Imported evidence is bounded']:[];
 if(s.partial)limits.push('Base DOM traversal incomplete');
 for(const [label,c,flags] of [['Accessibility',s.accessibility,['styleLimited']],['SEO',s.seo,['schemaLimited']],['Performance',s.performanceAudit,['rectLimited','resourceLimited']],['Security/Technical',s.integrityAudit,['attributeLimited']]]){
  if(!c){limits.push(label+' pass unavailable');continue;}
  if(c.partial)limits.push(label+' DOM traversal incomplete');
  for(const flag of flags)if(c[flag]===true)limits.push(({styleLimited:'Accessibility visual sample limited',schemaLimited:'SEO structured data sample limited',rectLimited:'Performance geometry sample limited',resourceLimited:'Performance resource sample limited',attributeLimited:'Security/Technical attribute sample limited'})[flag]);
 }
 if(resources.entriesLimited)limits.push('Resource inventory sample limited');
 return limits;
}
export function buildAdvanced(kind,data){
 if(!data||!Object.hasOwn(SOURCE_LABELS,kind))return null;
 const s=sourceData(kind,data);if(!s)return null;
 const findings=cap(s.findings,350).sort(order);
 const groups=correlation(findings,kind,s),resources=resourceInventory(kind,s),plan=roadmap(findings,groups,s);
 const limits=coverageLimits(kind,s,resources);
 return {kind,label:SOURCE_LABELS[kind],url:urlInfo(s.url)?.display||'',findings,groups,plan,resources,metrics:cap(s.metrics,10),nav:s.nav||null,accessibility:s.accessibility||null,seo:s.seo||null,performanceAudit:s.performanceAudit||null,integrityAudit:s.integrityAudit||null,partial:limits.length>0,coverageLimits:limits,scanTiming:s.scanTiming||null,version:s.version||'',coverage:kind==='element'?'Selected element only; no full page scan.':kind==='live'?'Bounded main-document snapshot and existing resource timing buffer; no full audit.': 'Imported Lighthouse observations only; not live measurements.'};
}
