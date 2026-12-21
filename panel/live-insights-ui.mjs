// Present existing live-snapshot intelligence inside problem cards, not a second dashboard.
import {wordPressPathClue} from '../src/advanced-intelligence.mjs';
import {urlInfo,fmtBytes,fmtMs} from '../src/report-evidence.mjs';
const wpAdvice=key=>key.startsWith('Plugin')?'Check whether the owning plugin feature is needed and review conditional loading. Do not disable dependencies blindly.'
 :key.startsWith('Theme')?'Review the owning theme or child-theme enqueue logic and required dependencies.'
 :key.startsWith('Media')?'Review actual image sizes, compression and loading strategy.'
 :'Inspect actual core dependencies. Do not modify or indiscriminately remove core assets.';
export function createLiveInsightsUI({el,targetActions,makeTable}){
 function details(parent,label,draw){
  const d=el('details','','simple-details'),body=el('div','','detail-body');
  d.append(el('summary',label),body);let built=false;
  d.addEventListener('toggle',()=>{if(d.open&&!built){built=true;draw(body);}});
  parent.append(d);
 }
 function attach(parent,item,intelligence,pageKey){
  if(!intelligence)return;
  const groups=intelligence.groups.filter(g=>g.ids.includes(item.id));
  const plan=intelligence.plan.find(p=>p.ids.includes(item.id));
  const urls=[...new Set((item.rows||[]).map(r=>r.url).filter(Boolean))];
  const origins=[...new Set(urls.map(u=>urlInfo(u)?.origin).filter(Boolean))];
  const wp=[...new Set(urls.map(wordPressPathClue).filter(Boolean))];
  if(groups.length)details(parent,'Related findings',body=>{
   body.append(el('p','Shared targets are clues, not proven common causes. Resource paths omit queries and fragments.','muted'));
   if(plan?.ids.length>1)body.append(el('p','Investigate these related checks together, then verify each independently.'));
   for(const g of groups){
    const box=el('div','','simple-target');
    box.append(el('div',g.type==='selector'?'Same observed selector':'Shared resource path (unverified identity)','field-label'),el('code',g.label,'selector'));
    const others=g.ids.map((id,i)=>id===item.id?null:g.titles[i]).filter(Boolean);
    for(const title of others)box.append(el('p',title));
    if(g.type==='selector')targetActions(box,g.label,pageKey);
    body.append(box);
   }
  });
  if(origins.length||wp.length)details(parent,'Resource ownership clues',body=>{
   body.append(el('p','Origin and WordPress asset paths are clues only; they do not prove ownership, active plugins, vulnerabilities or a bottleneck.','muted'));
   for(const origin of origins){
    const g=intelligence.resources.origins.find(x=>x.key===origin);
    body.append(el('p',origin+(g?' · '+g.relation:'')));
   }
   for(const key of wp){body.append(el('div',key,'field-label'),el('p',wpAdvice(key)));}
  });
 }
 function resourceClues(parent,intelligence){
  const r=intelligence?.resources;
  if(!r?.count)return;
  details(parent,'Page-wide resource clues (not extra problems)',body=>{
   body.append(el('p',r.count+' sampled timing entries · '+r.originCount+' origins. Known transfer bytes only; not total page weight. External origin is not necessarily a third party.','muted'));
   if(r.origins.length){
    body.append(makeTable(['Origin','Relation','Entries','Exposed transfer','Longest request','Script entries'],r.origins.map(g=>[g.key,g.relation,String(g.count),g.bytes===null?'Unavailable':fmtBytes(g.bytes)+' ('+g.known+' known)',fmtMs(g.longest),String(g.scripts??'—')]),'Observed resource origins'));
    details(body,'Sample resource paths',root=>{for(const g of r.origins){root.append(el('div',g.key,'field-label'));for(const p of g.examples)root.append(el('code',p,'fix-target'));}});
   }
   if(r.wp.length){
    body.append(el('h4','WordPress path clues','fix-label'),el('p','Observed public paths only, not confirmed installed components or vulnerabilities.','muted'));
    for(const g of r.wp){
     const box=el('div','','simple-target');box.append(el('div',g.key,'field-label'),el('p',g.count+' timing entries'+(g.bytes===null?'':' · '+fmtBytes(g.bytes)+' known transfer'),'muted'),el('p',wpAdvice(g.key)));
     if(g.examples.length)details(box,'Sample paths',root=>{for(const p of g.examples)root.append(el('code',p,'fix-target'));});
     body.append(box);
    }
   }
   if(r.entriesLimited||r.originCount>r.origins.length||r.wpGroupCount>r.wp.length)body.append(el('p','Bounded sample; inspect Chrome Network for remaining entries.','muted'));
  });
 }
 return {attach,resourceClues};
}
