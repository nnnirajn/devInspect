import {normalizeIntegrity,INTEGRITY_RULES} from './integrity-rules.mjs';
import {normalizePerformance,PERFORMANCE_RULES} from './performance-rules.mjs';
import {normalizeSEO,SEO_RULES} from './seo-rules.mjs';
import {normalizeAccessibility,A11Y_RULES} from './a11y-rules.mjs';
import {cleanPage} from './engine.mjs';
import {str,num,urlInfo,fmtBytes,fmtMs} from './report-evidence.mjs';
const LIMIT=2500,RESOURCE_MAX=300;
const integer=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max?v:null;
const number=(v,max)=>num(v)!==null&&v<=max?v:null;
const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
const statKeys=['nodes','images','links','forms','scripts','stylesheets','h1','descriptions','descriptionNonempty','canonical','canonicalValid','jsonld','microdata'];
const def=(module,title,severity,cause,fix,verify)=>({module,title,severity,cause,fix,verify});
const rules={
 'html-lang':def('Accessibility','Document language is missing','Medium','The HTML lang attribute is absent or empty.','Set the actual document language on html (for WordPress use language_attributes()).','Inspect the rendered html lang and test screen-reader pronunciation.'),
 'heading-order':def('Accessibility','Heading level jump — review outline','Review','A heading follows a level more than one deeper in DOM order; visual or hidden sections may explain it.','Review the semantic outline. Use CSS for visual sizes.','Check document outline and heading navigation.'),
 'noindex':def('SEO','Noindex directive detected','Review','A robots, googlebot or bingbot meta directive contains noindex or none. It may be intentional.','Confirm indexing intent before changing anything; inspect the live response and Search Console.','Recheck the directive and indexability in the appropriate search-engine tool.'),
 'canonical-invalid':def('SEO','Canonical link destination needs review','Medium','Canonical link in the head has a blank or unsupported URL.','Set the intended absolute HTTP(S) canonical in the site metadata system.','Check the rendered canonical and actual response status separately.'),
 'image-alt':def('Accessibility','Images missing alt attributes','Medium','No alt attribute was observed; decorative images can use empty alt.','Provide an appropriate text alternative based on image purpose.','Review image context and accessibility tree; rescan.'),
 'image-size':def('Performance','Images without valid dimension attributes','Review','One or more width/height attributes are missing or not positive integer dimensions. CSS may already reserve space.','Reserve the actual intrinsic aspect ratio where needed.','Inspect layout shifts in Performance and rescan.'),
 'image-lazy-priority':def('Performance','Conflicting image loading hints','Review','The same image declares lazy loading and high fetch priority.','Confirm the LCP candidate; choose a consistent loading strategy.','Inspect request timing and the LCP candidate.'),
 'broken-image':def('Performance','Images may have failed to load','Medium','Image complete with a current source but naturalWidth zero.','Inspect Network and Console to identify the actual failure.','Fix the source and confirm it renders; rescan.'),
 'label':def('Accessibility','Form controls without obvious label hints','Review','Native control has no associated label, aria-label, aria-labelledby or title hint. Visibility and full accessible name are not evaluated.','Use a descriptive native label or correct name association; inspect computed accessible name.','Test the accessibility tree, keyboard and screen reader.'),
 'button-name':def('Accessibility','Buttons without obvious name hints','Review','Simple native button has no detected label hint or child content. CSS or other naming mechanisms may affect it.','Provide a descriptive visible label or appropriate accessible name.','Inspect computed accessible name and keyboard behavior.'),
 'positive-tab':def('Accessibility','Positive tabindex detected','Review','Explicit positive tabindex may cause unexpected focus order.','Prefer a logical DOM order and native focus behavior.','Test Tab and Shift+Tab throughout the page.'),
 'hidden-focus':def('Accessibility','Potential focusable element marked aria-hidden','High','The element itself has aria-hidden=true and nonnegative tabIndex; actual visibility/focusability is not established.','Align accessibility visibility with real interaction state; do not hide usable controls from assistive technology.','Inspect accessibility tree and test keyboard focus.'),
 'link-opener':def('Security','New-tab links explicitly opt into opener','Review','Target _blank with rel=opener is present; browser policies may still isolate it.','If the tab is independent, remove explicit opener and use noopener.','Check intended window relationships in a test environment.'),
 'insecure-form':def('Security','HTTPS forms target HTTP','High','The current form action resolves to HTTP; this does not establish an actual submission.','Configure and verify HTTPS endpoints while preserving validation and anti-CSRF protections.','Inspect the form action and redirects safely; do not submit sensitive data.'),
 'http-resource-reference':def('Security','HTTP resource references on HTTPS page','Review','HTTP URLs occur in selected resource attributes. Browser may upgrade or block them; no successful insecure request is asserted.','Review the owning markup and verified resource endpoint; use HTTPS where supported.','Check Security, Console and Network for actual mixed content behavior.'),
 'document-title':def('Accessibility','Document title is missing','Medium','The current document title is empty.','Write a descriptive, page-specific title using the existing metadata system.','Inspect the served head and route transitions.'),
 'meta-description':def('SEO','Meta description is missing or empty','Review','No nonempty description was found among scanned head meta tags.','Provide a concise, accurate page-specific description; avoid duplicate SEO systems.','Inspect the rendered head; search ranking is not guaranteed.'),
 'description-multiple':def('SEO','Multiple meta description tags','Review','Multiple description elements found in the current head.','Use one intended metadata provider and remove unintended duplicate tags.','Recheck the rendered document head.'),
 'canonical-missing':def('SEO','No canonical link observed','Review','No canonical link in the scanned head; not having one is not automatically an SEO error.','Review whether a canonical declaration is appropriate for this page.','Check intended canonical and search-engine indexing separately.'),
 'canonical-multiple':def('SEO','Multiple canonical links','Medium','Multiple canonical links were observed; they may conflict.','Consolidate unintended duplicate canonical declarations.','Recheck the rendered head and indexing intent.'),
 'h1-missing':def('SEO','No H1 observed','Review','No H1 in the scanned document; this is an editorial review, not a ranking or WCAG failure.','Review meaningful page headings and document outline.','Inspect the page outline and heading navigation.'),
 'h1-multiple':def('SEO','Multiple H1 headings — review outline','Review','More than one H1 observed; this is not inherently invalid.','Review whether the headings accurately reflect content sections.','Inspect the heading outline in context.'),
 'http-page':def('Security','Page uses HTTP','High','The inspected document URL uses HTTP.','Review HTTPS deployment and safe redirects with the site owner.','Verify HTTPS availability and certificate behavior in the browser.'),
 'large-resource':def('Performance','Large observed resource transfers','Review','At least 256 KiB transfer size exposed by Resource Timing; this is a review threshold, not an optimization score.','Use Network to verify resource type, caching and actual need. Optimize only relevant resources.','Repeat controlled Lighthouse/Network measurements.'),
 'slow-resource':def('Performance','Long observed resource durations','Review','At least 1 second duration exposed by Resource Timing; duration alone does not establish a bottleneck.','Review request timing and initiators in Network before selecting fixes.','Compare comparable runs and the critical rendering path.')
};
function cleanRow(v){if(!object(v))return null;const selector=str(v.selector,500),url=urlInfo(v.url)?.display||'',name=str(v.tag,40);
 return selector||url||name?{selector,url,name,fields:[],reasons:[]}:null;}
