import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {LIVE_EXPRESSION} from '../src/live-snapshot.mjs';
import {analyzeLive} from '../src/live-engine.mjs';
import {buildFixes,exampleFor,STACKS} from '../src/fix-intelligence.mjs';
function fakePage({huge=false,https=true,elapsed=false}={}){
 const url=(https?'https':'http')+'://site.test/demo?private=abc#frag';
 const nodes=[];
 function node(tag,attrs={},parent=null,extra={}){
  const n={nodeType:1,localName:tag,parentElement:parent,previousElementSibling:nodes.filter(x=>x.parentElement===parent).at(-1)||null,firstChild:null,tabIndex:-1,labels:[],getAttribute:k=>Object.hasOwn(attrs,k)?attrs[k]:null,hasAttribute:k=>Object.hasOwn(attrs,k)};Object.defineProperties(n,Object.getOwnPropertyDescriptors(extra));
  nodes.push(n);return n;
 }
 const html=node('html'),head=node('head',{},html),body=node('body',{},html);
 node('meta',{name:'robots',content:'noindex, nofollow'},head);node('link',{rel:'canonical',href:'javascript:alert(1)'},head);
 node('script',{type:'application/ld+json'},head,{get textContent(){throw Error('JSON-LD textContent getter must not be read');}});
 node('h1',{},body);node('h3',{},body);node('img',{src:'http://assets.test/a.jpg?secret=x'},body,{complete:true,naturalWidth:0,currentSrc:'http://assets.test/a.jpg?secret=x'});
 node('img',{alt:'',width:'100',height:'100'},body);
 node('input',{type:'text'},body,{get value(){throw Error('Form values must not be read');}});
 node('input',{type:'hidden'},body,{get value(){throw Error('Hidden values must not be read');}});
 node('button',{'aria-hidden':'true',tabindex:'2'},body,{tabIndex:2});
 node('button',{},body,{labels:[{}]});
 node('form',{},body,{action:'http://site.test/send?private=1'});
 node('a',{href:'/x',target:'_blank',rel:'opener'},body);
 if(huge)for(let i=nodes.length;i<2605;i++)node('div',{},body);
 let i=0,time=0;
 const document={title:'',baseURI:url,documentElement:html,createTreeWalker:()=>{let cursor=0;return {get currentNode(){return nodes[0]},nextNode:()=>nodes[++cursor]||null}},get cookie(){throw Error('Cookies must not be read');}};
 const location=new URL(url);
 const perf={now:()=>elapsed?time+=26:0,timeOrigin:1712345678900,getEntriesByType:k=>k==='resource'?[{name:'https://assets.test/hero.jpg?secret=1',transferSize:500000,duration:1400,initiatorType:'img'},{name:'https://assets.test/app.js?secret=2',transferSize:0,duration:20,initiatorType:'script'},{name:'data:text/html,secret',transferSize:900000,duration:1500}]:[{startTime:0,responseStart:80,domContentLoadedEventEnd:190,loadEventEnd:0}]};
 return runInNewContext(LIVE_EXPRESSION,{document,location,performance:perf,URL});
}
test('Fixed collector finds passive DOM signals, never reads form values or unbounded JSON-LD, redacts URL queries',()=>{
 const raw=fakePage();const result=analyzeLive(raw);assert.ok(result);assert.equal(raw.partial,false);
 const ids=result.result.issues.map(x=>x.id);
 for(const id of ['html-lang','noindex','canonical-invalid','document-title','meta-description','heading-order','image-alt','image-size','broken-image','label','button-name','positive-tab','hidden-focus','link-opener','insecure-form','http-resource-reference','large-resource','slow-resource'])assert.ok(ids.includes(id),id);
 assert.equal(result.result.issues.find(i=>i.id==='label').count,1);
 assert.equal(result.result.issues.find(i=>i.id==='button-name').count,1);
 assert.equal(result.snapshot.stats.jsonld,1);assert.equal(result.snapshot.stats.h1,1);
 assert.equal(result.snapshot.queryFree,false);
 assert.equal(result.snapshot.nav.load,null);assert.equal(result.snapshot.resources[1].bytes,null);
 assert.doesNotMatch(JSON.stringify(raw),/secret=|private=|#frag|data:text/);
});
test('DOM node and elapsed-time limits produce partial scans; independent complete SEO traversal can establish missing metadata',()=>{
 for(const options of [{huge:true},{elapsed:true}]){
  const raw=fakePage(options),r=analyzeLive(raw);assert.equal(raw.partial,true);assert.ok(raw.stats.nodes<=2500);
  assert.equal(r.result.issues.some(x=>['meta-description','canonical-missing','h1-missing'].includes(x.id)),raw.seo?.partial===false);
 }
});
test('Malformed and hostile raw results are bounded and treated as data',()=>{
 assert.equal(analyzeLive(null),null);assert.equal(analyzeLive({version:1,supported:false}),null);
 const raw=fakePage();raw.resources=Array.from({length:350},()=>({url:'https://u:p@site.test/a?secret=1#x',kind:'<script>evil</script>',bytes:0,ms:1}));
 raw.counts['image-alt']=999999;if(raw.accessibility)raw.accessibility.counts['image-alt']=999999;raw.samples['label']=[{selector:'<script>evil()</script>',url:'javascript:evil()'}];
 raw.counts['__proto__']=99;
 const r=analyzeLive(raw);assert.equal(r.snapshot.resources.length,300);assert.equal(r.snapshot.resources[0].bytes,null);assert.equal(r.snapshot.resources[0].url,'https://site.test/a');
 assert.equal(r.result.issues.some(x=>x.id==='image-alt'),false);
 assert.doesNotMatch(JSON.stringify(r),/secret=|javascript:|u:p@/);
 const fix=buildFixes(null,r).find(f=>f.id==='label');
 assert.doesNotMatch(exampleFor(fix,STACKS[0]).code,/evil/);
});
test('HTTP page is flagged without claiming mixed-content or form submissions',()=>{
 const r=analyzeLive(fakePage({https:false}));const ids=r.result.issues.map(x=>x.id);
 assert.ok(ids.includes('http-page'));assert.ok(!ids.includes('http-resource-reference'));assert.ok(!ids.includes('insecure-form'));
});
test('Live fix recipes reuse static, stack-specific examples',()=>{
 const r=analyzeLive(fakePage()),fixes=buildFixes(null,r);
 assert.match(exampleFor(fixes.find(f=>f.id==='html-lang'),STACKS[1]).code,/language_attributes/);
 assert.match(exampleFor(fixes.find(f=>f.id==='image-alt'),STACKS[2]).code,/alt=/);
 assert.equal(exampleFor(fixes.find(f=>f.id==='large-resource'),STACKS[0]),null);
});
