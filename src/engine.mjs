import {normalizeIntegrity,INTEGRITY_RULES} from './integrity-rules.mjs';
import {normalizePerformance,PERFORMANCE_RULES} from './performance-rules.mjs';
import {normalizeSEO,SEO_RULES} from './seo-rules.mjs';
import {normalizeAccessibility,A11Y_RULES} from './a11y-rules.mjs';
export const MODULES=['SEO','Performance','Accessibility','Technical','Security'];
const string=(x,n=160)=>typeof x==='string'?x.slice(0,n):'';
const num=x=>typeof x==='number'&&Number.isFinite(x)?x:null;
const flag=x=>x===true?true:x===false?false:null;
export function cleanPage(raw){
  const p=raw&&typeof raw==='object'?raw:{};
  let url='';
  try {const u=new URL(string(p.url,500));if(['http:','https:','file:'].includes(u.protocol))url=(u.protocol==='file:'?'file://':u.origin)+u.pathname;}catch{}
  return {title:string(p.title)||'Untitled page',url};
}
export function cleanSnapshot(raw){
  const page=cleanPage(raw?.page), r=raw?.element;
  if(!r||typeof r!=='object'||!string(r.tag,40))return {page,element:null};
  const e={};
  for(const k of ['tag','id','classes','text','role','priority'])e[k]=string(r[k],160);
  e.selector=string(r.selector,2500);
  for(const k of ['width','height','epoch','tabIndex'])e[k]=num(r[k]);
  for(const k of ['altPresent','altEmpty','ariaHidden','ariaName','hrefPresent','targetBlank','opener','explicitTab','widthAttr','heightAttr','lazy','imageBroken','insecureDestination'])e[k]=flag(r[k]);
  return {page,element:e,queryFree:raw.page?.queryFree===true&&typeof raw.page.url==='string'&&!/[?#]/.test(raw.page.url),accessibility:normalizeAccessibility(raw.accessibility,'element'),seo:normalizeSEO(raw.seo,'element'),performanceAudit:normalizePerformance(raw.performanceAudit,'element'),integrityAudit:normalizeIntegrity(raw.integrityAudit,'element')};
}
const issue=(id,module,title,severity,confidence,evidence,cause,fix,verify)=>({id,module,title,severity,confidence,evidence,cause,fix,verify,source:'Selected element'});
export function analyze(snapshot){
  const e=snapshot.element, issues=[], checked=[];
  if(!e)return {issues,checked};
  const check=(id,applicable,condition,details)=>{
    if(!applicable||condition===null)return;
    checked.push(id);
    if(condition)issues.push(issue(id,...details));
  };
  const image=e.tag==='img';
  check('image-alt',image,e.altPresent===null?null:!e.altPresent,['Accessibility','Image has no alt attribute','High','Observed','alt attribute is absent.','A text alternative may not have been provided; informative images need meaningful alt text. SEO image context may also be affected.','Add purpose-specific alt text; use alt="" only for genuinely decorative images.','Recheck this element and confirm its purpose manually.']);
  check('image-alt-context',image && e.altPresent===true,e.altEmpty,['Accessibility','Empty image text alternative: review purpose','Review','Needs review','alt is present but empty.','This is appropriate for decorative images, but could omit useful context for informative images.','Only supply descriptive alt if the image conveys information.','Review the image purpose; do not treat an empty alt as automatically wrong.']);
  check('image-size',image,e.widthAttr===null||e.heightAttr===null?null:(!e.widthAttr||!e.heightAttr),['Performance','Image dimensions need review','Review','Needs review','One or both HTML dimension attributes are missing.','If CSS or an aspect ratio does not reserve space, the image could cause layout shifts.','Reserve the correct aspect ratio with width/height attributes or CSS.','Re-run Lighthouse and compare CLS under the same conditions.']);
  check('image-lazy-priority',image,e.lazy===null?null:e.lazy&&e.priority==='high',['Performance','Conflicting image loading hints','Review','Needs review','loading="lazy" and fetchpriority="high" coexist.','Lazy loading and a high priority hint may work against the intended loading strategy.','Check whether the image is above the fold or the LCP element before changing its hints.','Check the LCP element and request timing in Chrome Performance.']);
  check('broken-image',image,e.imageBroken,['Technical','Image did not decode or load','High','Observed','The image is complete, has a current source, and naturalWidth is zero.','The resource may be unavailable or invalid; the browser snapshot does not establish the cause.','Use Network and Console to identify the failed request or decoding error.','After correcting the resource, recheck the image.']);
  check('positive-tab',e.explicitTab===true,e.tabIndex===null?null:e.tabIndex>0,['Accessibility','Positive tabindex changes focus order','Review','Observed','tabindex resolves to a positive value.','Explicit positive focus order can make keyboard navigation inconsistent with the document reading order.','Prefer logical DOM order and tabindex="0" where appropriate.','Test Tab and Shift+Tab manually.']);
  check('hidden-focus',e.ariaHidden!==null && e.tabIndex!==null,e.ariaHidden && e.tabIndex>=0,['Accessibility','Focusable element is marked aria-hidden','High','Observed','aria-hidden="true" on an element with nonnegative tabIndex.','Keyboard users may reach a control omitted from assistive technology.','Remove aria-hidden on interactive controls or ensure hidden content cannot receive focus.','Verify keyboard focus and the accessibility tree.']);
  check('link-opener',e.tag==='a',e.targetBlank===null||e.opener===null?null:e.targetBlank&&e.opener,['Security','New tab explicitly opts into opener','Review','Observed','target="_blank" with rel="opener".','The linked page may retain a reference to its opener where browser policies permit.','Remove rel="opener" unless needed; prefer rel="noopener" for independent tabs.','Recheck link attributes; review the intended opener relationship.']);
  check('insecure-form',e.tag==='form',e.insecureDestination,['Security','HTTPS form targets HTTP','High','Observed','Form action resolves to HTTP on an HTTPS page.','Submitted information could be exposed in transit or blocked by browser protection.','Use a verified HTTPS endpoint. Never submit sensitive data during an audit.','Recheck the form action; verify endpoint configuration separately.']);
  const strict=snapshot.accessibility;
  if(strict){
   for(const id of Object.keys(A11Y_RULES)){
    const index=issues.findIndex(f=>f.id===id),fresh=strict.issues.find(f=>f.id===id);
    if(index>=0&&(fresh||strict.checked.includes(id)))issues.splice(index,1);
    if(fresh&&!issues.some(f=>f.id===id))issues.push(fresh);
   }
   for(const id of strict.checked)if(!checked.includes(id))checked.push(id);
  }
 const strictSEO=snapshot.seo;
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
 const strictPerf=snapshot.performanceAudit;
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
 const strictIntegrity=snapshot.integrityAudit;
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
  return {issues,checked};
}
export function compare(previous,current){
  const a=previous?.snapshot?.element,b=current?.snapshot?.element;
  if(!a||!b||!a.selector||!b.selector||a.epoch===null||b.epoch===null||!previous.snapshot.page.url||previous.snapshot.page.url!==current.snapshot.page.url||a.epoch!==b.epoch||a.selector!==b.selector||a.tag!==b.tag||a.id!==b.id)return null;
  const next=new Set(current.result.issues.map(i=>i.id)),checked=new Set(current.result.checked);
  return previous.result.issues.map(i=>({title:i.title,status:next.has(i.id)?'Still detected':checked.has(i.id)?'Condition no longer detected':'Not rechecked'}));
}
