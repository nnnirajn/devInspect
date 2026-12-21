// Report-only evidence presented inside each relevant problem. No page reads.
import {fmtMs} from '../src/report-evidence.mjs';
const lcpIds=new Set(['largest-contentful-paint','lcp-breakdown-insight','lcp-discovery-insight','largest-contentful-paint-element','lcp-lazy-loaded','prioritize-lcp-image']);
const clsIds=new Set(['cumulative-layout-shift','cls-culprits-insight','layout-shift-elements','unsized-images']);
export function evidenceKind(id){
 const audit=id.replace(/^lh:/,'');
 return lcpIds.has(audit)?'lcp':clsIds.has(audit)?'cls':null;
}
export function createProblemEvidence({el,targetActions,makeTable}){
 const addDetails=(root,title,draw)=>{
  const d=el('details','','simple-details evidence-disclosure'),body=el('div','','detail-body');
  d.append(el('summary',title),body);let loaded=false;
  d.addEventListener('toggle',()=>{if(d.open&&!loaded){loaded=true;draw(body);}});
  root.append(d);return d;
 };
 function rows(root,items,report){
  for(const r of items){
   const row=el('div','','simple-target');
   if(r.source)row.append(el('div',r.source+(r.match?' · '+r.match:''),'field-label'));
   if(r.selector)row.append(el('code',r.selector,'selector'));
   const url=r.url||r.display;
   if(url)row.append(el('p',url,'resource-path'));
   if(r.name)row.append(el('p',r.name,'muted'));
   if(!r.selector&&!url&&!r.name)row.append(el('p','Reported contribution (no element selector)','muted'));
   if(r.fields?.length){const dl=el('dl','','evidence-fields');for(const [k,v] of r.fields)dl.append(el('dt',k),el('dd',v));row.append(dl);}
   for(const why of r.reasons||[])row.append(el('p',why,'muted'));
   if(r.selector)targetActions(row,r.selector,report.urlKey);
   else if(url)row.append(el('p','Inspect this resource in Network.','muted'));
   root.append(row);
  }
 }
 function metricDetails(root,kind,report){
  const data=report.deep?.[kind];if(!data?.available)return;
  if(data.metric)root.append(el('p',data.metric.display+' · '+data.metric.rating+' (lab measurement)','simple-observation'));
  if(kind==='lcp'){
   if(data.phases.length){
    root.append(makeTable(['Reported timing phase','Duration','Source'],data.phases.map(p=>[p.label,fmtMs(p.value),p.source]),'LCP timing breakdown'));
    root.append(el('p','Available phase sum: '+fmtMs(data.phaseSum)+'. This is not necessarily the full lab LCP.'+(data.phases.length<4?' Partial breakdown; missing phases are unknown.':''),'muted'));
    if(data.largest?.value>0)root.append(el('p','Largest reported phase: '+data.largest.label+'. '+data.largest.hint));
   }else root.append(el('p','No supported timing breakdown. Inspect Chrome Performance for the actual trace.','muted'));
   if(data.conflicts.length)root.append(el('p','Conflicting reported timings omitted, not averaged.','muted'));
   if(data.checks.length)addDetails(root,'Resource discovery checks ('+data.checks.length+')',body=>body.append(makeTable(['Check','Reported value','Source'],data.checks.map(c=>[c.label,c.passed?'True':'False',c.source]),'Lighthouse discovery evidence')));
  }else {
   root.append(el('p','Reported shifted elements or contributors are not necessarily the cause. A good lab CLS is not a failure.','muted'));
   const targetRows=data.rows.filter(r=>r.selector||r.url),contributions=data.rows.filter(r=>!r.selector&&!r.url);
   if(targetRows.length)addDetails(root,'Layout shift evidence ('+targetRows.length+')',body=>rows(body,targetRows,report));
   if(contributions.length)addDetails(root,'Reported contributions ('+contributions.length+')',body=>{body.append(el('p','These summary rows can describe the same shift as target rows. Do not add the scores.','muted'));rows(body,contributions,report);});
  }
  if(data.nodes.length)addDetails(root,'Reported elements ('+data.nodes.length+')',body=>rows(body,data.nodes,report));
  if(data.resources?.length)addDetails(root,'Reported resources ('+data.resources.length+')',body=>rows(body,data.resources,report));
  if(data.matches.length)addDetails(root,'Related resource evidence ('+data.matches.length+')',body=>{body.append(el('p','Shared reported selectors or exact resource URLs are investigation leads, not proof of cause or additive savings.','muted'));rows(body,data.matches,report);});
  if(data.limited)root.append(el('p','Evidence capped; see the original Lighthouse report for remaining details.','muted'));
 }
 function attach(root,item,report){
  const kind=evidenceKind(item.id);
  if(kind&&report.deep?.[kind]?.available)addDetails(root,kind==='lcp'?'LCP timing & related evidence':'Layout shift & related evidence',body=>metricDetails(body,kind,report));
  const shared=(report.deep?.groups||[]).filter(g=>g.uids.includes(item.id));
  if(shared.length)addDetails(root,'Shared findings ('+shared.length+')',body=>{
   body.append(el('p','These findings share an exact reported resource or selector. Verify each separately; overlapping savings must not be added.','muted'));
   for(const g of shared){
    const row=el('div','','simple-target');row.append(el('p',g.label,'evidence-title'),el('p',g.entries.filter(x=>x.id!==item.id).map(x=>x.title).join(' · '),'muted'));
    if(g.kind==='selector')targetActions(row,g.label,report.urlKey);body.append(row);
   }
  });
 }
 function informational(root,report){
  // Informational data without a corresponding finding is never promoted to a problem.
  const kinds=['lcp','cls'].filter(k=>{
   const d=report.deep?.[k];return d?.available&&!report.findings.some(f=>evidenceKind(f.id)===k)
    &&(d.nodes.length||d.matches.length||d.resources?.length||d.rows?.length||d.phases?.length||d.checks?.length);
  });
  const actions=report.deep?.actions||[];
  if(actions.length>1)addDetails(root,'Recommended investigation order',body=>{
   const list=el('ol','','recommendation-list');
   for(const action of actions){const li=el('li');li.append(el('strong',action.title+' · '+action.priority),el('p',action.evidence,'muted'),el('p',action.next));list.append(li);}
   body.append(list,el('p','Investigation priorities, not proof of impact. Do not combine overlapping savings.','muted'));
  });
  if(kinds.length)addDetails(root,'Additional metric evidence (not extra problems)',body=>{
   for(const kind of kinds){const group=el('div','','metric-evidence');group.append(el('h3',kind==='lcp'?'LCP evidence':'Layout shift evidence'));metricDetails(group,kind,report);body.append(group);}
  });
 }
 return {attach,informational};
}
