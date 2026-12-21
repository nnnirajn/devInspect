import {scanIntegrity} from './integrity-scan.mjs';
import {scanPerformance} from './performance-scan.mjs';
import {scanSEO} from './seo-scan.mjs';
import {scanAccessibility} from './a11y-scan.mjs';
// Fixed, user-triggered expression. Runs in the main document's page context.
// Never reads form values, cookies, storage, headers or response bodies. SEO reads bounded inline JSON-LD locally.
// Original collector has no DOM writes, observers, fetches, style or layout reads.
// v0.9.0 adds a separately bounded read-only accessibility/style pass.
export function collectLivePage(accessibilityScan=null,seoScan=null,performanceScan=null,integrityScan=null){
 const MAX=2500, LIMIT=100, RESOURCE_MAX=300, START=performance.now();
 const short=(v,n=160)=>typeof v==='string'?v.slice(0,n):'';
 const cleanUrl=value=>{if(typeof value!=='string'||!value.trim()||value.length>8192)return '';try{const u=new URL(value,document.baseURI);return ['http:','https:'].includes(u.protocol)?short(u.origin+u.pathname,500):'';}catch{return '';}};
 const proto=value=>{try{return new URL(value,document.baseURI).protocol;}catch{return '';}};
 const page={title:short(document.title),url:cleanUrl(location.href),queryFree:!location.search&&!location.hash,epoch:performance.timeOrigin,https:location.protocol==='https:'};
 if(!page.url||!document.documentElement)return {version:1,supported:false};
 const stats={nodes:0,images:0,links:0,forms:0,scripts:0,stylesheets:0,h1:0,descriptions:0,descriptionNonempty:0,canonical:0,canonicalValid:0,jsonld:0,microdata:0};
 const counts=Object.create(null),samples=Object.create(null);
 const head={descriptionLength:null,canonicals:[],robots:[]};
 const selector=n=>{
  const parts=[];
  for(let depth=0;n&&depth<12;depth++,n=n.parentElement){
   const tag=short(n.localName,40);
   if(!/^[a-z][a-z0-9-]*$/.test(tag))return '';
   let index=1,p=n.previousElementSibling;while(p&&index<128){p=p.previousElementSibling;index++;}
   if(p)return '';
   parts.unshift(tag+':nth-child('+index+')');
  }
  return n?'':short(parts.join(' > '),500);
 };
 const hit=(rule,n,url='')=>{
  counts[rule]=(counts[rule]||0)+1;
  if(!samples[rule])samples[rule]=[];
  if(n&&samples[rule].length<5)samples[rule].push({selector:selector(n),tag:short(n.localName,40),url:cleanUrl(url)||''});
 };
 // Do not resolve labels/accessible names generally. Flag only clear missing
 // label hints on simple native controls; manual accessibility tree review.
 const textHint=n=>{let child=n.firstChild;for(let i=0;child&&i<12;i++,child=child.nextSibling){if(child.nodeType===3&&short(child.nodeValue,200).trim())return true;if(child.nodeType===1)return true;}return !!child;};
 const walker=document.createTreeWalker(document.documentElement,1);
 let n=walker.currentNode,previousHeading=0;
 while(n&&stats.nodes<MAX&&performance.now()-START<LIMIT){
  stats.nodes++;
  const t=n.localName,attr=k=>short(n.getAttribute(k),1000),has=k=>n.hasAttribute(k);
  const tokens=k=>attr(k).toLowerCase().split(/\s+/);
  if(t==='html'&&!attr('lang').trim())hit('html-lang',n);
  if(/^h[1-6]$/.test(t)){
   const level=Number(t[1]);if(level===1)stats.h1++;
   if(previousHeading&&level>previousHeading+1)hit('heading-order',n);
   previousHeading=level;
  }
  if(t==='meta'&&n.parentElement?.localName==='head'){
   const name=attr('name').toLowerCase().trim(),content=attr('content').trim();
   if(name==='description'){stats.descriptions++;if(content)stats.descriptionNonempty++;if(head.descriptionLength===null)head.descriptionLength=content.length;}
   if(['robots','googlebot','bingbot'].includes(name)&&head.robots.length<6){const known=content.toLowerCase().split(/[\s,]+/).filter(v=>['index','noindex','follow','nofollow','none','all','nosnippet','noarchive','noimageindex'].includes(v));head.robots.push({name,directives:[...new Set(known)].slice(0,9)});}
   if(['robots','googlebot','bingbot'].includes(name)&&content.toLowerCase().split(/[\s,]+/).some(v=>v==='noindex'||v==='none'))hit('noindex',n);
  }
  if(t==='link'){
   const rel=tokens('rel');
   if(rel.includes('canonical')&&n.parentElement?.localName==='head'){
    stats.canonical++;
    if(attr('href').trim()&&cleanUrl(attr('href'))){stats.canonicalValid++;if(head.canonicals.length<4)head.canonicals.push(cleanUrl(attr('href')));}
    else hit('canonical-invalid',n);
   }
   if(rel.includes('stylesheet'))stats.stylesheets++;
  }
  if(t==='script'){stats.scripts++;if(attr('type').toLowerCase().trim()==='application/ld+json')stats.jsonld++;}
  if(has('itemscope'))stats.microdata++;
  if(t==='img'){
   stats.images++;
   if(!has('alt'))hit('image-alt',n);
   if(!has('width')||!has('height')||!/^\d+$/.test(attr('width'))||!/^\d+$/.test(attr('height'))||Number(attr('width'))===0||Number(attr('height'))===0)hit('image-size',n);
   if(attr('loading').toLowerCase()==='lazy'&&attr('fetchpriority').toLowerCase()==='high')hit('image-lazy-priority',n);
   if(n.complete===true&&n.naturalWidth===0&&n.currentSrc)hit('broken-image',n,n.currentSrc);
  }
  const isControl=['input','select','textarea'].includes(t);
  const type=t==='input'?attr('type').toLowerCase():'';
  const named=!!attr('aria-label').trim()||!!attr('aria-labelledby').trim()||!!attr('title').trim();
  if(isControl&&!['hidden','submit','reset','button','image'].includes(type)&&!n.hidden&&!n.disabled&&!named&&n.labels?.length===0)hit('label',n);
  if(t==='button'&&!n.hidden&&!n.disabled&&!named&&!n.labels?.length&&!textHint(n))hit('button-name',n);
  if(has('tabindex')&&n.tabIndex>0)hit('positive-tab',n);
  if(attr('aria-hidden').toLowerCase()==='true'&&n.tabIndex>=0&&!n.hidden&&!n.disabled)hit('hidden-focus',n);
  if(t==='a'&&has('href')){
   stats.links++;
   if(attr('target').toLowerCase()==='_blank'&&tokens('rel').includes('opener'))hit('link-opener',n);
  }
  if(t==='form'){
   stats.forms++;
   if(page.https&&proto(n.action)==='http:')hit('insecure-form',n,n.action);
  }
  if(page.https){
   const source=(['img','script','iframe','audio','video','source','embed'].includes(t)?'src':t==='object'?'data':'')||(t==='link'&&tokens('rel').includes('stylesheet')?'href':'');
   if(source&&attr(source)&&proto(attr(source))==='http:')hit('http-resource-reference',n,attr(source));
  }
  n=walker.nextNode();
 }
 const partial=!!n;
 // The resource buffer can be incomplete. Read a bounded prefix, do not
 // enlarge/clear the buffer, register observers, or make network requests.
 let resources=[],resourceCount=null,nav=null;
 try {
  const entries=performance.getEntriesByType('resource');resourceCount=entries.length;
  for(let i=0;i<Math.min(entries.length,RESOURCE_MAX);i++){
   const e=entries[i],url=cleanUrl(e.name);if(!url)continue;
   resources.push({url,kind:short(e.initiatorType,40),bytes:e.transferSize>0?e.transferSize:null,ms:e.duration});
  }
  const e=performance.getEntriesByType('navigation')[0];
  if(e)nav={ttfb:e.responseStart>0?e.responseStart-e.startTime:null,dcl:e.domContentLoadedEventEnd>0?e.domContentLoadedEventEnd-e.startTime:null,load:e.loadEventEnd>0?e.loadEventEnd-e.startTime:null};
 }catch{}
 // Measure only this manual scan. No observers, network, persistent telemetry or page writes.
 const duration=(from,to)=>Number.isFinite(from)&&Number.isFinite(to)&&to>=from?to-from:null;
 const scanTiming={baseMs:duration(START,performance.now())};
 const timed=(fn,key)=>{
  if(typeof fn!=='function'){scanTiming[key]=null;return null;}
  const start=performance.now();let result=null;
  try{result=fn();}catch{}
  finally{scanTiming[key]=duration(start,performance.now());}
  return result;
 };
 const performanceAudit=timed(performanceScan,'performanceMs');
 const accessibility=timed(accessibilityScan,'accessibilityMs');
 const seo=timed(seoScan,'seoMs');
 const integrityAudit=timed(integrityScan,'integrityMs');
 scanTiming.totalMs=duration(START,performance.now());
 return {version:1,supported:true,page,stats,counts,samples,partial,resources,resourceCount,nav,head,accessibility,seo,performanceAudit,integrityAudit,scanTiming,titlePresent:!!short(document.title,1000).trim()};
}
export const LIVE_EXPRESSION='('+collectLivePage.toString()+')('+scanAccessibility.toString()+','+scanSEO.toString()+','+scanPerformance.toString()+','+scanIntegrity.toString()+')';
