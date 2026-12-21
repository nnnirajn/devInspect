import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildAdvanced} from '../src/advanced-intelligence.mjs';
import {exportModel,exportPayload,reportHTML} from '../src/audit-export.mjs';
import {createExportUI,downloadPayload} from '../panel/export-ui.mjs';
import {importReport} from '../src/lighthouse.mjs';
const issue=(id,module,severity,rows=[],title=id)=>({id,module,severity,rows,title,fix:'Inspect evidence',verify:'Retest',evidence:'Sample observation'});
const live=(issues=[],resources=[])=>({snapshot:{page:{url:'https://example.test/private-page?token=private#frag'},resources,resourceCount:resources.length,partial:false,nav:{ttfb:100,dcl:200,load:300}},result:{issues}});
const wp='https://example.test/wp-content/plugins/forms-pro/main.js';
test('Live correlation groups exact selectors, flags redacted paths as weaker, and deduplicates roadmap membership',()=>{
 const rowsA=[{selector:'main > img',url:'https://example.test/img.webp'}],rowsB=[{selector:'main > img'}],rowsC=[{url:'https://example.test/img.webp'}];
 const a=buildAdvanced('live',live([issue('image-size','Performance','Review',rowsB),issue('image-alt','Accessibility','Medium',rowsA),issue('large','Performance','High',rowsC),issue('security','Security','High')]));
 assert.equal(a.plan[0].ids[0],'security');
 assert.ok(a.groups.some(g=>g.type==='selector'&&g.ids.length===2));
 assert.ok(a.groups.some(g=>g.type==='redacted path'));
 assert.equal(a.plan.flatMap(p=>p.ids).length,4);
 assert.equal(new Set(a.plan.flatMap(p=>p.ids)).size,4);
 assert.ok(a.plan.some(p=>p.ids.includes('image-alt')&&p.ids.includes('image-size')));
 assert.ok(a.plan.some(p=>p.ids.length===1&&p.ids.includes('large')));
});
test('Resource grouping preserves known vs hidden bytes and distinguishes origin from WordPress path clues',()=>{
 const resources=[
  {url:wp,kind:'script',bytes:300000,ms:1500},
  {url:wp,kind:'script',bytes:null,ms:100},
  {url:'https://cdn.test/wp-content/themes/example/style.css?secret=abc',kind:'css',bytes:0,ms:280},
  {url:'https://cdn.test/other.js',kind:'script',bytes:800,ms:200},
  {url:'https://example.test/wp-includes/core.js',kind:'script',bytes:1000,ms:80},
  {url:'https://example.test/wp-content/uploads/photo.webp',kind:'img',bytes:600,ms:70},
  {url:'javascript:evil()',bytes:9999,ms:9999}
 ];
 const a=buildAdvanced('live',live([],resources)),r=a.resources;
 assert.equal(r.count,6);assert.equal(r.externalCount,2);assert.equal(r.origins.length,2);
 const local=r.origins.find(o=>o.relation==='Same origin');assert.equal(local.count,4);assert.equal(local.known,3);assert.equal(local.bytes,301600);assert.equal(local.longest,1500);
 const cdn=r.origins.find(o=>o.relation==='External origin');assert.equal(cdn.bytes,800);assert.equal(cdn.known,1);
 assert.deepEqual(r.wp.map(g=>g.key).sort(),['Core-style path: wp-includes','Media-style path: uploads','Plugin path: forms-pro','Theme path: example'].sort());
 assert.doesNotMatch(JSON.stringify(a.resources),/secret=abc|javascript:/);
});
test('Lighthouse correlation uses private exact URL identity, never combines differently parameterized resources',()=>{
 const display='https://example.test/app.js';
 const report={url:'https://example.test/demo',findings:[issue('a','Performance','High',[{url:display,urlKey:display+'?v=1',bytes:500000}]),issue('b','Performance','Review',[{url:display,urlKey:display+'?v=2',bytes:500000}]),issue('c','Performance','Review',[{url:display,urlKey:display+'?v=1',bytes:800000}])],metrics:[],deep:{}};
 const a=buildAdvanced('baseline',report);
 assert.equal(a.groups.length,1);assert.equal(a.groups[0].type,'exact resource');assert.deepEqual(a.groups[0].ids,['a','c']);
 assert.equal(a.resources.count,2);assert.equal(a.resources.origins[0].bytes,null);
 assert.equal(a.resources.origins[0].known,0);
 assert.doesNotMatch(JSON.stringify(exportModel(a,true)),/\?v=/);
});
test('LCP informational nodes can connect metric and related resource findings without adding good metrics',()=>{
 const report=importReport(JSON.parse(readFileSync(new URL('../examples/synthetic-before.json',import.meta.url))));
 const a=buildAdvanced('baseline',report);
 assert.ok(a.groups.some(g=>g.ids.includes('lh:largest-contentful-paint')));
 assert.equal(a.findings.some(f=>f.id==='lh:cumulative-layout-shift'),false);
 assert.ok(a.plan.some(p=>p.reason.includes('Largest available reported LCP subpart')));
});
test('Export summary omits detailed targets, while optional evidence uses redacted paths; HTML is escaped and inert',()=>{
 const evil='</article><script>alert("x")</script><img onerror=evil()>';
 const a=buildAdvanced('live',live([issue('image-alt','Accessibility','Medium',[{selector:evil,url:'https://u:p@example.test/private-asset?token=hide#frag',fields:[['test',evil]]}],evil)],[{url:wp,bytes:null,ms:null}]));
 const summary=exportModel(a,false,new Date('2026-12-21T01:00:00Z'));
 assert.equal(summary.page,'https://example.test');assert.equal(summary.findings[0].samples,undefined);
 assert.doesNotMatch(JSON.stringify(summary),/private-page|private-asset|token=hide|urlKey/);
 const detailed=exportModel(a,true);assert.equal(detailed.findings[0].samples[0].url,'https://example.test/private-asset');assert.doesNotMatch(JSON.stringify(detailed),/token=hide|u:p@|#frag/);
 const html=reportHTML(detailed);assert.doesNotMatch(html,/<script>|<img onerror|<a href=/);assert.match(html,/&lt;script&gt;/);assert.match(html,/Content-Security-Policy/);assert.match(html,/default-src 'none'/);
 const payload=exportPayload(a,'json',false,new Date('2026-12-21T01:00:00Z'));assert.equal(payload.name,'devinspect-live-2026-12-21.json');assert.equal(JSON.parse(payload.text).schemaVersion,1);
});
test('Empty sources, caps, and selected-element isolation',()=>{
 assert.equal(buildAdvanced('live',null),null);
 const a=buildAdvanced('live',live([],Array.from({length:500},(_,i)=>({url:'https://'+i+'.test/file.js',kind:'script',bytes:0,ms:0}))));
 assert.equal(a.resources.count,300);assert.equal(a.resources.origins.length,24);assert.equal(a.resources.originCount,300);assert.equal(a.resources.entriesLimited,true);
 const e=buildAdvanced('element',{snapshot:{page:{url:'https://example.test/'},element:{selector:'main > img'}},result:{issues:[issue('a','Accessibility','High'),issue('b','Performance','Review')]}});
 assert.equal(e.resources.count,0);assert.equal(e.groups.length,1);assert.match(e.coverage,/Selected element only/);
});
test('Local Blob download requests a fixed filename and revokes URL even when click fails',async()=>{
 let blob,url,clicked=false,removed=false,revoked,scheduleFn;
 const doc={createElement:()=>({click(){clicked=true;},remove(){removed=true;}}),body:{append(a){assert.equal(a.download,'devinspect-test.html');url=a.href;}}};
 const urls={createObjectURL:b=>{blob=b;return 'blob:test';},revokeObjectURL:u=>{revoked=u;}};
 downloadPayload({name:'devinspect-test.html',text:'sample',type:'text/html'},doc,urls,fn=>{scheduleFn=fn;});
 assert.ok(clicked&&removed);assert.equal(url,'blob:test');assert.equal(await blob.text(),'sample');scheduleFn();assert.equal(revoked,'blob:test');
 doc.createElement=()=>({click(){throw Error('blocked');},remove(){removed=true;}});
 assert.throws(()=>downloadPayload({name:'devinspect-test.html',text:'sample',type:'text/html'},doc,urls,fn=>{scheduleFn=fn;}));scheduleFn();assert.equal(revoked,'blob:test');
});

test('Contextual export follows selected workspace, clears evidence opt-in on source changes and blocks stale data',()=>{
 const nodes=Object.fromEntries(['export-panel','export-status','export-evidence','export-html','export-json'].map(id=>[id,{events:{},addEventListener(k,fn){this.events[k]=fn;}}]));
 const payloads=[];
 const render=createExportUI({$:id=>nodes[id],getIntelligence:buildAdvanced,download:p=>payloads.push(p)});
 const snapshot=live([issue('image-alt','Accessibility','Medium')],[{url:wp,bytes:300,ms:100}]);
 render('live',snapshot);assert.equal(nodes['export-panel'].hidden,false);nodes['export-evidence'].checked=true;
 nodes['export-json'].events.click();assert.equal(JSON.parse(payloads[0].text).includeEvidence,true);assert.equal(JSON.parse(payloads[0].text).source,'Live page snapshot');
 const report=importReport(JSON.parse(readFileSync(new URL('../examples/synthetic-before.json',import.meta.url))));
 render('baseline',report);assert.equal(nodes['export-evidence'].checked,false);
 nodes['export-json'].events.click();assert.equal(JSON.parse(payloads[1].text).source,'Lighthouse baseline');assert.equal(JSON.parse(payloads[1].text).includeEvidence,false);
 render('live',null);assert.equal(nodes['export-panel'].hidden,true);nodes['export-json'].events.click();assert.equal(payloads.length,2);
});
