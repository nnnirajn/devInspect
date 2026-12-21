// Bounded extraction across Lighthouse audit detail containers, including
// informational audits. This reads report data; it never executes selectors,
// fetches resources, or attempts to reconstruct an absent browser trace.
import {str,num,fmtMs,urlInfo,extractEvidence} from './report-evidence.mjs';

const LCP_IDS=['lcp-breakdown-insight','lcp-discovery-insight','largest-contentful-paint-element','lcp-lazy-loaded','prioritize-lcp-image'];
const CLS_IDS=['cls-culprits-insight','layout-shift-elements'];
const CONTEXT_IDS=['image-delivery-insight','uses-optimized-images','uses-responsive-images','modern-image-formats','cache-insight','uses-long-cache-ttl','network-dependency-tree-insight','critical-request-chains','network-requests','render-blocking-insight','render-blocking-resources','unsized-images','font-display-insight'];
const PHASES=[
 {id:'ttfb',label:'Time to first byte',aliases:['ttfb','time to first byte','time to first byte ttfb','timetofirstbyte'],hint:'Inspect HTML document timing, redirects and backend/CDN response. Do not increase caching of private content.'},
 {id:'discovery',label:'Resource load delay',aliases:['resource load delay','load delay','resourceloaddelay','loaddelay'],hint:'Inspect the confirmed LCP resource request initiator, HTML discovery, lazy-loading and priority. Avoid preloading unrelated assets.'},
 {id:'download',label:'Resource load duration',aliases:['resource load duration','load duration','resourceloadduration','resource download duration','loadduration','load time','resource load time','loadtime'],hint:'Inspect resource transfer size, compression, responsive variants and network timing.'},
 {id:'render',label:'Element render delay',aliases:['element render delay','render delay','elementrenderdelay','renderdelay'],hint:'Inspect main-thread work, render-blocking styles, fonts and rendering dependencies before changing code.'},
];
const phaseFor=value=>{
 const normalized=str(value,120).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 return PHASES.find(p=>p.aliases.includes(normalized)||p.aliases.includes(normalized.replace(/ /g,'')));
};
const validAudit=a=>a&&typeof a==='object'&&!['error','notApplicable','manual'].includes(a.scoreDisplayMode)&&!a.errorMessage;
const auditAt=(report,id)=>Object.hasOwn(report.audits,id)&&validAudit(report.audits[id])?report.audits[id]:null;
const own=(o,k)=>o&&typeof o==='object'&&Object.hasOwn(o,k);
const firstNum=(...values)=>{for(const v of values){const n=num(v);if(n!==null)return n;}return null;};
const bounded=(n)=>n!==null&&n<=86400000?n:null;
const safeNode=o=>{
 if(!o||typeof o!=='object')return null;
 const selector=str(o.selector,500),name=str(o.nodeLabel||o.label,100);
 return selector?{selector,name}:null;
};
const safeUrl=o=>urlInfo(o)||urlInfo(o?.value)||urlInfo(o?.url);
function auditEvidence(report,id,origin){
 const audit=auditAt(report,id);if(!audit)return null;
 const extracted=extractEvidence(audit.details,origin);
 const nodes=[],requests=[],checks=[],phaseValues=new Map(),phaseConflicts=new Set();
 const visited=new Set();let count=0,limited=false;
 function saveNode(n){const safe=safeNode(n);if(safe&&!nodes.some(x=>x.selector===safe.selector)&&nodes.length<12)nodes.push(safe);}
 function saveRequest(u){const safe=safeUrl(u);if(safe&&!requests.some(x=>x.key===safe.key)&&requests.length<16)requests.push(safe);}
 function savePhase(p,value){
  if(!p||value===null)return;
  if(phaseValues.has(p.id)&&Math.abs(phaseValues.get(p.id)-value)>1){phaseConflicts.add(p.id);return;}
  phaseValues.set(p.id,value);
 }
 function scan(value,depth,headings=[]){
  if(!value||typeof value!=='object'||visited.has(value))return;
  if(depth>7||count>=450){limited=true;return;}
  visited.add(value);count++;
  if(Array.isArray(value)){for(const v of value.slice(0,100))scan(v,depth+1,headings);if(value.length>100)limited=true;return;}
  // Details produced by LH may contain a standalone Node object or a table row.
  saveNode(value);saveNode(value.node);saveNode(value.element);saveNode(value.target);saveNode(value.culprit);
  saveRequest(value.url);saveRequest(value.request?.url);saveRequest(value.resource?.url);
  if(value.type==='url')saveRequest(value.value);
  const hs=Array.isArray(value.headings)?value.headings.slice(0,24):headings;
  const p=phaseFor(value.phase||value.subpart||value.label||value.name||value.title);
  if(p){
   let timing=firstNum(value.timingMs,value.durationMs,value.timeMs,value.ms);
   // Generic timing/duration/number values require an explicit ms heading or
   // the known Lighthouse phase/timing table pairing from old LCP details.
   if(timing===null&&typeof value.phase==='string')timing=firstNum(value.timing);
   if(timing===null&&value.timing?.type==='ms')timing=firstNum(value.timing.value);
   if(timing===null)for(const h of hs){
    if(h?.valueType==='ms'&&typeof h.key==='string'&&h.key.length<64&&own(value,h.key)){timing=firstNum(value[h.key]);if(timing!==null)break;}
   }
   if(timing===null&&['ms','millisecond'].includes(value.numericUnit||value.unit))timing=firstNum(value.value,value.duration,value.timing,value.time);
   savePhase(p,bounded(timing));
  }
  // Checklist labels and booleans are kept verbatim-as-text, not interpreted
  // as a definite root cause. Specific known booleans are supported too.
  const label=str(value.label||value.title||value.description,150);
  if(label&&typeof value.value==='boolean'&&checks.length<16&&!checks.some(c=>c.label===label))checks.push({label,passed:value.value});
  for(const [key,labelText] of [['isDiscoverable','Resource discoverable from initial document'],['isNotLazyLoaded','Resource is not lazy loaded'],['isHighPriority','High priority observed'],['priorityHinted','Priority hint observed']]){
   if(typeof value[key]==='boolean'&&checks.length<16&&!checks.some(c=>c.label===labelText))checks.push({label:labelText,passed:value[key]});
  }
  for(const k of ['items','subItems','details','node','element','target','culprit','request','resource','value','children','chains','nodes']){
   const child=value[k];if(!child||typeof child!=='object')continue;
   if(['children','chains','nodes'].includes(k)&&!Array.isArray(child)){
    // Network tree node IDs are data, not dynamic property expressions.
    for(const entry of Object.values(child).slice(0,80))scan(entry,depth+1,hs);
   }else if(k==='items'&&!Array.isArray(child)&&value.type==='checklist'){
    for(const c of Object.values(child).slice(0,24))scan(c,depth+1,hs);
   }else scan(child,depth+1,hs);
  }
 }
 scan(audit.details,0);
 const phases=PHASES.filter(p=>phaseValues.has(p.id)&&!phaseConflicts.has(p.id)).map(p=>({...p,value:phaseValues.get(p.id)}));
 return {id,title:str(audit.title,140)||id,rows:extracted.rows,limited:extracted.limited||limited,nodes,requests,checks,phases,phaseConflicts:[...phaseConflicts]};
}

