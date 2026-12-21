import {scanIntegrity} from './integrity-scan.mjs';
import {scanPerformance} from './performance-scan.mjs';
import {scanSEO} from './seo-scan.mjs';
import {scanAccessibility} from './a11y-scan.mjs';
// This fixed function is serialized by the extension solely to access DevTools $0.
// The page controls its execution environment: all returned data is untrusted.
export function collectSelection(accessibilityScan=null,seoScan=null,performanceScan=null,integrityScan=null) {
  const short = (value, max = 160) => typeof value === 'string' ? value.slice(0, max) : '';
  const page = {title: short(document.title), url: short(location.origin + location.pathname, 500),queryFree:!location.search&&!location.hash};
  const el = $0;
  if (!el || el.nodeType !== 1 || el.ownerDocument !== document || !el.isConnected || el.getRootNode() !== document) return {page, element:null};
  const tag = short(el.localName, 40);
  const attr = name => short(el.getAttribute(name), 120);
  const has = name => el.hasAttribute(name);
  // Bounded structural path; never evaluate a selector received from the page.
  const parts = [];
  let node = el, complete = true;
  for (let depth=0; node && depth<24; depth++, node=node.parentElement) {
    let index=1, prev=node.previousElementSibling;
    while(prev && index<128) {index++; prev=prev.previousElementSibling;}
    if(prev) {complete=false; break;}
    parts.unshift(short(node.localName,40)+':nth-child('+index+')');
  }
  if (node) complete=false;
  const rect=el.getBoundingClientRect();
  let preview='';
  if (/^(h[1-6]|p|button|a|span)$/.test(tag) && !el.isContentEditable) {
    let child=el.firstChild;
    for(let i=0;child && i<12 && preview.length<120;i++,child=child.nextSibling) {
      if(child.nodeType===3) preview+=short(child.nodeValue,120-preview.length);
    }
  }
  const anchor=tag==='a';
  const form=tag==='form';
  let insecureDestination=false;
  if (form && location.protocol==='https:') {
    try {insecureDestination=new URL(el.action,location.href).protocol==='http:';} catch {}
  }
  let accessibility=null;try{if(accessibilityScan)accessibility=accessibilityScan(el);}catch{}
  let seo=null;try{if(seoScan)seo=seoScan(el);}catch{}
  let performanceAudit=null;try{if(performanceScan)performanceAudit=performanceScan(el);}catch{}
  let integrityAudit=null;try{if(integrityScan)integrityAudit=integrityScan(el);}catch{}
  return {page, accessibility, seo, performanceAudit, integrityAudit, element:{
    tag, selector:complete?parts.join(' > '):'', id:attr('id'), classes:attr('class'),
    text:preview.trim(), width:Math.round(rect.width), height:Math.round(rect.height),
    epoch:performance.timeOrigin, altPresent:has('alt'), altEmpty:has('alt') && !attr('alt').trim(),
    role:attr('role'), ariaHidden:attr('aria-hidden')==='true',
    ariaName:!!attr('aria-label').trim() || !!attr('aria-labelledby').trim(),
    hrefPresent:has('href'), targetBlank:anchor && attr('target').toLowerCase()==='_blank',
    opener:anchor && /(^|\s)opener(\s|$)/i.test(attr('rel')),
    tabIndex:el.tabIndex, explicitTab:has('tabindex'),
    widthAttr:has('width'), heightAttr:has('height'),
    lazy:attr('loading')==='lazy', priority:attr('fetchpriority'),
    imageBroken:tag==='img' && el.complete && el.naturalWidth===0 && !!el.currentSrc,
    insecureDestination
  }};
}
export const PAGE_EXPRESSION = '({title: String(document.title).slice(0,160), url: String(location.origin + location.pathname).slice(0,500)})';
export const SELECTION_EXPRESSION = '('+collectSelection.toString()+')('+scanAccessibility.toString()+','+scanSEO.toString()+','+scanPerformance.toString()+','+scanIntegrity.toString()+')';