export function analyzeLive(raw){
 if(!object(raw)||raw.version!==1||raw.supported!==true||!object(raw.stats)||!object(raw.counts)||!object(raw.samples))return null;
 const page=cleanPage(raw.page);if(!/^https?:\/\//.test(page.url))return null;
 const stats={};for(const k of statKeys)stats[k]=integer(raw.stats[k],LIMIT);
 if(stats.nodes===null||stats.nodes===0)return null;
 const partial=raw.partial!==false;
 const queryFree=raw.page?.queryFree===true&&typeof raw.page.url==='string'&&!/[?#]/.test(raw.page.url);
 const resources=[];
 for(const r of Array.isArray(raw.resources)?raw.resources.slice(0,RESOURCE_MAX):[]){
  if(!object(r))continue;const url=urlInfo(r.url)?.display;if(!url)continue;
  const bytes=number(r.bytes,1e12);resources.push({url,kind:str(r.kind,40)||'Other',bytes:bytes>0?bytes:null,ms:number(r.ms,86400000)});
 }
 const resourceCount=integer(raw.resourceCount,1e7);
 const issues=[],checked=[];
 function add(id,count,rows=[],evidence=''){
  if(count===null)return;
  checked.push(id);
  if(count<=0)return;
  const d=rules[id];
  issues.push({id,...d,count,evidence:evidence||count+' observed in this snapshot'+(partial?' (partial DOM scan)':''),rows:rows.slice(0,12),rowsLimited:count>rows.length&&rows.length>0,confidence:'Live observation',source:'Bounded main-document snapshot'});
 }
 const sampleIds=['html-lang','heading-order','noindex','canonical-invalid','image-alt','image-size','image-lazy-priority','broken-image','label','button-name','positive-tab','hidden-focus','link-opener','insecure-form','http-resource-reference'];
 for(const id of sampleIds){
  const count=Object.hasOwn(raw.counts,id)?integer(raw.counts[id],stats.nodes):partial?null:0;
  const rows=Array.isArray(raw.samples[id])?raw.samples[id].slice(0,5).map(cleanRow).filter(Boolean):[];
  add(id,count,rows);
 }
 add('document-title',raw.titlePresent===false?1:raw.titlePresent===true?0:null,[],'Document title is empty.');
 add('http-page',page.url.startsWith('http:')?1:0,[],'Current URL uses HTTP.');
 if(!partial){
  add('meta-description',stats.descriptionNonempty===null?null:Number(!stats.descriptionNonempty),[],'No nonempty description observed.');
  add('canonical-missing',stats.canonical===null?null:Number(!stats.canonical),[],'No canonical declaration observed.');
  add('h1-missing',stats.h1===null?null:Number(!stats.h1),[],'No H1 observed.');
 }
 for(const [id,key] of [['description-multiple','descriptions'],['canonical-multiple','canonical'],['h1-multiple','h1']]){
  const v=stats[key];add(id,v===null?null:v>1?v:0,[],v+' observed'+(partial?' so far':'')+'.');
 }
 const large=resources.filter(r=>r.bytes!==null&&r.bytes>=262144).sort((a,b)=>b.bytes-a.bytes);
 const slow=resources.filter(r=>r.ms!==null&&r.ms>=1000).sort((a,b)=>b.ms-a.ms);
 const rows=r=>r.map(v=>({url:v.url,selector:'',name:v.kind,fields:[['Reported transfer',fmtBytes(v.bytes)],['Duration',fmtMs(v.ms)]],reasons:[]}));
 add('large-resource',large.length,rows(large),' '+large.length+' resource entries ≥ 256 KiB with exposed transfer sizes.');
 add('slow-resource',slow.length,rows(slow),slow.length+' resource entries ≥ 1 second.');
 const strict=normalizeAccessibility(raw.accessibility);
 if(strict){
  for(const id of Object.keys(A11Y_RULES)){
   const index=issues.findIndex(f=>f.id===id),fresh=strict.issues.find(f=>f.id===id);
   if(index>=0&&(!strict.coverage.partial&&strict.checked.includes(id)||fresh&&fresh.count>=issues[index].count))issues.splice(index,1);
   if(fresh&&!issues.some(f=>f.id===id))issues.push(fresh);
  }
  for(const id of strict.checked)if(!checked.includes(id))checked.push(id);
 }
 const strictSEO=normalizeSEO(raw.seo);
 if(strictSEO){
  for(const id of Object.keys(SEO_RULES)){
   const index=issues.findIndex(f=>f.id===id),fresh=strictSEO.issues.find(f=>f.id===id);
   if(index>=0&&(!strictSEO.coverage.partial&&strictSEO.checked.includes(id)||fresh&&(fresh.count??1)>=(issues[index].count??1)))issues.splice(index,1);
   if(fresh&&!issues.some(f=>f.id===id))issues.push(fresh);
  }
  for(const id of strictSEO.checked)if(!checked.includes(id))checked.push(id);
  // Prefer specific conflicting-canonical evidence over the generic duplicate rule.
  if(!strictSEO.coverage.partial&&strictSEO.issues.some(f=>f.id==='canonical-conflicting')){const i=issues.findIndex(f=>f.id==='canonical-multiple');if(i>=0)issues.splice(i,1);}
 }
 const strictPerf=normalizePerformance(raw.performanceAudit);
 if(strictPerf){
  for(const id of Object.keys(PERFORMANCE_RULES)){
   const index=issues.findIndex(f=>f.id===id),fresh=strictPerf.issues.find(f=>f.id===id);
   // Independent timing samples may be incomplete. Preserve earlier evidence
   // rather than claiming a missing entry was fixed.
   if(index>=0&&fresh&&(fresh.count??1)>=(issues[index].count??1))issues.splice(index,1);
   if(fresh&&!issues.some(f=>f.id===id))issues.push(fresh);
  }
  for(const id of strictPerf.checked)if(!checked.includes(id))checked.push(id);
 }
 const strictIntegrity=normalizeIntegrity(raw.integrityAudit);
 if(strictIntegrity){
  for(const id of Object.keys(INTEGRITY_RULES)){
   const index=issues.findIndex(f=>f.id===id),fresh=strictIntegrity.issues.find(f=>f.id===id);
   // Merge overlapping rule IDs, preserving earlier evidence if the new
   // independent snapshot did not observe as many candidates.
   if(index>=0&&fresh&&(fresh.count??1)>=(issues[index].count??1))issues.splice(index,1);
   if(fresh&&!issues.some(f=>f.id===id))issues.push(fresh);
  }
  for(const id of strictIntegrity.checked)if(!checked.includes(id))checked.push(id);
 }
 issues.sort((a,b)=>({High:3,Medium:2,Review:1})[b.severity]-({High:3,Medium:2,Review:1})[a.severity]);
 const nav={};for(const k of ['ttfb','dcl','load'])nav[k]=number(raw.nav?.[k],86400000);
 const scanTiming=object(raw.scanTiming)?Object.fromEntries(['baseMs','performanceMs','accessibilityMs','seoMs','integrityMs','totalMs'].map(k=>[k,number(raw.scanTiming[k],86400000)])):null;
 const head={descriptionLength:integer(raw.head?.descriptionLength,1000),canonicals:[],robots:[]};
 for(const value of Array.isArray(raw.head?.canonicals)?raw.head.canonicals.slice(0,4):[]){const u=urlInfo(value)?.display;if(u)head.canonicals.push(u);}
 for(const r of Array.isArray(raw.head?.robots)?raw.head.robots.slice(0,6):[]){
  if(!object(r)||!['robots','googlebot','bingbot'].includes(r.name))continue;
  const directives=(Array.isArray(r.directives)?r.directives.slice(0,9):[]).filter(v=>['index','noindex','follow','nofollow','none','all','nosnippet','noarchive','noimageindex'].includes(v));head.robots.push({name:r.name,directives});
 }
 return {snapshot:{page,head,accessibility:strict?.coverage||null,seo:strictSEO?.coverage||null,performanceAudit:strictPerf?.coverage||null,integrityAudit:strictIntegrity?.coverage||null,epoch:number(raw.page?.epoch,1e15),queryFree,partial,stats,resources,resourceCount,nav,scanTiming},result:{issues,checked}};
}
