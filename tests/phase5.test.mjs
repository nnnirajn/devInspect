import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {importReport,compareReports} from '../src/lighthouse.mjs';
import {buildFixes,exampleFor,reportVerification,implementationLocation,STACKS} from '../src/fix-intelligence.mjs';
const load=p=>importReport(JSON.parse(readFileSync(new URL('../examples/'+p,import.meta.url))));
const lcp=r=>buildFixes(r).find(f=>f.id==='lh:largest-contentful-paint');
test('LCP selects example from reported dominant available phase, not generic lazy-loading advice',()=>{
 const report=load('synthetic-before.json');
 assert.match(lcp(report).recipe.title,/transfer size/);
 report.deep.lcp.largest={id:'render',label:'Element render delay',value:2570};
 report.deep.lcp.phases=[{id:'render',value:2570},{id:'ttfb',value:107}];
 const fix=lcp(report);
 assert.match(fix.context,/Partial breakdown/);
 assert.match(fix.context,/2570 ms/);
 assert.match(fix.recipe.title,/render delay/);
 assert.doesNotMatch(exampleFor(fix,STACKS[0]).code,/fetchpriority|loading="eager"/);
 assert.match(implementationLocation(fix,STACKS[1]),/Gutenberg block/);
 assert.ok(fix.targets.includes('main > img'));
 report.deep.lcp.largest={id:'discovery',label:'Resource load delay',value:1000};
 assert.match(exampleFor(lcp(report),STACKS[1]).code,/wp_get_attachment_image/);
 assert.match(exampleFor(lcp(report),STACKS[2]).code,/fetchPriority="high"/);
 assert.match(exampleFor(lcp(report),STACKS[3]).code,/next\/image/);
});
test('Unknown, TTFB-only or zero LCP timing never produces a guessed code fix',()=>{
 const report=load('synthetic-before.json');
 for(const largest of [null,{id:'ttfb',value:100,label:'Time to first byte'},{id:'render',value:0,label:'Element render delay'}]){
   report.deep.lcp.largest=largest;
   assert.equal(exampleFor(lcp(report),STACKS[0]),null);
 }
 report.findings=[{id:'lh:__proto__',title:'Unknown',rows:[],fix:'Inspect'}];
 assert.equal(buildFixes(report)[0].recipe,null);
});
test('Untrusted target or audit title never enters the copied authored template',()=>{
 const report=load('synthetic-before.json');
 report.deep.lcp.largest={id:'render',label:'Element render delay',value:2570};
 const payload='</code><script>evil()</script>';
 report.deep.lcp.nodes=[{selector:payload}];
 report.findings[0].title=payload;
 const fix=lcp(report);
 assert.ok(fix.targets.includes(payload));
 for(const stack of STACKS)assert.doesNotMatch(exampleFor(fix,stack).code,/evil\(\)/);
});
test('Selected-element alt and focus templates are conditional; loading hints provide both valid paths',()=>{
 const analysis={snapshot:{element:{selector:'main img'}},result:{issues:['image-alt','image-lazy-priority','positive-tab','broken-image'].map(id=>({id,title:id}))}};
 const fixes=buildFixes(null,analysis);
 assert.equal(fixes.length,4);
 assert.match(exampleFor(fixes[0],STACKS[0]).code,/alt=""/);
 assert.match(fixes[0].recipe.avoid,/decorative|meaningful/);
 assert.match(exampleFor(fixes[1],STACKS[0]).code,/loading="lazy"/);
 assert.match(exampleFor(fixes[1],STACKS[0]).code,/loading="eager"/);
 assert.equal(fixes[3].recipe,null);
 assert.deepEqual(fixes[0].targets,['main img']);
});
test('Verification requires same configuration and explicitly assessed after-fix audit',()=>{
 const before=load('synthetic-before.json'),after=load('synthetic-after.json'),fix=lcp(before);
 assert.match(reportVerification(fix,before,null,null),/Awaiting/);
 assert.match(reportVerification(fix,before,after,compareReports(before,after)),/No longer flagged/);
 const changed={...after,urlKey:'https://example.com/different'};
 assert.match(reportVerification(fix,before,changed,compareReports(before,changed)),/Comparison limited/);
 const record=after.auditRecords['largest-contentful-paint'];record.state='Finding';
 assert.match(reportVerification(fix,before,after,compareReports(before,after)),/Still flagged/);
 delete after.auditRecords['largest-contentful-paint'];
 assert.match(reportVerification(fix,before,after,compareReports(before,after)),/Not assessed/);
});
