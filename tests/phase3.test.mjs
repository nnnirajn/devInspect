import test from 'node:test';
import assert from 'node:assert/strict';
import {importReport,compareReports,metricValue} from '../src/lighthouse.mjs';
import {extractEvidence,urlInfo} from '../src/report-evidence.mjs';
const metric=(title,numericValue,numericUnit,score=.8)=>({title,numericValue,numericUnit,score,scoreDisplayMode:'numeric'});
const base=()=>({
 lighthouseVersion:'13.0.1',requestedUrl:'https://example.com/page?mode=public',finalDisplayedUrl:'https://example.com/page?mode=public',gatherMode:'navigation',
 configSettings:{formFactor:'mobile',throttlingMethod:'simulate',throttling:{cpuSlowdownMultiplier:4,rttMs:150},screenEmulation:{mobile:true,width:412,height:823,deviceScaleFactor:1.75},disableStorageReset:false},
 categories:{performance:{auditRefs:['largest-contentful-paint','cumulative-layout-shift','total-blocking-time','cache-insight','image-delivery-insight'].map(id=>({id}))},accessibility:{auditRefs:[{id:'image-alt'}]}},
 audits:{
  'largest-contentful-paint':metric('Largest Contentful Paint',4200,'millisecond',.3),
  'cumulative-layout-shift':metric('Cumulative Layout Shift',.081,'unitless',.84),
  'total-blocking-time':metric('Total Blocking Time',450,'millisecond',.5),
  'cache-insight':{title:'Use efficient cache lifetimes',score:.1,scoreDisplayMode:'metricSavings',details:{type:'table',items:[{url:'https://example.com/hero.jpg?token=private#fragment',cacheLifetimeMs:3600000,totalBytes:3200000,wastedBytes:3000000},{url:'https://cdn.example.org/a.js',cacheLifetimeMs:0,totalBytes:20000}],overallSavingsBytes:3000000}},
  'image-delivery-insight':{title:'Improve image delivery',score:.2,details:{type:'table',items:[{url:'https://example.com/hero.jpg?token=private#fragment',node:{selector:'main > img'},totalBytes:3200000,wastedBytes:2500000,subItems:{items:[{reason:'Compression could reduce image bytes.'}]}}]}},
  'image-alt':{title:'Missing alternate text',score:0,details:{type:'table',items:[{node:{selector:'main > img',nodeLabel:'hero image'}}]}}
 }
});
test('good CLS 0.081 stays in metrics, not failing findings',()=>{
 const r=importReport(base());
 assert.equal(r.metrics.find(m=>m.name==='CLS').rating,'Good');
 assert.equal(r.auditRecords['cumulative-layout-shift'].state,'Within target');
 assert.ok(!r.findings.some(f=>f.id==='lh:cumulative-layout-shift'));
 assert.equal(r.metrics.find(m=>m.name==='LCP').rating,'Poor');
 assert.equal(r.metrics.find(m=>m.name==='TBT').rating,'Needs improvement');
});
test('threshold boundaries, missing unit and no false field claims',()=>{
 assert.equal(metricValue('largest-contentful-paint',metric('LCP',2500,'millisecond')).rating,'Good');
 assert.equal(metricValue('largest-contentful-paint',metric('LCP',4000,'millisecond')).rating,'Needs improvement');
 assert.equal(metricValue('cumulative-layout-shift',metric('CLS',.25,'unitless')).rating,'Needs improvement');
 assert.equal(metricValue('interaction-to-next-paint',metric('INP',201,'millisecond')).rating,'Needs improvement');
 assert.equal(metricValue('largest-contentful-paint',{numericValue:2.5,numericUnit:'second'}),null);
});
test('Lighthouse 13 evidence, origin, cache TTL, savings, cross-finding correlation',()=>{
 const r=importReport(base());
 const c=r.findings.find(f=>f.id==='lh:cache-insight'),i=r.findings.find(f=>f.id==='lh:image-delivery-insight');
 assert.equal(c.severity,'High');assert.equal(c.rows[0].url,'https://example.com/hero.jpg');
 assert.deepEqual(c.rows[0].fields.find(f=>f[0]==='Cache TTL'),['Cache TTL','1.0 h']);
 assert.equal(c.rows[1].fields.find(f=>f[0]==='Origin')[1],'External origin');
 assert.ok(c.related.includes('Improve image delivery'));assert.ok(i.related.includes('Missing alternate text'));
 assert.equal(i.rows[0].selector,'main > img');assert.match(i.stack,/WordPress/);
 assert.match(c.fix,/Cache-Control/);assert.match(i.fix,/responsive variants/);
});
test('reject dangerous resource schemes and bound evidence rows',()=>{
 assert.equal(urlInfo('javascript:alert(1)'),null);assert.equal(urlInfo('data:text/html,x'),null);
 const r=extractEvidence({items:Array.from({length:1000},(_,i)=>({url:'https://e.test/'+i,wastedBytes:i}))},'https://e.test');
 assert.equal(r.rows.length,50);assert.equal(r.limited,true);
});
test('compare same configuration, metric changes and explicit passing audits',()=>{
 const a=base(),b=base();
 b.audits['largest-contentful-paint']=metric('LCP',2300,'millisecond',1);
 b.audits['image-alt'].score=1;
 const c=compareReports(importReport(a),importReport(b));
 assert.equal(c.comparable,true);assert.equal(c.metrics.find(m=>m.name==='LCP').direction,'Lower');
 assert.equal(c.changes.find(i=>i.title==='Missing alternate text').change,'No longer flagged');
});
test('comparison warns for changed parameters and no claim of resolved missing audit',()=>{
 const a=base(),b=base();b.configSettings.formFactor='desktop';b.finalDisplayedUrl='https://example.com/page?mode=private';delete b.audits['image-alt'];
 b.audits['largest-contentful-paint']=metric('LCP',2300,'millisecond',1);
 const c=compareReports(importReport(a),importReport(b));
 assert.equal(c.comparable,false);assert.ok(c.warnings.length>=2);assert.equal(c.metrics.find(m=>m.name==='LCP').direction,'Not comparable');
 assert.match(c.changes.find(i=>i.title==='Missing alternate text').change,/Coverage changed/);
});
test('record exact comparison query privately but never display it',()=>{
 const r=importReport(base());assert.ok(!r.url.includes('?'));assert.ok(r.urlKey.includes('?mode=public'));
 const rows=r.findings.flatMap(f=>f.rows);assert.ok(rows.every(row=>!row.url.includes('token=')));
});
test('audit comparison does not treat manual passes as resolution',()=>{
 const b=base();b.audits['image-alt']={score:1,scoreDisplayMode:'manual'};
 const c=compareReports(importReport(base()),importReport(b));assert.match(c.changes.find(i=>i.title==='Missing alternate text').change,/Coverage changed/);
});
