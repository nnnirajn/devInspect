// Data-only helpers for concise issue cards. Never infer a selector from a URL.
import {fmtMs} from './report-evidence.mjs';
const bounded=(v,n)=>Array.isArray(v)?v.slice(0,n):[];
const phaseIdeas={
 ttfb:'Check HTML response timing and redirects in Network. Investigate server/CDN latency before changing frontend code.',
 discovery:'Check the actual LCP request initiator and initial HTML. Prioritize the confirmed LCP resource only; do not lazy-load that image.',
 download:'Check the confirmed LCP resource size and transfer timing. If it is an image, compare correctly sized responsive variants and compression.',
 render:'Inspect the LCP element and its parent CSS, visibility/reveal animations, blocking styles, fonts and main-thread tasks. Remove only a verified unnecessary rendering dependency.'
};
export function issueGuide(item,report=null,selectedElement=null){
 const deep=item.id==='lh:largest-contentful-paint'?report?.deep?.lcp:item.id==='lh:cumulative-layout-shift'?report?.deep?.cls:null;
 const targets=[],seen=new Set();
 const add=(r,kind)=>{
  const selector=r?.selector||'',url=r?.url||r?.display||'';
  if(!selector&&!url)return;
  const identity=JSON.stringify([selector,r.urlKey||r.key||url]);
  if(seen.has(identity))return;seen.add(identity);
  targets.push({selector,url,kind,source:r.source||'',fields:bounded(r.fields,12)});
 };
 if(deep){
  // Evidence sharing the metric's selector is a useful lead, not causal proof.
  for(const r of bounded(deep.matches,24))if(r.selector||r.url)add(r,'Related resource');
  for(const r of bounded(deep.rows,24))if(r.selector||r.url)add(r,'Reported layout target');
  for(const n of bounded(deep.nodes,16))if(!targets.some(t=>t.selector===n.selector))add(n,'Reported element');
  for(const r of bounded(deep.resources,16))if(!targets.some(t=>t.url===r.display))add(r,'Reported resource');
 }
 for(const r of bounded(item.rows,50))add(r,report?'Reported target':'Observed target');
 if(selectedElement?.selector)add(selectedElement,'Selected element');
 // Keep locatable targets first, preserving the order of links from deep evidence.
 targets.sort((a,b)=>Number(!!b.selector)-Number(!!a.selector));
 const part=deep&&item.id==='lh:largest-contentful-paint'&&deep.largest?.value>0?deep.largest:null;
 const solution=part&&Object.hasOwn(phaseIdeas,part.id)?phaseIdeas[part.id]:item.fix||'Inspect the original audit evidence and validate the cause before making changes.';
 const gif=targets.some(t=>/\.gif$/i.test(t.url));
 const imageAudit=/^lh:(image-delivery-insight|efficient-animated-content|modern-image-formats|uses-optimized-images)$/.test(item.id);
 return {solution,context:part?'Largest available reported phase: '+part.label+' ('+fmtMs(part.value)+'). '+(deep.phases?.length<4?'Partial timings.':''):'',
  extra:gif&&(deep||imageAudit)?'A related GIF was reported. If animated, compare an optimized WebM/MP4 or a suitable static WebP if motion is unnecessary. Verify appearance, accessibility and the actual LCP in a new run.':'',
  targets:targets.slice(0,50),limited:targets.length>50};
}
