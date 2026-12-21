import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';
import {importReport} from '../src/lighthouse.mjs';
import {validSelector,makeLocateExpression,locatorMessage} from '../src/locator.mjs';
const target='https://example.com/page',hero='https://example.com/hero.webp';
const metric=(title,numericValue,numericUnit,score)=>({title,numericValue,numericUnit,score,scoreDisplayMode:'numeric'});
const phaseTable={type:'table',headings:[{key:'phase',valueType:'text'},{key:'timing',valueType:'ms'}],items:[
 {phase:'Time to first byte',timing:400},{phase:'Resource load delay',timing:1100},{phase:'Resource load duration',timing:2300},{phase:'Element render delay',timing:500}]};
function report(){
 return {lighthouseVersion:'13.0.1',requestedUrl:target,finalDisplayedUrl:target,categories:{performance:{auditRefs:['largest-contentful-paint','cumulative-layout-shift','lcp-breakdown-insight','lcp-discovery-insight','cls-culprits-insight','image-delivery-insight','cache-insight','network-dependency-tree-insight'].map(id=>({id}))}},audits:{
 'largest-contentful-paint':metric('Largest Contentful Paint',4550,'millisecond',.2),
 'cumulative-layout-shift':metric('Cumulative Layout Shift',.0809,'unitless',.8),
 'lcp-breakdown-insight':{title:'LCP breakdown',score:null,scoreDisplayMode:'informative',details:{type:'list',items:[phaseTable,{type:'node',selector:'main > img.hero',nodeLabel:'hero image'}]}},
 'lcp-discovery-insight':{title:'LCP request discovery',score:null,scoreDisplayMode:'informative',details:{type:'list',items:[{type:'checklist',items:{priority:{label:'Priority hint applied',value:false},lazy:{label:'Not lazy loaded',value:true}}},{type:'table',items:[{url:hero,node:{selector:'main > img.hero'}}]}]}},
 'cls-culprits-insight':{title:'Layout shift culprits',score:null,scoreDisplayMode:'informative',details:{type:'table',items:[{node:{selector:'div.shifted'},score:.05,subItems:{items:[{node:{selector:'img.banner'},reason:'Media without reserved space'}]}}]}},
 'image-delivery-insight':{title:'Improve image delivery',score:.2,details:{type:'table',items:[{url:hero,node:{selector:'main > img.hero'},wastedBytes:2400000},{url:'https://example.com/unrelated.webp',wastedBytes:999999}]}},
 'cache-insight':{title:'Use efficient cache lifetimes',score:.2,details:{type:'table',items:[{url:hero,cacheLifetimeMs:0,wastedBytes:3000000}]}},
 'network-dependency-tree-insight':{title:'Network dependency tree',score:null,scoreDisplayMode:'informative',details:{type:'network-tree',chains:{root:{request:{url:target},children:{asset:{request:{url:hero},children:{}}}}}}}
 }};
}
test('informational LCP evidence recovered without inventing extra findings',()=>{
 const a=importReport(report());assert.equal(a.findings.length,3);
 assert.equal(a.deep.lcp.metric.value,4550);assert.equal(a.deep.lcp.phases.length,4);
 assert.equal(a.deep.lcp.phaseSum,4300);assert.equal(a.deep.lcp.largest.id,'download');
 assert.equal(a.deep.lcp.nodes[0].selector,'main > img.hero');
 assert.equal(a.deep.lcp.resources[0].display,hero);
 assert.equal(a.deep.lcp.checks.length,2);assert.equal(a.deep.lcp.checks[0].passed,false);
 assert.ok(a.deep.lcp.matches.some(m=>m.auditId==='image-delivery-insight'));
 assert.ok(a.deep.lcp.matches.some(m=>m.auditId==='cache-insight'));
 assert.ok(a.deep.lcp.matches.some(m=>m.auditId==='network-dependency-tree-insight'));
 assert.ok(!a.deep.lcp.matches.some(m=>m.url.includes('unrelated')));
 assert.equal(a.deep.actions[0].title,'Investigate LCP first');
 assert.match(a.deep.actions[0].next,/compression/);
});
test('good CLS stays good; nested reported contributors are not promoted to high priority',()=>{
 const a=importReport(report());assert.equal(a.deep.cls.metric.rating,'Good');
 assert.ok(a.deep.cls.nodes.some(n=>n.selector==='img.banner'));
 assert.ok(!a.deep.actions.some(x=>x.title==='Investigate unexpected layout movement'));
});
test('conflicting phase reports omitted; incomplete breakdown remains partial',()=>{
 const r=report();r.audits['largest-contentful-paint-element']={title:'Legacy LCP',score:null,scoreDisplayMode:'informative',details:{type:'table',items:[{phase:'Resource load duration',timing:1000}]}};
 const a=importReport(r);assert.equal(a.deep.lcp.phases.length,3);assert.ok(a.deep.lcp.conflicts.includes('download'));
});
test('missing and error evidence never invents LCP timing or nodes',()=>{
 const r=report();delete r.audits['lcp-breakdown-insight'];r.audits['lcp-discovery-insight'].scoreDisplayMode='error';
 const a=importReport(r);assert.equal(a.deep.lcp.phases.length,0);assert.equal(a.deep.lcp.nodes.length,0);assert.equal(a.deep.lcp.matches.length,0);assert.match(a.deep.actions[0].evidence,/No supported timing subparts/);
});
test('cross-audit groups same actual URL not query-redacted lookalike',()=>{
 const r=report();r.audits['cache-insight'].details.items[0].url=hero+'?different=1';const a=importReport(r);
 assert.ok(!a.deep.lcp.matches.some(m=>m.auditId==='cache-insight'));
});
test('bounds and disallowed selector syntax',()=>{
 assert.ok(validSelector('main > img.hero:nth-child(2)'));
 for(const s of ['*','div:has(img)','img,script','img;alert(1)','[src="secret"]','img\\.foo','div > ','img'.repeat(101)])assert.equal(validSelector(s),false);
 assert.equal(makeLocateExpression('main > img.hero',target+'?private=1'),null);
 assert.equal(makeLocateExpression('main > img.hero','javascript:alert(1)'),null);
});
test('safe locator verifies exact page and unique node, rejects large document',()=>{
 const expr=makeLocateExpression('main > img.hero',target);assert.ok(expr);
 let count=0;
 const ctx={location:{href:target},document:{getElementsByTagName:()=>({length:10}),querySelectorAll:s=>{assert.equal(s,'main > img.hero');return [{tagName:'IMG'}];}},inspect:()=>count++};
 const run=()=>vm.runInNewContext(expr,ctx).status;
 assert.equal(run(),'located');assert.equal(count,1);
 ctx.location.href=target+'?other=1';assert.equal(run(),'page-mismatch');assert.equal(count,1);
 ctx.location.href=target;ctx.document.querySelectorAll=()=>[{},{}];assert.equal(run(),'ambiguous');
 ctx.document.querySelectorAll=()=>[];assert.equal(run(),'not-found');
 ctx.document.getElementsByTagName=()=>({length:20001});assert.equal(run(),'large-document');assert.equal(count,1);
 assert.match(locatorMessage('unexpected'),/unavailable/);
});
