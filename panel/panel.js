import {MANUAL_SECURITY_CHECKS,MANUAL_TECHNICAL_CHECKS} from '../src/integrity-rules.mjs';
import {MANUAL_PERFORMANCE_CHECKS} from '../src/performance-rules.mjs';
import {MANUAL_SEO_CHECKS,matchesModule,modulesForIssue} from '../src/seo-rules.mjs';
import {MANUAL_A11Y_CHECKS} from '../src/a11y-rules.mjs';
import {createProblemEvidence} from './problem-evidence.mjs';
import {issueGuide} from '../src/issue-guide.mjs';
import {createTargetUI} from './target-ui.mjs';
import {createExportUI} from './export-ui.mjs';
import {createLiveInsightsUI} from './live-insights-ui.mjs';
import {buildAdvanced} from '../src/advanced-intelligence.mjs';
import {LIVE_EXPRESSION} from '../src/live-snapshot.mjs';
import {fmtMs as scanMs} from '../src/report-evidence.mjs';
import {analyzeLive} from '../src/live-engine.mjs';
import {PAGE_EXPRESSION,SELECTION_EXPRESSION} from '../src/snapshot.mjs';
import {cleanPage,cleanSnapshot,analyze,compare,MODULES} from '../src/engine.mjs';
import {importReport,compareReports} from '../src/lighthouse.mjs';
import {createFixUI} from './fix-ui.mjs';
import {locatorMessage} from '../src/locator.mjs';
const $=id=>document.getElementById(id);
const el=(tag,text='',cls)=>{const node=document.createElement(tag);node.textContent=text;if(cls)node.className=cls;return node;};
const set=(id,value)=>{$(id).textContent=value};
let tab='element',last=null,lastLive=null,before=null,after=null,request=0,busy=false;
const fileRequests={before:0,after:0};
const renderFixContent=createFixUI({$,el});
const intelligenceCache=new WeakMap();
function getIntelligence(kind,data){
 if(!data)return null;
 if(!intelligenceCache.has(data))intelligenceCache.set(data,new Map());
 const cache=intelligenceCache.get(data);
 if(!cache.has(kind))cache.set(kind,buildAdvanced(kind,data));
 return cache.get(kind);
}
const renderExport=createExportUI({$,getIntelligence});
const renderFixes=()=>renderFixContent({tab,last,lastLive,before,after});
let inspectedUrl='',searchTimer;
const workspaceIds=['element','report','live'];
const liveButtons=new Map(),moduleChips=new Map();
const focusNode=(node)=>node?.focus?.({preventScroll:true});
function resetFindingFilters(){
 clearTimeout(searchTimer);$('filter').value='All';$('priority').value='All';$('finding-search').value='';
}
function goToProblems(){
 const heading=$('investigation-title');focusNode(heading);heading.scrollIntoView?.({block:'start'});
}
function filterByModule(module,jump=false){
 $('filter').value=module;renderFindings();
 if(jump)goToProblems();else focusNode(moduleChips.get(module));
}
function setVisibleCount(shown,matched,total){
 set('filter-result',shown===matched?(matched===total?matched+' findings':'Showing '+matched+' of '+total+' findings'):'Showing '+shown+' of '+matched+' matching findings'+(matched!==total?' · '+total+' total':''));
}
function markPriority(card,item){card.setAttribute('data-priority',['High','Medium','Review'].includes(item.severity)?item.severity:'Review');}