const annotate=(entry,source)=>({...entry,source:source.title,auditId:source.id});
function unique(items,key,max=20){const keys=new Set(),out=[];for(const item of items){const k=key(item);if(!k||keys.has(k))continue;keys.add(k);out.push(item);if(out.length>=max)break;}return out;}
function matchedContext(context,nodes,requests){
 const selectors=new Set(nodes.map(n=>n.selector));
 const keys=new Set(requests.map(n=>n.key));
 const matches=[];
 for(const src of context){
  const supplied=[...src.rows];
  for(const request of src.requests)if(!supplied.some(row=>row.urlKey===request.key))supplied.push({url:request.display,urlKey:request.key,selector:'',fields:[],reasons:[]});
  for(const node of src.nodes)if(!supplied.some(row=>row.selector===node.selector))supplied.push({url:'',urlKey:'',selector:node.selector,fields:[],reasons:[]});
  for(const row of supplied){
   const reasons=[];
   if(row.selector&&selectors.has(row.selector))reasons.push('same reported selector');
   if(row.urlKey&&keys.has(row.urlKey))reasons.push('same reported resource URL');
   if(reasons.length)matches.push({...row,source:src.title,auditId:src.id,match:reasons.join(' + ')});
  }
 }
 return unique(matches,r=>JSON.stringify([r.auditId,r.urlKey,r.selector,r.fields]),24);
}
function combinePhases(sources){
 const values=new Map(),conflicts=new Set();
 for(const src of sources){
  for(const id of src.phaseConflicts)conflicts.add(id);
  for(const p of src.phases){
   if(values.has(p.id)&&Math.abs(values.get(p.id).value-p.value)>1)conflicts.add(p.id);
   else if(!values.has(p.id))values.set(p.id,annotate(p,src));
  }
 }
 return {phases:PHASES.filter(p=>values.has(p.id)&&!conflicts.has(p.id)).map(p=>values.get(p.id)),conflicts:[...conflicts]};
}
export function buildDeepIntelligence(report,{metrics=[],findings=[],origin=''}={}){
 const sources=new Map();
 for(const id of [...LCP_IDS,...CLS_IDS,...CONTEXT_IDS]){
  const source=auditEvidence(report,id,origin);if(source)sources.set(id,source);
 }
 const get=ids=>ids.map(id=>sources.get(id)).filter(Boolean);
 const lcpSources=get(LCP_IDS),clsSources=get(CLS_IDS),context=get(CONTEXT_IDS);
 const lcpMetric=metrics.find(x=>x.id==='largest-contentful-paint')||null;
 const clsMetric=metrics.find(x=>x.id==='cumulative-layout-shift')||null;
 const lcpNodes=unique(lcpSources.flatMap(s=>s.nodes.map(n=>annotate(n,s))),n=>n.selector,12);
 const lcpRequests=unique(lcpSources.flatMap(s=>s.requests.map(u=>annotate(u,s))),u=>u.key,16);
 const clsNodes=unique(clsSources.flatMap(s=>s.nodes.map(n=>annotate(n,s))),n=>n.selector,16);
 const clsRequests=unique(clsSources.flatMap(s=>s.requests.map(u=>annotate(u,s))),u=>u.key,12);
 const clsRows=unique(clsSources.flatMap(s=>s.rows.map(r=>annotate(r,s))),r=>JSON.stringify([r.auditId,r.selector,r.urlKey,r.fields]),24);
 const phaseData=combinePhases(lcpSources);
 const lcpMatches=matchedContext(context,lcpNodes,lcpRequests);
 const clsMatches=matchedContext(context,clsNodes,clsRequests);
 const checks=unique(lcpSources.flatMap(s=>s.checks.map(c=>annotate(c,s))),c=>c.label+':'+c.passed,16);
 const phaseSum=phaseData.phases.reduce((sum,p)=>sum+p.value,0);
 const largest=phaseData.phases.reduce((a,b)=>!a||b.value>a.value?b:a,null);
 const lcp={metric:lcpMetric,nodes:lcpNodes,resources:lcpRequests,phases:phaseData.phases,phaseSum,conflicts:phaseData.conflicts,largest,
  checks,matches:lcpMatches,sources:lcpSources.map(s=>s.title),available:!!(lcpMetric||lcpSources.length),limited:lcpSources.some(s=>s.limited)};
 const cls={metric:clsMetric,nodes:clsNodes,resources:clsRequests,rows:clsRows,matches:clsMatches,
  sources:clsSources.map(s=>s.title),available:!!(clsMetric||clsSources.length),limited:clsSources.some(s=>s.limited)};
 const groups=buildGroups(findings);
 const actions=actionPlan(lcp,cls,findings,groups);
 return {lcp,cls,groups,actions};
}
function buildGroups(findings){
 const byKey=new Map();
 for(const f of findings){
  for(const row of f.rows||[]){
   for(const [kind,key,label] of [['resource',row.urlKey,row.url],['selector',row.selector,row.selector]]){
    if(!key)continue;const identity=kind+':'+key;
    if(!byKey.has(identity))byKey.set(identity,{kind,label,ids:new Set(),entries:[]});
    const g=byKey.get(identity);
    if(g.ids.has(f.id))continue;
    g.ids.add(f.id);g.entries.push({id:f.id,title:f.title,module:f.module,severity:f.severity});
   }
  }
 }
 return [...byKey.values()].filter(g=>g.entries.length>1).sort((a,b)=>b.entries.length-a.entries.length).slice(0,12).map(g=>({kind:g.kind,label:g.label,uids:[...g.ids],entries:g.entries.slice(0,10)}));
}
function actionPlan(lcp,cls,findings,groups){
 const actions=[],accounted=new Set();
 const add=(title,priority,evidence,next,ids=[])=>{actions.push({title,priority,evidence,next});for(const id of ids)accounted.add(id);};
 if(lcp.metric&&['Poor','Needs improvement'].includes(lcp.metric.rating)){
  const high=lcp.metric.rating==='Poor'?'High':'Medium';
  const biggest=lcp.largest&&lcp.largest.value>0?lcp.largest:null;
  const evidence=lcp.metric.display+' lab LCP'+(biggest?' · '+biggest.label+' '+fmtMs(biggest.value)+' (largest reported subpart)':' · No supported timing subparts in the report');
  add('Investigate LCP first',high,evidence,biggest?biggest.hint:'Find the LCP element and its request in the native Performance panel; inspect LCP breakdown.',['lh:largest-contentful-paint',...LCP_IDS.map(id=>'lh:'+id),...lcp.matches.map(row=>'lh:'+row.auditId)]);
 }
 if(cls.metric&&['Poor','Needs improvement'].includes(cls.metric.rating)){
  add('Investigate unexpected layout movement',cls.metric.rating==='Poor'?'High':'Medium',cls.metric.display+' lab CLS'+(cls.nodes.length?' · '+cls.nodes.length+' reported selectors':''),'Inspect shift clusters, reserve media/embed sizes, check dynamically inserted content and font swaps. Shifted nodes are not necessarily the cause.',['lh:cumulative-layout-shift',...CLS_IDS.map(id=>'lh:'+id)]);
 }
 // Combine remaining findings only when reports share an exact resource or selector.
 for(const g of groups){const ids=g.uids.filter(id=>!accounted.has(id));if(ids.length<2)continue;
  const entries=findings.filter(f=>ids.includes(f.id)),priority=entries.some(f=>f.severity==='High')?'High':entries.some(f=>f.severity==='Medium')?'Medium':'Review';
  add('Investigate shared '+g.kind,priority,entries.map(f=>f.title).slice(0,4).join(' · '),'Review the linked findings for '+g.label+'. Check each independently; do not add overlapping savings.',ids);
 }
 for(const f of findings){
  if(accounted.has(f.id))continue;
  add(f.title,f.severity,f.evidence,f.fix,[f.id]);
 }
 return actions.sort((a,b)=>({High:3,Medium:2,Review:1}[b.priority]||0)-({High:3,Medium:2,Review:1}[a.priority]||0)).slice(0,8);
}
