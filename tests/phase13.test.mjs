import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {qaFixture} from './helpers/qa-fixture.mjs';
import {LIVE_EXPRESSION,collectLivePage} from '../src/live-snapshot.mjs';
import {analyzeLive} from '../src/live-engine.mjs';
import {buildAdvanced} from '../src/advanced-intelligence.mjs';
import {exportModel,reportHTML} from '../src/audit-export.mjs';
import {issueGuide} from '../src/issue-guide.mjs';
const analyze=f=>analyzeLive(runInNewContext(LIVE_EXPRESSION,f.context));
test('Representative 351-node snapshot: all passes, no sensitive reads, writes or network; deterministic finding IDs',()=>{
 const f=qaFixture(),a=analyze(f),b=analyze(f);
 assert.equal(a.snapshot.stats.nodes,351);
 for(const key of ['accessibility','seo','performanceAudit','integrityAudit']){assert.equal(a.snapshot[key].nodeCount,351);assert.equal(a.snapshot[key].partial,false);}
 assert.deepEqual(a.result.issues.map(i=>i.id),b.result.issues.map(i=>i.id));
 assert.equal(f.calls.sensitive,0);assert.equal(f.calls.network,0);assert.equal(f.calls.mutations,0);
 assert.equal(a.result.issues.length,new Set(a.result.issues.map(i=>i.id)).size);
});
test('Missing description does not correlate with a wide head or expose a false Locate target; empty actual meta remains locatable',()=>{
 const a=buildAdvanced('live',analyze(qaFixture()));
 const f=a.findings.find(i=>i.id==='meta-description');assert.ok(f);assert.equal(f.rows[0].contextOnly,true);
 assert.equal(issueGuide(f).targets.length,0);
 assert.ok(a.findings.some(i=>i.id==='perf-dom-children'));
 assert.ok(!a.groups.some(g=>g.ids.includes('meta-description')));
 const b=buildAdvanced('live',analyze(qaFixture({missingMeta:false})));
 const actual=b.findings.find(i=>i.id==='meta-description');assert.ok(actual.rows[0].selector.includes('meta'));
 assert.ok(issueGuide(actual).targets.length>0);
});
test('HTTP/1.1 heuristic ignores cached/unknown entries and requires more than ten exposed transfers',()=>{
 for(const [transfer,count,expected] of [[0,47,false],[300,47,false],[10000,10,false],[10000,11,true]]){
  const r=analyze(qaFixture({transfer,entriesCount:count}));
  assert.equal(r.result.issues.some(i=>i.id==='perf-http1-review'),expected);
 }
});
test('Summary export preserves useful counts and collapses identical group signatures without paths or selectors',()=>{
 const s=analyze(qaFixture());const a=buildAdvanced('live',s);
 // Model distinct affected selectors of the same two rules.
 a.groups=[{type:'selector',ids:['image-alt','image-size'],label:'private-target-a'},{type:'selector',ids:['image-size','image-alt'],label:'private-target-b'}];
 const summary=exportModel(a,false),detailed=exportModel(a,true);
 assert.deepEqual(summary.correlations,[{kind:'selector',findings:['image-alt','image-size'],occurrences:2}]);
 assert.equal(detailed.correlations.length,2);
 assert.equal(summary.findings.find(i=>i.id==='image-alt').observedCount,s.result.issues.find(i=>i.id==='image-alt').count);
 assert.ok(summary.findings.find(i=>i.id==='image-alt').modules.includes('SEO'));
 assert.ok(summary.findings.every(i=>i.samples===undefined));
 assert.doesNotMatch(JSON.stringify(summary),/private-target|token=|nth-child|\/project/);
 assert.match(reportHTML(summary),/2 groups/);
});
test('Independent bounded passes, unavailable passes and resource cap propagate to top-level limited flag',()=>{
 const f=qaFixture({size:4200,entriesCount:330}),a=buildAdvanced('live',analyze(f));
 assert.equal(a.partial,true);assert.ok(a.coverageLimits.includes('Base DOM traversal incomplete'));
 assert.ok(a.coverageLimits.includes('SEO DOM traversal incomplete'));
 assert.ok(a.coverageLimits.includes('Resource inventory sample limited'));
 const s=analyze(qaFixture({bad:false,size:30,entriesCount:5,missingMeta:false}));s.snapshot.integrityAudit=null;
 const b=buildAdvanced('live',s);assert.ok(b.coverageLimits.includes('Security/Technical pass unavailable'));assert.equal(exportModel(b).limited,true);
});
test('Manual scan duration is distinct from navigation, rejects invalid measurements, and survives a failed pass',()=>{
 const a=analyze(qaFixture({realClock:true}));
 const t=a.snapshot.scanTiming;assert.ok(t.totalMs>=0);assert.ok(t.totalMs>=t.baseMs);
 for(const key of ['performanceMs','accessibilityMs','seoMs','integrityMs'])assert.ok(t[key]>=0&&t[key]<=t.totalMs);
 assert.equal(a.snapshot.nav.load,645);
 const html=reportHTML(exportModel(buildAdvanced('live',a)));
 assert.match(html,/Manual scan duration/);assert.match(html,/not a Core Web Vital/);
 const f=qaFixture(),raw=runInNewContext('('+collectLivePage.toString()+')(()=>{throw Error("test failure")},null,null,null)',f.context);
 assert.equal(raw.accessibility,null);assert.equal(raw.scanTiming.accessibilityMs,0);assert.equal(raw.scanTiming.seoMs,null);
 raw.scanTiming.totalMs=-1;raw.scanTiming.baseMs=Infinity;raw.scanTiming.performanceMs='100';
 const result=analyzeLive(raw);assert.equal(result.snapshot.scanTiming.totalMs,null);assert.equal(result.snapshot.scanTiming.baseMs,null);assert.equal(result.snapshot.scanTiming.performanceMs,null);
});