const status=message=>set('status',message);
const renderPage=page=>{set('page-title',page.title);set('page-url',page.url);inspectedUrl=page.url;renderReportContext();};
const selectedReport=()=>$('report-choice').value==='after'&&after?after:before||after;
const pill=(label,cls='')=>el('span',label,'pill '+cls);
function ratingClass(r){return r==='Good'?'good':r==='Poor'||r==='High'?'high':r==='Needs improvement'||r==='Medium'?'medium':r==='Review'?'review':'';}
function renderReportContext(){
 const active=selectedReport();if(!active)return;
 const same=inspectedUrl&&active.url&&inspectedUrl===active.url;
 set('report-context',(active.url||'Report URL unavailable')+' · Lighthouse '+active.version+(inspectedUrl&&active.url&&!same?' · Imported report differs from inspected page path.':'')+' · '+(active.settings?.formFactor||'Device unknown'));
}
function locate(expression,onMessage=()=>{}){
 if(busy){onMessage('An inspection is already running. Try again.');return;}
 const message=text=>{status(text);onMessage(text);};
 message('Looking up reported selector in the live page…');
 evaluate(expression,r=>message(locatorMessage(r?.status)),()=>message('Chrome could not locate the element. Use manual Elements search.'));
}
const targetActions=createTargetUI({el,locate});
const problemEvidence=createProblemEvidence({el,targetActions,makeTable});
const liveInsights=createLiveInsightsUI({el,targetActions,makeTable});
const openFixes=new WeakMap();
function renderMetrics(){
 const active=selectedReport();$('metrics-panel').hidden=!active;$('metrics').replaceChildren();
 if(!active)return;
 renderReportContext();
 for(const m of active.metrics){
  const box=el('div','','metric');
  box.append(el('div',m.name,'metric-name'),el('strong',m.display,'metric-value'),pill(m.rating,ratingClass(m.rating)),el('span',m.ratingBasis||'Lab measurement','metric-basis'));
  $('metrics').append(box);
 }
 if(!active.metrics.length)$('metrics').append(el('p','No supported numeric performance metrics found.','muted'));
}
function makeTable(headers,rows,caption){
 const table=el('table','','data-table');
 if(caption)table.append(el('caption',caption));
 const head=el('thead'), hr=el('tr');for(const h of headers){const th=el('th',h);th.setAttribute('scope','col');hr.append(th);}head.append(hr);table.append(head);
 const body=el('tbody');for(const row of rows){const tr=el('tr');for(const value of row)tr.append(el('td',value));body.append(tr);}table.append(body);
 const wrap=el('div','','table-wrap');wrap.append(table);return wrap;
}
function renderComparison(){
 const result=compareReports(before,after),root=$('report-changes');
 root.replaceChildren();$('report-comparison').hidden=!result;if(!result)return;
 set('comparison-status',result.comparable?'Recorded settings match. Differences are observations, not proof that a fix caused improvement.':'Comparison limited: '+result.warnings.join(' ')+' Raw values shown without improvement verdicts.');
 if(result.metrics.length)root.append(makeTable(['Metric','Before','After','Change','Direction'],result.metrics.map(m=>[m.name,m.before,m.after,m.delta,m.direction]),'Shared numeric metrics'));
 else root.append(el('p','No shared numeric metrics available.','muted'));
 if(result.changes.length)root.append(makeTable(['Audit','Before','After','Change'],result.changes.map(c=>[c.title,c.before,c.after,c.change]),'Changed findings'));
 else root.append(el('p','No changed assessed findings found.','muted'));
}
function evidenceSection(item){
 const d=el('details','','evidence-section');
 d.append(el('summary',(tab!=='report'?'Observed evidence (':'Reported evidence (')+item.rows.length+(item.rowsLimited?'+':'')+')'));
 const list=el('div','','evidence-list');d.append(list);
 let rendered=false;
 d.addEventListener('toggle',()=>{
  if(!d.open||rendered)return;rendered=true;
  list.append(el('p',tab!=='report'?'Observed during the last scan. The page may have changed. Resource URLs omit queries and fragments.':'These are Lighthouse-reported resources and selectors, not independently verified live DOM matches. Query strings and fragments are hidden in resource URLs.','muted'));
  for(const [index,r] of item.rows.entries()){
   const box=el('div','','evidence-row');
   box.append(el('div',r.url||r.selector||r.name||'Reported detail '+(index+1),'evidence-title'));
   if(r.selector&&r.url)box.append(el('code',r.selector,'selector'));
   targetActions(box,r.selector,tab==='live'?(lastLive?.snapshot.queryFree?lastLive.snapshot.page.url:''):tab==='element'?(last?.snapshot.queryFree?last.snapshot.page.url:''):selectedReport()?.urlKey);
   if(r.name&&r.name!==r.url&&r.name!==r.selector)box.append(el('p',r.name,'muted'));
   if(r.fields.length){const dl=el('dl','','evidence-fields');for(const [k,v] of r.fields)dl.append(el('dt',k),el('dd',v));box.append(dl);}
   for(const reason of r.reasons)box.append(el('p',reason,'muted'));
   list.append(box);
  }
  if(item.rowsLimited)list.append(el('p',tab!=='report'?'Only a bounded sample of observed evidence is shown.':'Evidence list capped for performance. See the original report for all details.','muted'));
 });
 return d;
}
function simpleProblemCard(item,active,intelligence,includeResourceClues=false){
 const isLive=tab==='live',pageKey=isLive?(lastLive?.snapshot.queryFree?lastLive.snapshot.page.url:''):active?.urlKey;
 const card=el('article','','finding simple-finding'),top=el('div','','finding-top');markPriority(card,item);
 top.append(pill(item.severity+' priority',ratingClass(item.severity)),pill(modulesForIssue(item).join(' · ')));card.append(top,el('h3',item.title),el('p',item.evidence,'simple-observation'));
 const guide=issueGuide(item,isLive?null:active);
 const solution=el('div','','solution-box');solution.append(el('h4','Suggested solution'),el('p',guide.solution));
 if(guide.extra)solution.append(el('p',guide.extra));card.append(solution);
 if(guide.context)card.append(el('p',guide.context,'muted'));
 const renderTarget=(target,parent)=>{
  const box=el('div','','simple-target');box.append(el('div',target.kind,'field-label'));
  if(target.selector)box.append(el('code',target.selector,'selector'));
  if(target.url)box.append(el('p',target.url,'resource-path'));
  if(target.fields.length)box.append(el('p',target.fields.slice(0,4).map(([k,v])=>k+': '+v).join(' · '),'muted'));
  if(target.selector)targetActions(box,target.selector,pageKey);else box.append(el('p','Resource-only evidence: no element selector available. Inspect this resource in Network.','muted'));parent.append(box);
 };
 if(guide.targets.length){
  renderTarget(guide.targets[0],card);
  if(guide.targets.length>1){const d=el('details','','simple-details');d.append(el('summary','More affected elements and resources ('+(guide.targets.length-1)+')'));let built=false;d.addEventListener('toggle',()=>{if(d.open&&!built){built=true;for(const t of guide.targets.slice(1))renderTarget(t,d);}});card.append(d);}
  if(guide.limited||item.rowsLimited)card.append(el('p',isLive?'Only a bounded sample of observed targets is shown.':'Target sample capped. See the original report for remaining evidence.','muted'));
 }else card.append(el('p',isLive?'No element selector captured. This may be a page-level or resource issue.':'No element selector reported. This may be a page-level or timing issue; use the suggested investigation.','muted'));
 const button=el('button','Fix guide & code','primary fix-jump');
 if(isLive){
  button.addEventListener('click',()=>{if(renderFixContent.showFix(item.id)){focusNode($('fix-title'));$('fix-title').scrollIntoView?.({block:'start'});}});
  card.append(button);
 }else{
 const fixBody=el('div','','inline-fix');fixBody.hidden=true;button.setAttribute('aria-expanded','false');
 if(!openFixes.has(active))openFixes.set(active,new Set());
 const expanded=openFixes.get(active);
 let builtFix=false;
 const showFix=(open)=>{
  if(open&&!builtFix){builtFix=true;renderFixContent.inline({root:fixBody,report:active,before,after,id:item.id});}
  fixBody.hidden=!open;button.setAttribute('aria-expanded',String(open));button.textContent=open?'Hide fix guide':'Fix guide & code';
  if(open)expanded.add(item.id);else expanded.delete(item.id);
 };
 button.addEventListener('click',()=>showFix(fixBody.hidden));
 card.append(button,fixBody);
 if(expanded.has(item.id))showFix(true);
 problemEvidence.attach(card,item,active);
 }
 const details=el('details','','simple-details');details.append(el('summary','Why this was flagged & how to verify'));
 for(const [label,value] of [['Source',item.source],['Possible cause',item.cause],['Priority reason',item.priorityReason],['Stack guidance',item.stack],['Verification',item.verify]])if(value)details.append(el('div',label,'field-label'),el('p',value));
 if(item.rows?.length)details.append(evidenceSection(item));
 if(item.related?.length)details.append(el('p','Related findings: '+item.related.join(' · '),'muted'));
 if(isLive){liveInsights.attach(card,item,intelligence,pageKey);if(includeResourceClues)liveInsights.resourceClues(card,intelligence);}
 card.append(details);return card;
}
const manualStates=new WeakMap();
function renderManualAccessibility(data,coverage,show){
 const root=$('a11y-review');root.replaceChildren();root.hidden=!show||!data;if(root.hidden)return;
 if(!manualStates.has(data))manualStates.set(data,new Set());const marked=manualStates.get(data);
 const d=el('details','','simple-details manual-a11y'),summary=el('summary','Accessibility manual verification'),body=el('div','','detail-body');
 d.append(summary,body);root.append(d);let built=false;
 d.addEventListener('toggle',()=>{
  if(!d.open||built)return;built=true;
  body.append(el('p','Automated findings cannot establish complete WCAG compliance. Verify these checks in each relevant page state. Marking a step is not a pass.','muted'));
  if(coverage)body.append(el('p','Accessibility scan: '+coverage.nodeCount+' element(s) examined'+(coverage.partial?' (partial traversal)':'')+'. '+(coverage.styleChecked??0)+' / '+(coverage.styleCandidates??0)+' style candidates sampled'+(coverage.styleLimited?' (bounded style/target sample)':'')+'. Complex or unmeasurable contrast needs manual testing.','muted'));
  else if(tab!=='report')body.append(el('p','Extended accessibility scan unavailable in this snapshot. Only the legacy observations are shown.','muted'));
  const progress=el('p','','muted');progress.setAttribute('role','status');const refresh=()=>progress.textContent=marked.size+' / '+MANUAL_A11Y_CHECKS.length+' manual review topics marked';body.append(progress);
  for(const [i,[title,description]] of MANUAL_A11Y_CHECKS.entries()){
   const label=el('label','','fix-check manual-check'),check=el('input'),copy=el('span');check.type='checkbox';check.checked=marked.has(i);
   copy.append(el('strong',title),el('span',description,'muted'));label.append(check,copy);body.append(label);
   check.addEventListener('change',()=>{if(check.checked)marked.add(i);else marked.delete(i);refresh();});
  }refresh();
 });
}
const seoManualStates=new WeakMap();
function renderManualSEO(data,coverage,show){
 const root=$('seo-review');root.replaceChildren();root.hidden=!show||!data;if(root.hidden)return;
 if(!seoManualStates.has(data))seoManualStates.set(data,new Set());const marked=seoManualStates.get(data);
 const d=el('details','','simple-details manual-a11y'),summary=el('summary','SEO manual verification'),body=el('div','','detail-body');
 d.append(summary,body);root.append(d);let built=false;
 d.addEventListener('toggle',()=>{
  if(!d.open||built)return;built=true;
  body.append(el('p','Automated checks cannot establish complete SEO coverage or actual indexing. Marking a step is not a pass.','muted'));
  if(coverage)body.append(el('p','SEO scan: '+coverage.nodeCount+' element(s) examined'+(coverage.partial?' (partial traversal)':'')+'. '+(coverage.jsonParsed??0)+' / '+(coverage.jsonBlocks??0)+' inline JSON-LD blocks parsed'+(coverage.schemaLimited?' (bounded sample)':'')+'.','muted'));
  else if(tab!=='report')body.append(el('p','Extended SEO scan unavailable in this snapshot.','muted'));
  const progress=el('p','','muted');progress.setAttribute('role','status');const refresh=()=>progress.textContent=marked.size+' / '+MANUAL_SEO_CHECKS.length+' manual review topics marked';body.append(progress);
  for(const [i,[title,description]] of MANUAL_SEO_CHECKS.entries()){
   const label=el('label','','fix-check manual-check'),check=el('input'),copy=el('span');check.type='checkbox';check.checked=marked.has(i);
   copy.append(el('strong',title),el('span',description,'muted'));label.append(check,copy);body.append(label);
   check.addEventListener('change',()=>{if(check.checked)marked.add(i);else marked.delete(i);refresh();});
  }refresh();
 });
}
const perfManualStates=new WeakMap();
function renderManualPerformance(data,coverage,show){
 const root=$('performance-review');root.replaceChildren();root.hidden=!show||!data;if(root.hidden)return;
 if(!perfManualStates.has(data))perfManualStates.set(data,new Set());const marked=perfManualStates.get(data);
 const d=el('details','','simple-details manual-a11y'),summary=el('summary','Performance manual verification'),body=el('div','','detail-body');
 d.append(summary,body);root.append(d);let built=false;
 d.addEventListener('toggle',()=>{
  if(!d.open||built)return;built=true;
  body.append(el('p','Existing timing entries and DOM hints cannot establish complete performance coverage or field Core Web Vitals. Marking a step is not a pass.','muted'));
  if(coverage)body.append(el('p','Performance scan: '+coverage.nodeCount+' element(s) examined'+(coverage.partial?' (partial traversal)':'')+'. Geometry checks: '+coverage.rectChecked+' / '+coverage.rectCandidates+(coverage.rectLimited?' (bounded sample)':'')+'. '+(tab==='live'?coverage.resourcesChecked+' resource timing entries examined; '+coverage.transferKnown+' exposed positive transfer sizes. The buffer may be incomplete.':'Selected element only; no page timings.'),'muted'));
  else if(tab!=='report')body.append(el('p','Extended performance scan unavailable in this snapshot.','muted'));
  const progress=el('p','','muted');progress.setAttribute('role','status');const refresh=()=>progress.textContent=marked.size+' / '+MANUAL_PERFORMANCE_CHECKS.length+' manual review topics marked';body.append(progress);
  for(const [i,[title,description]] of MANUAL_PERFORMANCE_CHECKS.entries()){
   const label=el('label','','fix-check manual-check'),check=el('input'),copy=el('span');check.type='checkbox';check.checked=marked.has(i);
   copy.append(el('strong',title),el('span',description,'muted'));label.append(check,copy);body.append(label);
   check.addEventListener('change',()=>{if(check.checked)marked.add(i);else marked.delete(i);refresh();});
  }refresh();
 });
}
const integrityManualStates={security:new WeakMap(),technical:new WeakMap()};
function renderIntegrityManual(kind,data,coverage,show){
 const root=$(kind+'-review');root.replaceChildren();root.hidden=!show||!data;if(root.hidden)return;
 const security=kind==='security',topics=security?MANUAL_SECURITY_CHECKS:MANUAL_TECHNICAL_CHECKS,states=integrityManualStates[kind];
 if(!states.has(data))states.set(data,new Set());const marked=states.get(data);
 const d=el('details','','simple-details manual-a11y'),summary=el('summary',security?'Security manual verification':'Technical manual verification'),body=el('div','','detail-body');
 d.append(summary,body);root.append(d);let built=false;
 d.addEventListener('toggle',()=>{
  if(!d.open||built)return;built=true;
  body.append(el('p',security?'Passive markup findings are not confirmed vulnerabilities. No response headers, cookie values, credentials, or exploit probes are collected by this strict pass. Verify these topics manually on authorized sites.':'A rendered main-document snapshot is not a validator for original source or a full site crawl. Verify the relevant page states and actual behavior.', 'muted'));
  if(coverage)body.append(el('p','Checked '+coverage.nodeCount+' element(s)'+(coverage.partial?' (partial traversal)':'')+(coverage.attributeLimited?' · bounded attribute sample':'')+'. '+(security?'CSP meta blocks inspected: '+(coverage.cspParsed??0)+' / '+(coverage.cspCount??0)+'. HTTP headers not inspected.':'Current main-document markup only.'),'muted'));
  else if(tab!=='report')body.append(el('p','Extended security/technical scan unavailable in this snapshot.','muted'));
  const progress=el('p','','muted');progress.setAttribute('role','status');const refresh=()=>progress.textContent=marked.size+' / '+topics.length+' manual review topics marked';body.append(progress);
  for(const [i,[title,description]] of topics.entries()){
   const label=el('label','','fix-check manual-check'),check=el('input'),copy=el('span');check.type='checkbox';check.checked=marked.has(i);
   copy.append(el('strong',title),el('span',description,'muted'));label.append(check,copy);body.append(label);
   check.addEventListener('change',()=>{if(check.checked)marked.add(i);else marked.delete(i);refresh();});
  }refresh();
 });
}
function renderFindings(){
 $('investigation-panel').hidden=false;$('report-extras').hidden=tab!=='report';
 const active=selectedReport(),intelligence=tab==='live'?getIntelligence('live',lastLive):null;
 const list=tab==='element'?last?.result.issues:tab==='live'?intelligence?.findings:active?.findings;
 renderExport(tab==='element'?'element':tab==='live'?'live':active&&active===after?'after':'baseline',tab==='element'?last:tab==='live'?lastLive:active);
 const filter=$('filter').value,priority=$('priority').value,query=$('finding-search').value.trim().toLowerCase();
 const root=$('findings');root.replaceChildren();
 $('filter-controls').hidden=!list;$('scan-details').hidden=true;
 set('filter-result','');$('reset-filters').hidden=filter==='All'&&priority==='All'&&!query;
 for(const [name,button] of liveButtons)button.setAttribute('aria-pressed',String(tab==='live'&&filter===name));
 moduleChips.clear();
 const a11yData=tab==='live'?lastLive:tab==='element'?last:active;
 const coverage=tab==='live'?lastLive?.snapshot.accessibility:tab==='element'?last?.snapshot.accessibility?.coverage:null;
 const seoCoverage=tab==='live'?lastLive?.snapshot.seo:tab==='element'?last?.snapshot.seo?.coverage:null;
 const reportedSEO=tab!=='report'||!!active&&Object.values(active.auditRecords||{}).some(a=>a.module==='SEO');
 renderManualSEO(a11yData,seoCoverage,reportedSEO&&(filter==='All'||filter==='SEO')&&priority==='All'&&!query);
 const perfCoverage=tab==='live'?lastLive?.snapshot.performanceAudit:tab==='element'?last?.snapshot.performanceAudit?.coverage:null;
 const reportedPerf=tab!=='report'||!!active&&Object.values(active.auditRecords||{}).some(a=>a.module==='Performance');
 renderManualPerformance(a11yData,perfCoverage,reportedPerf&&(filter==='All'||filter==='Performance')&&priority==='All'&&!query);
 const integrityCoverage=tab==='live'?lastLive?.snapshot.integrityAudit:tab==='element'?last?.snapshot.integrityAudit?.coverage:null;
 const reportedSec=tab!=='report'||!!active&&Object.values(active.auditRecords||{}).some(a=>a.module==='Security');
 const reportedTech=tab!=='report'||!!active&&Object.values(active.auditRecords||{}).some(a=>a.module==='Technical');
 renderIntegrityManual('security',a11yData,integrityCoverage,reportedSec&&(filter==='All'||filter==='Security')&&priority==='All'&&!query);
 renderIntegrityManual('technical',a11yData,integrityCoverage,reportedTech&&(filter==='All'||filter==='Technical')&&priority==='All'&&!query);
 const reportedA11y=tab!=='report'||!!active&&Object.values(active.auditRecords||{}).some(a=>a.module==='Accessibility');
 renderManualAccessibility(a11yData,coverage,reportedA11y&&(filter==='All'||filter==='Accessibility')&&priority==='All'&&!query);$('module-summary').replaceChildren();$('additional-evidence').replaceChildren();$('live-clues').replaceChildren();$('live-clues').hidden=true;
 if(!list){set('summary',tab==='report'?'Import a Lighthouse JSON report to see issues and solutions.':tab==='live'?'Scan live page to see problems and solutions.':'No analysis yet.');return;}
 set('summary',tab==='element'?list.length+' findings · '+last.result.checked.length+' applicable checks. Not a complete audit.':tab==='live'?list.length+' finding types · live snapshot'+(intelligence.partial?' · limited coverage':'')+'. Not a complete audit.':list.length+' prioritized findings'+(active.limited?' · limited evidence':'')+' · imported Lighthouse report, not an independent audit.');
 if(tab!=='report'){
  $('scan-details').hidden=false;
  set('scan-details-copy',(coverage?'Accessibility: '+coverage.nodeCount+' elements checked'+(coverage.partial?' (partial)':'')+(coverage.styleLimited?' · visual sample limited':'')+'.':' Extended accessibility scan unavailable.')+(seoCoverage?' SEO: '+seoCoverage.nodeCount+' elements checked'+(seoCoverage.partial?' (partial)':'')+(seoCoverage.schemaLimited?' · structured data sample limited':'')+'.':' Extended SEO scan unavailable.')+(perfCoverage?' Performance: '+perfCoverage.nodeCount+' elements checked'+(perfCoverage.partial?' (partial)':'')+(tab==='live'?' · '+perfCoverage.resourcesChecked+' timing entries':'')+(perfCoverage.rectLimited||perfCoverage.resourceLimited?' (bounded sample)':'')+'.':' Extended performance scan unavailable.')+(integrityCoverage?' Security/Technical: '+integrityCoverage.nodeCount+' elements checked'+(integrityCoverage.partial?' (partial)':'')+(integrityCoverage.attributeLimited?' · attribute sample limited':'')+'.':' Extended security/technical scan unavailable.')+' Shared findings may appear in multiple filters.');
 }

 if(tab==='report'&&(filter==='All'||filter==='Performance')&&priority==='All'&&!query)problemEvidence.informational($('additional-evidence'),active);
 for(const m of tab==='live'?[]:['All',...MODULES]){
  const count=m==='All'?list.length:list.filter(x=>matchesModule(x,m)).length;
  const chip=el('button',m+' · '+count,'count');
  chip.setAttribute('aria-pressed',String(filter===m));chip.setAttribute('aria-label','Filter '+m+' findings, '+count);moduleChips.set(m,chip);chip.addEventListener('click',()=>filterByModule(m));
  $('module-summary').append(chip);
 }
 const visible=list.filter(x=>matchesModule(x,filter)&&(priority==='All'||x.severity===priority)&&(!query||[x.title,x.module,x.evidence,x.fix,...(tab==='report'?issueGuide(x,active).targets:x.rows||[]).map(r=>r.url+' '+r.selector)].join(' ').toLowerCase().includes(query)));
 // Resource group context appears once, nested in the first relevant live
 // performance issue. With no such issue it stays informational, not a fake finding.
 const resourceOwner=tab==='live'?visible.find(f=>f.id==='large-resource'||f.id==='slow-resource')||visible.find(f=>f.module==='Performance'&&f.rows?.some(r=>r.url)):null;
 if(tab==='live'&&!resourceOwner&&filter==='All'&&priority==='All'&&!query&&intelligence?.resources.count){
  $('live-clues').hidden=false;liveInsights.resourceClues($('live-clues'),intelligence);
 }
 setVisibleCount(visible.length,visible.length,list.length);
 if(!visible.length){root.append(el('p',list.length?'No findings match your filters.':'No findings in the evaluated checks. Other issues may exist.','empty'));return;}
 if(tab==='report'||tab==='live'){
  let shown=0;
  const more=el('button','','secondary show-more');
  const appendBatch=(moveFocus=false)=>{
   let first=null;
   for(const item of visible.slice(shown,shown+12)){
    const card=simpleProblemCard(item,active,intelligence,item.id===resourceOwner?.id);
    if(!first)first=card;
    root.append(card);
   }
   shown=Math.min(shown+12,visible.length);more.hidden=shown>=visible.length;more.textContent='Show more problems ('+(visible.length-shown)+' remaining)';root.append(more);
   setVisibleCount(shown,visible.length,list.length);
   if(moveFocus&&first){first.setAttribute('tabindex','-1');focusNode(first);first.scrollIntoView?.({block:'start'});}
  };
  // Re-append moves the same button after the new batch; focus the newly revealed content.
  more.addEventListener('click',()=>appendBatch(true));appendBatch();return;
 }
 for(const item of visible){
  const card=el('article','','finding'),top=el('div','','finding-top');markPriority(card,item);
  top.append(pill(modulesForIssue(item).join(' · ')),pill(item.severity,ratingClass(item.severity)),pill(item.confidence));
  card.append(top,el('h3',item.title),el('p',item.evidence));
  if(item.priorityReason)card.append(el('p',item.priorityReason,'priority-reason'));
  if(item.fix){const solution=el('div','','solution-box');solution.append(el('h4','Suggested next step'),el('p',item.fix));card.append(solution);}
  const details=el('details','');details.append(el('summary','Investigate & verify'));
  for(const [label,value] of [['Source',item.source],['Possible cause',item.cause],['Stack guidance',item.stack],['Verification',item.verify]])if(value)details.append(el('div',label,'field-label'),el('p',value));
  if(item.rows?.length)details.append(evidenceSection(item));
  if(item.related?.length)details.append(el('div','Related findings (shared report resource or selector)','field-label'),el('p',item.related.join(' · ')),el('p','Shared evidence is not proof of a common root cause. Do not add overlapping savings estimates.','muted'));
  card.append(details);root.append(card);
 }
}
function clearElement(){
 last=null;$('element-details').hidden=true;$('element-empty').hidden=false;$('comparison-area').hidden=true;$('comparison').replaceChildren();renderFixes();renderFindings();
}
function evaluate(expression,callback,onFailure){
 const token=++request;busy=true;$('analyze').disabled=true;$('refresh').disabled=true;$('scan-live').disabled=true;
 try{chrome.devtools.inspectedWindow.eval(expression,(result,error)=>{
   if(token!==request)return;
   busy=false;$('analyze').disabled=false;$('refresh').disabled=false;$('scan-live').disabled=false;
   if(error?.isException||error?.isError||result===undefined){if(onFailure)onFailure();else{clearElement();status('Inspection unavailable for this page. Select a normal webpage and try again.');}return;}
   callback(result);
 });}catch{busy=false;$('analyze').disabled=false;$('refresh').disabled=false;$('scan-live').disabled=false;if(onFailure)onFailure();else status('DevTools connection unavailable.');}
}
function refreshPage(){if(busy)return;status('Reading page…');evaluate(PAGE_EXPRESSION,r=>{renderPage(cleanPage(r));status('Page refreshed. Analyze a selected element to investigate.');});}
function run(){
 if(busy)return;status('Reading selected element…');evaluate(SELECTION_EXPRESSION,r=>{
  const snapshot=cleanSnapshot(r);renderPage(snapshot.page);
  if(!snapshot.element){clearElement();status('No supported selected element. Select a connected main-document element in Elements.');return;}
  const next={snapshot,result:analyze(snapshot)};
  const comparison=compare(last,next);last=next;
  const e=snapshot.element;$('element-details').hidden=false;$('element-empty').hidden=true;
  set('element-tag','<'+e.tag+'>');set('element-selector',e.selector||'Precise path unavailable');
  set('element-id',e.id||'—');set('element-classes',e.classes||'—');set('element-text',e.text||'—');set('element-size',e.width===null||e.height===null?'Unavailable':e.width+' × '+e.height+' px');
  const root=$('comparison');root.replaceChildren();$('comparison-area').hidden=false;
  if(comparison&&comparison.length){for(const c of comparison)root.append(el('p',c.status+' — '+c.title,'comparison-row'));}
  else root.append(el('p',comparison?'Previous snapshot had no recorded findings.':'Baseline captured. Analyze the same element again after a manual fix.','muted'));
  status('Snapshot analyzed. Review evidence before applying a fix.');renderFixes();renderFindings();
 });
}
function renderLive(){
 const root=$('live-summary'),modules=$('live-modules');
 root.replaceChildren();modules.replaceChildren();liveButtons.clear();$('live-output').hidden=!lastLive;$('live-inventory').open=false;
 if(!lastLive){set('live-status','Run a scan to inspect the current page. No extra requests or automatic changes.');return;}
 const {snapshot:s,result}=lastLive,st=s.stats;
 const counts=result.issues;
 set('live-status',s.partial?'Snapshot ready · base traversal limited by time or node budget. No changes applied.':'Snapshot ready · main-document base traversal complete. No changes applied.');
 set('scan-elements',String(st.nodes??'Unavailable'));
 set('scan-duration',s.scanTiming?.totalMs!=null?scanMs(s.scanTiming.totalMs):'Unavailable');
 set('scan-traversal',s.partial?'Limited':'Complete');$('scan-traversal').setAttribute('data-state',s.partial?'limited':'complete');
 for(const m of ['All','SEO','Accessibility','Performance','Security','Technical']){
  const count=m==='All'?counts.length:counts.filter(x=>matchesModule(x,m)).length;
  const button=el('button','','live-module');button.setAttribute('aria-label','Filter '+m+' findings, '+count);button.setAttribute('aria-pressed',String($('filter').value===m));button.append(el('strong',String(count)),el('span',m));
  liveButtons.set(m,button);button.addEventListener('click',()=>filterByModule(m,true));
  modules.append(button);
 }
 const stat=v=>v===null?'Unavailable':String(v);
 root.append(makeTable(['Page structure (observed)','Count'],[['H1 headings',stat(st.h1)],['Description tags',stat(st.descriptions)],['Canonical tags',stat(st.canonical)],['JSON-LD scripts (inventory)',stat(st.jsonld)],['Microdata itemscope elements',stat(st.microdata)],['Images',stat(st.images)],['Links with href',stat(st.links)],['Forms',stat(st.forms)],['Script elements',stat(st.scripts)],['Stylesheets',stat(st.stylesheets)]],'Current DOM inventory'));
 root.append(makeTable(['SEO metadata (observed)','Value'],[['Title',s.page.title],['First description length',s.head.descriptionLength===null?'Unavailable':s.head.descriptionLength+' characters (capped at 1000)'],['Canonical destinations (query hidden)',s.head.canonicals.join(' · ')||'None observed'],['Recognized robots meta tokens',s.head.robots.map(r=>r.name+': '+(r.directives.join(', ')||'No recognized tokens')).join(' · ')||'None observed']],'Rendered document metadata · not indexability verification'));

}
function runLive(){
 if(busy)return;
 lastLive=null;renderLive();renderFixes();renderFindings();
 status('Reading current page snapshot…');set('live-status','Scanning current main document…');
 evaluate(LIVE_EXPRESSION,raw=>{
  try{
   const result=analyzeLive(raw);if(!result)throw Error('Unsupported snapshot');
   lastLive=result;renderPage(result.snapshot.page);renderLive();renderFixes();renderFindings();
   status('Live snapshot ready. Review observations; no changes were applied.');
  }catch{lastLive=null;renderLive();renderFixes();renderFindings();set('live-status','Live scan unavailable. Open a normal HTTP(S) webpage and retry.');status('Live snapshot unavailable.');}
 },()=>{lastLive=null;renderLive();renderFixes();renderFindings();set('live-status','Chrome could not read this page. Try a normal HTTP(S) webpage.');status('Live snapshot unavailable.');});
}
function switchTab(next){
 if(!workspaceIds.includes(next))return;
 tab=next;
 $(next==='report'?'report-issues-slot':next==='live'?'live-issues-slot':'default-issues-slot').append($('investigation-panel'));
 $(next+'-view').append($('fix-panel'));
 set('investigation-title',next==='report'||next==='live'?'Problems & solutions':'Investigation');
 for(const mode of workspaceIds){
  $(mode+'-view').hidden=mode!==next;
  const control=$(mode+'-tab');control.setAttribute('aria-selected',String(mode===next));control.setAttribute('tabindex',mode===next?'0':'-1');
 }
 resetFindingFilters();$('scan-details').open=false;
 status(next==='element'?'Element analysis is manual.':next==='live'?'Live scanning is manual.':'Reports are processed locally; no upload.');
 renderLive();renderFixes();renderFindings();
}
function onWorkspaceKey(event,mode){
 const index=workspaceIds.indexOf(mode);
 let next;
 if(event.key==='ArrowRight')next=(index+1)%workspaceIds.length;
 else if(event.key==='ArrowLeft')next=(index+workspaceIds.length-1)%workspaceIds.length;
 else if(event.key==='Home')next=0;
 else if(event.key==='End')next=workspaceIds.length-1;
 else return;
 event.preventDefault();switchTab(workspaceIds[next]);focusNode($(workspaceIds[next]+'-tab'));
}

