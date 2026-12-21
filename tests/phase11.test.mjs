import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {scanPerformance} from '../src/performance-scan.mjs';
import {normalizePerformance,PERFORMANCE_RULES} from '../src/performance-rules.mjs';
import {LIVE_EXPRESSION} from '../src/live-snapshot.mjs';
import {analyzeLive} from '../src/live-engine.mjs';
import {cleanSnapshot,analyze} from '../src/engine.mjs';
import {buildAdvanced} from '../src/advanced-intelligence.mjs';
import {exportModel,reportHTML} from '../src/audit-export.mjs';

function fixture({bad=true,large=0,extraEntries=0,extraImages=0,elapsed=false,scroll=0}={}){
 const nodes=[],entries=[],ids=new Map();let clock=0,rectRead=0,navReads=0;
 const page='https://site.test/page',secret='?token=private-secret';
 const document={title:'Test page',baseURI:page,createTreeWalker:()=>{let i=0;return {get currentNode(){return nodes[i]},nextNode:()=>nodes[++i]||null};},getElementById:id=>ids.get(id)||null,getElementsByName:()=>[],get cookie(){throw Error('cookie read');}};
 function node(localName,attrs={},parent=null,props={}){
  const n={localName,ownerDocument:document,nodeType:1,parentElement:parent,previousElementSibling:parent?.lastElementChild||null,firstChild:null,childElementCount:0,tabIndex:-1,labels:[],getAttribute:k=>{if(k==='value')throw Error('form read');return Object.hasOwn(attrs,k)?attrs[k]:null;},hasAttribute:k=>Object.hasOwn(attrs,k),getAttributeNames:()=>Object.keys(attrs),get value(){throw Error('form read');},...props};
  if(parent){parent.lastElementChild=n;parent.childElementCount++;}if(attrs.id)ids.set(attrs.id,n);nodes.push(n);return n;
 }
 const html=node('html',{lang:'en'}),head=node('head',{},html),body=node('body',{},html);document.documentElement=html;document.head=head;document.body=body;
 const box=(top,width=200,height=100)=>()=>{rectRead++;return {top,left:0,width,height};};
 const img=node('img',{src:'/hero.jpg'+secret,loading:bad?'lazy':'eager',fetchpriority:bad?'low':'auto',width:'200',height:'100',alt:'Meaningful picture'},body,{complete:true,naturalWidth:bad?1800:200,naturalHeight:bad?900:100,currentSrc:page.replace('/page','/hero.jpg')+secret,getBoundingClientRect:box(20)});
 if(bad){
  node('img',{src:'/below.jpg',width:'200',height:'100',alt:''},body,{getBoundingClientRect:box(2000),naturalWidth:200,naturalHeight:100,complete:true});
  node('iframe',{src:'/embed'},body,{getBoundingClientRect:box(2200)});
  node('video',{preload:'auto'},body,{getBoundingClientRect:box(2200)});
  node('audio',{autoplay:''},body);
  node('script',{src:'/app.js'+secret},head);
  node('script',{src:'/repeat.js',defer:''},head);node('script',{src:'/repeat.js',defer:''},head);
  node('link',{rel:'stylesheet',href:'/app.css'},head);node('link',{rel:'stylesheet',href:'/app.css'},head);
  node('link',{rel:'preload',href:'/font.woff2',as:'font'},head);
  node('link',{rel:'preload',href:'/resource'},head);node('link',{rel:'preload',href:'/resource'},head);
  for(let i=0;i<3;i++)node('img',{src:'/high'+i+'.jpg',fetchpriority:'high',alt:''},body,{getBoundingClientRect:box(2200)});
 }
 for(let i=0;i<extraImages;i++)node('img',{src:'/i'+i+'.jpg',alt:''},body,{getBoundingClientRect:box(20)});
 for(let i=0;i<large;i++)node('div',{},body);
 const entry=(path,type,bytes,duration,extra={})=>({name:'https://site.test'+path,initiatorType:type,transferSize:bytes,duration,...extra});
 if(bad){
  entries.push(entry('/hero.jpg'+secret,'img',600000,1300,{encodedBodySize:599700,decodedBodySize:599700,requestStart:10,responseStart:600,responseEnd:1300}));
  entries.push(entry('/app.js'+secret,'script',700000,1800,{encodedBodySize:699700,decodedBodySize:700000,renderBlockingStatus:'blocking'}));
  entries.push(entry('/app.css','link',250000,500,{encodedBodySize:249700,decodedBodySize:251000,renderBlockingStatus:'blocking'}));
  entries.push(entry('/repeat.js','script',10000,20),entry('/repeat.js','script',10000,20));
  entries.push(entry('/font.woff2','css',250000,500),entry('/gone.png','img',0,30,{responseStatus:404}));
  // Query variants may have the same exported path but must not become repeated identities or invented matches.
  entries.push(entry('/hero.jpg?variant=other','img',400000,1200));
  entries.push(entry('/distinct.css?a=1','link',10000,20),entry('/distinct.css?a=2','link',10000,20));
 }else entries.push(entry('/hero.jpg'+secret,'img',20000,50,{encodedBodySize:19700,decodedBodySize:19700,renderBlockingStatus:'non-blocking'}));
 for(let i=0;i<extraEntries;i++)entries.push(entry('/file'+i+'.js','script',0,30));
 const nav=bad?{startTime:0,responseStart:1100,requestStart:400,responseEnd:2000,redirectCount:2,redirectStart:10,redirectEnd:250,domainLookupStart:250,domainLookupEnd:480,connectStart:480,connectEnd:850,domInteractive:3000,domContentLoadedEventStart:3800,domContentLoadedEventEnd:3900,loadEventEnd:6000,transferSize:310000,encodedBodySize:309700,decodedBodySize:310000}:{startTime:0,responseStart:100,responseEnd:150,requestStart:50,redirectCount:0,domInteractive:300,domContentLoadedEventStart:310,domContentLoadedEventEnd:320,loadEventEnd:400,transferSize:10000,encodedBodySize:9700,decodedBodySize:30000};
 const performance={now:()=>elapsed?clock+=25:0,timeOrigin:1,getEntriesByType:k=>{if(k==='resource')return entries;if(k==='navigation'){navReads++;return [nav];}throw Error('Unsupported or observer-only timeline requested');},clearResourceTimings(){throw Error('buffer change');}};
 const context={document,location:new URL(page),URL,performance,innerWidth:900,innerHeight:800,devicePixelRatio:1,scrollY:scroll,scrollX:0,fetch(){throw Error('network');},PerformanceObserver(){throw Error('observer');}};
 return {context,img,entries,stats:()=>({rectRead,navReads})};
}
const scan=(f,selected=null)=>runInNewContext('('+scanPerformance.toString()+')(selected)',{...f.context,selected});
test('Performance detects geometry, loading, resource, navigation and markup evidence without exposing exact queries',()=>{
 const f=fixture(),raw=scan(f),result=normalizePerformance(raw);
 const ids=new Set(result.issues.map(i=>i.id));
 for(const id of ['perf-img-viewport-lazy','perf-img-viewport-low','perf-img-oversized','perf-img-offscreen-eager','perf-frame-offscreen-eager','perf-frame-size','perf-media-preload','perf-video-size','perf-media-autoplay','perf-script-head-sync','perf-script-duplicate','perf-style-duplicate','perf-preload-as','perf-preload-font-cors','perf-preload-duplicate','perf-priority-many','perf-nav-ttfb','perf-nav-redirect','perf-nav-dns','perf-nav-connect','perf-nav-download','perf-nav-dom-interactive','perf-nav-dcl-delay','perf-nav-load','perf-nav-html-size','perf-nav-uncompressed','large-resource','slow-resource','perf-resource-blocking','perf-resource-uncompressed','perf-resource-error','perf-resource-repeat','perf-js-budget','perf-css-budget','perf-font-budget','perf-total-budget'])assert.ok(ids.has(id),id);
 for(const id of Object.keys(raw.counts))assert.ok(Object.hasOwn(PERFORMANCE_RULES,id),id);
 assert.equal(raw.counts['perf-resource-repeat'],1);
 const large=raw.samples['large-resource'].filter(r=>r.url.endsWith('/hero.jpg'));
 assert.equal(large.length,2);assert.equal(large.filter(r=>r.selector).length,1);
 assert.doesNotMatch(JSON.stringify(raw),/private-secret|token=|variant=|\?a=/);
 const live=analyzeLive(runInNewContext(LIVE_EXPRESSION,f.context));
 assert.equal(live.result.issues.length,new Set(live.result.issues.map(x=>x.id)).size);
 assert.ok(live.result.issues.find(i=>i.id==='perf-img-oversized'));
 const exp=exportModel(buildAdvanced('live',live),true);
 assert.equal(exp.performanceCoverage.resourcesChecked,10);
 assert.doesNotMatch(JSON.stringify(exp),/private-secret|token=|variant=/);
 assert.match(reportHTML(exp),/Performance:.*timing entries checked/);
});
test('Healthy fixture does not generate speculative performance findings',()=>{
 const raw=scan(fixture({bad:false}));assert.deepEqual(normalizePerformance(raw).issues,[]);
});
test('Unknown timing values do not become failures or known zero transfers',()=>{
 const f=fixture({bad:false});f.entries[0].transferSize=0;f.entries[0].encodedBodySize=0;f.entries[0].decodedBodySize=0;f.entries[0].duration=0;f.entries[0].responseStatus=0;
 const raw=scan(f);assert.equal(raw.transferKnown,0);assert.equal(raw.bodyKnown,0);assert.equal(raw.knownTransfer,0);assert.ok(!raw.counts['perf-resource-error']);assert.ok(!raw.counts['perf-resource-uncompressed']);assert.ok(!raw.counts['large-resource']);
});
test('Selected element only, with no navigation or resource buffer reads',()=>{
 const f=fixture(),raw=scan(f,f.img);assert.equal(raw.nodeCount,1);assert.equal(f.stats().navReads,0);assert.equal(raw.resourcesChecked,0);
 const s=cleanSnapshot({page:{url:'https://site.test/page'},element:{tag:'img'},performanceAudit:raw});
 assert.ok(analyze(s).issues.some(i=>i.id==='perf-img-oversized'));assert.ok(!analyze(s).issues.some(i=>i.id==='perf-nav-ttfb'));
});
test('Partial DOM, resource and layout limits are enforced; scroll state avoids above-fold assumptions',()=>{
 const f=fixture({bad:false,large:4100,extraEntries:330,extraImages:90});
 const raw=scan(f);assert.equal(raw.nodeCount,4000);assert.equal(raw.partial,true);assert.equal(raw.resourcesChecked,300);assert.equal(raw.resourceLimited,true);assert.equal(raw.rectChecked,60);assert.equal(raw.rectLimited,true);
 assert.ok(raw.counts['perf-dom-size']);assert.ok(raw.counts['perf-dom-children']);assert.ok(raw.counts['perf-request-budget']);
 const scrolled=scan(fixture({scroll:500}));assert.ok(!scrolled.counts['perf-img-viewport-lazy']);assert.ok(!scrolled.counts['perf-img-offscreen-eager']);assert.ok(!scrolled.counts['perf-frame-offscreen-eager']);
 const timed=scan(fixture({elapsed:true}));assert.ok(timed.partial||timed.resourceLimited);
});
test('Performance normalizer bounds hostile values and rejects page rules in selected scope',()=>{
 const r=normalizePerformance({version:1,supported:true,nodeCount:1,partial:false,counts:{'perf-nav-ttfb':1,'perf-img-oversized':999,'perf-resource-error':1,'perf-img-viewport-low':1,'fake':1},samples:{'perf-img-viewport-low':[{selector:'img',tag:'img',url:'https://site.test/a?secret=x',fields:[['private','secret'],['Rendered box','100 × 200 CSS px']]}]}},'element');
 assert.deepEqual(r.issues.map(i=>i.id),['perf-img-viewport-low']);assert.doesNotMatch(JSON.stringify(r),/secret|fake/);
});

test('Vector-like URLs and responsive images are excluded from the intrinsic pixel-area heuristic',()=>{
 const f=fixture();f.img.currentSrc='https://site.test/vector.svg';assert.ok(!scan(f,f.img).counts['perf-img-oversized']);
 f.img.currentSrc='https://site.test/hero.jpg';const oldHas=f.img.hasAttribute;f.img.hasAttribute=k=>k==='srcset'||oldHas(k);
 assert.ok(!scan(f,f.img).counts['perf-img-oversized']);
});
