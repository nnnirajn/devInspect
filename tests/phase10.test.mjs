import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {scanSEO} from '../src/seo-scan.mjs';
import {SEO_RULES,normalizeSEO,matchesModule} from '../src/seo-rules.mjs';
import {analyzeLive} from '../src/live-engine.mjs';
import {LIVE_EXPRESSION} from '../src/live-snapshot.mjs';
import {cleanSnapshot,analyze} from '../src/engine.mjs';
import {buildAdvanced} from '../src/advanced-intelligence.mjs';
import {exportModel} from '../src/audit-export.mjs';
function fixture({bad=true,large=0,elapsed=false,blocks=0}={}){
 const nodes=[],ids=new Map();let clock=0;
 const url='https://site.test/demo';
 const document={title:'Useful unique page title',baseURI:url,createTreeWalker:()=>{let i=0;return {get currentNode(){return nodes[i]},nextNode:()=>nodes[++i]||null};},getElementById:id=>ids.get(id)||null,getElementsByName:()=>[],get cookie(){throw Error('cookie read');}};
 function node(localName,attrs={},parent=null,content=''){
  const n={localName,ownerDocument:document,nodeType:1,parentElement:parent,previousElementSibling:parent?.lastElementChild||null,firstChild:content?{nodeType:3,nodeValue:content}:null,textContent:content,tabIndex:-1,labels:[],getAttribute:k=>{if(k==='value')throw Error('form value read');return Object.hasOwn(attrs,k)?attrs[k]:null;},hasAttribute:k=>Object.hasOwn(attrs,k),getAttributeNames:()=>Object.keys(attrs),get value(){throw Error('form read');}};
  if(parent)parent.lastElementChild=n;if(attrs.id)ids.set(attrs.id,n);nodes.push(n);return n;
 }
 const html=node('html',{lang:'en'}),head=node('head',{},html),body=node('body',{},html);document.documentElement=html;document.head=head;document.body=body;
 node('title',{},head,'Useful and descriptive page title');node('meta',{name:'description',content:'A descriptive page summary that explains the relevant content to visitors.'},head);node('meta',{name:'viewport',content:'width=device-width,initial-scale=1'},head);
 node('link',{rel:'canonical',href:bad?'/demo':url},head);
 node('meta',{property:'og:title',content:'Page title'},head);node('meta',{property:'og:description',content:'Description'},head);node('meta',{property:'og:type',content:'website'},head);node('meta',{property:'og:url',content:url},head);node('meta',{property:'og:image',content:'https://site.test/preview.jpg'},head);node('meta',{property:'og:image:alt',content:'Image description'},head);
 node('h1',{},body,'Useful page heading');node('a',{href:'/path'},body,'Contact our support team');
 node('div',{id:'target'},body);node('a',{href:'#target'},body,'Jump to target');
 const schema= node('script',{type:'application/ld+json'},head,JSON.stringify({'@context':'https://schema.org','@graph':[{'@type':'Product',name:'Private product name',...(bad?{}:{offers:{'@type':'Offer',price:10,priceCurrency:'USD'}})}]}));
 let invalid;
 if(bad){
  node('title',{},head,'Too short');node('meta',{name:'description',content:''},head);
  node('link',{rel:'canonical',href:'https://other.test/url?private=secret#fragment'},head);
  node('meta',{name:'robots',content:'index,noindex,nofollow'},head);
  node('link',{rel:'alternate',hreflang:'invalid!',href:'/page'},head);
  node('meta',{property:'og:url',content:'https://other.test/'},head);
  node('meta',{name:'twitter:card',content:'bad-type'},head);
  node('a',{href:'/contact?utm_source=private-query'},body,'Click here');
  node('a',{href:'#not-there'},body,'Jump to missing target');
  node('a',{href:'#'},body,'Placeholder');
  node('a',{href:'http://site.test/path',rel:'nofollow'},body,'Insecure navigation');
  node('div',{role:'link'},body,'Custom link');
  node('img',{alt:'photo.jpg'},body);
  node('img',{},body);
  invalid=node('script',{type:'application/ld+json'},head,'{"private":"do-not-return",');
  node('div',{itemtype:'not-a-url',itemref:'not-there'},body);
 }
 for(let i=0;i<blocks;i++)node('script',{type:'application/ld+json'},head,'{"@context":"https://schema.org","@type":"Thing"}');
 for(let i=0;i<large;i++)node('div',{},body);
 return {context:{document,location:new URL(url),URL,performance:{now:()=>elapsed?clock+=30:0,timeOrigin:1,getEntriesByType:()=>[]},fetch(){throw Error('network');}},schema,invalid};
}
const scan=(f,selected=null)=>runInNewContext('('+scanSEO.toString()+')(selected)',{...f.context,selected});
test('Strict SEO detects metadata, canonical, robots, alternates, links, sharing and structured data; no duplicate types',()=>{
 const f=fixture(),raw=scan(f),n=normalizeSEO(raw);
 const ids=new Set(n.issues.map(f=>f.id));
 for(const id of ['title-multiple','title-length-review','meta-description','description-multiple','canonical-relative','canonical-conflicting','canonical-cross-origin','canonical-fragment','noindex','robots-nofollow','robots-conflicting','hreflang-format','hreflang-url','hreflang-self-review','social-conflict','twitter-card-review','link-generic-text','link-internal-tracking','link-fragment-missing','link-crawlability','link-internal-http','link-role-crawlability','image-alt-quality-review','jsonld-invalid','jsonld-properties-review','microdata-itemtype','microdata-itemref'])assert.ok(ids.has(id),id);
 for(const id of Object.keys(raw.counts))assert.ok(Object.hasOwn(SEO_RULES,id),id);
 assert.equal(n.coverage.partial,false);assert.equal(n.coverage.jsonParsed,1);assert.equal(n.issues.length,ids.size);
 assert.doesNotMatch(JSON.stringify(raw),/Private product name|private-query|private=secret|#fragment|do-not-return/);
 const result=analyzeLive(runInNewContext(LIVE_EXPRESSION,f.context));assert.equal(new Set(result.result.issues.map(x=>x.id)).size,result.result.issues.length);
 assert.ok(result.result.issues.some(x=>x.id==='image-alt'&&matchesModule(x,'SEO')&&matchesModule(x,'Accessibility')));
 assert.ok(result.result.issues.some(x=>x.id==='canonical-conflicting'));assert.ok(!result.result.issues.some(x=>x.id==='canonical-multiple'));
 const exp=exportModel(buildAdvanced('live',result),true);assert.equal(exp.seoCoverage.jsonParsed,1);assert.doesNotMatch(JSON.stringify(exp),/private-query|do-not-return|Private product name/);
});
test('Healthy fixture has no strict SEO findings',()=>{const raw=scan(fixture({bad:false}));assert.deepEqual(normalizeSEO(raw).issues,[]);});
test('Partial traversal suppresses global missing checks and caps schema blocks',()=>{
 const f=fixture({bad:false,large:4100,blocks:25}),raw=scan(f);
 assert.equal(raw.partial,true);assert.equal(raw.nodeCount,4000);assert.equal(raw.schemaLimited,true);assert.equal(raw.jsonParsed,16);
 for(const id of ['h1-missing','meta-description','canonical-missing','viewport-missing','social-preview-review'])assert.ok(!raw.counts[id]);
 const timed=scan(fixture({elapsed:true}));assert.equal(timed.partial,true);assert.ok(!timed.counts['meta-description']);
});
test('Selected element only checks relevant rules; no global page findings',()=>{
 const f=fixture(),raw=scan(f,f.invalid);assert.equal(raw.nodeCount,1);
 assert.deepEqual(Object.keys(raw.counts),['jsonld-invalid']);
 const s=cleanSnapshot({page:{url:'https://site.test/demo'},element:{tag:'script'},seo:raw});
 assert.ok(analyze(s).issues.some(x=>x.id==='jsonld-invalid'));
 assert.ok(!analyze(s).issues.some(x=>x.id==='h1-missing'));
});
test('SEO normalizer bounds counts, samples and unknown rules',()=>{
 const r=normalizeSEO({version:1,supported:true,nodeCount:3,partial:false,counts:{'noindex':9999,'canonical-relative':1,'fake':1},samples:{'canonical-relative':[{selector:'head > link',tag:'link',url:'https://site.test/?secret=1',fields:[['Raw','private'],['Characters','42']]}]}});
 assert.deepEqual(r.issues.map(i=>i.id),['canonical-relative']);assert.doesNotMatch(JSON.stringify(r),/secret=|private|fake/);
 assert.equal(normalizeSEO({version:1,supported:true,nodeCount:4001,counts:{},samples:{}}),null);
});