function syncReports(){
 $('report-choice').options[0].disabled=!before;
 $('report-choice').options[1].disabled=!after;
 if(!before&&after)$('report-choice').value='after';else if(!after)$('report-choice').value='before';
 renderMetrics();renderComparison();renderFixes();renderFindings();
}
async function upload(kind,input,info,clear){
 const file=$(input).files[0],token=++fileRequests[kind];if(!file)return;
 if(kind==='before')before=null;else after=null;
 $(clear).disabled=false;syncReports();set(info,'Reading report…');
 if(file.size>5*1024*1024){set(info,'File too large (maximum 5 MB).');return;}
 try{
  const imported=importReport(JSON.parse(await file.text()));if(token!==fileRequests[kind])return;
  if(kind==='before')before=imported;else after=imported;
  $('report-choice').value=kind==='after'&&before?'before':kind;set(info,'Lighthouse '+imported.version+' · '+imported.findings.length+' findings'+(imported.limited?' (limited)':'')+' loaded.');syncReports();
 }catch{if(token!==fileRequests[kind])return;set(info,'Could not import. Select a valid Lighthouse JSON report.');}
}
function clearReport(kind,input,info,clear){
 ++fileRequests[kind];if(kind==='before')before=null;else after=null;
 $(input).value='';$(clear).disabled=true;set(info,kind==='before'?'No imported report. Maximum 5 MB.':'Import a second report to compare. Maximum 5 MB.');syncReports();
}
for(const mode of workspaceIds){const control=$(mode+'-tab');control.addEventListener('click',()=>switchTab(mode));control.addEventListener('keydown',event=>onWorkspaceKey(event,mode));}
$('scan-live').addEventListener('click',runLive);$('back-to-findings').addEventListener('click',goToProblems);$('reset-filters').addEventListener('click',()=>{resetFindingFilters();renderFindings();focusNode($('filter'));});
$('filter').addEventListener('change',renderFindings);$('priority').addEventListener('change',renderFindings);
$('finding-search').addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(renderFindings,160);});
$('report-choice').addEventListener('change',()=>{renderMetrics();renderFindings();});
$('analyze').addEventListener('click',run);$('refresh').addEventListener('click',refreshPage);
$('report-file').addEventListener('change',()=>upload('before','report-file','report-info','clear-report'));
$('after-file').addEventListener('change',()=>upload('after','after-file','after-info','clear-after'));
$('clear-report').addEventListener('click',()=>clearReport('before','report-file','report-info','clear-report'));
$('clear-after').addEventListener('click',()=>clearReport('after','after-file','after-info','clear-after'));
chrome.devtools.network.onNavigated.addListener(()=>{++request;busy=false;$('analyze').disabled=false;$('refresh').disabled=false;$('scan-live').disabled=false;lastLive=null;renderLive();clearElement();inspectedUrl='';renderReportContext();set('page-title','Page changed');set('page-url','');status('Page navigated. Refresh or analyze a new selection. Imported reports remain available.');});
$('theme-choice').value='system';
$('theme-choice').addEventListener('change',()=>{const choice=$('theme-choice').value;document.documentElement?.setAttribute('data-theme',['light','dark'].includes(choice)?choice:'system');});
$('element-view').append($('fix-panel'));
renderFindings();refreshPage();
