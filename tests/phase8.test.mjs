import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {importReport,metricValue} from '../src/lighthouse.mjs';
import {issueGuide} from '../src/issue-guide.mjs';
import {createTargetUI} from '../panel/target-ui.mjs';
const metric=n=>({numericValue:n,numericUnit:'millisecond',score:.8});
test('Device-specific lab rating guidance; unknown device never guesses thresholds',()=>{
 for(const [id,desktop,mobile] of [['first-contentful-paint',900,1800],['total-blocking-time',150,200],['speed-index',1300,3400]]){
  assert.equal(metricValue(id,metric(desktop),'desktop').rating,'Good');
  assert.equal(metricValue(id,metric(desktop+1),'desktop').rating,'Needs improvement');
  assert.equal(metricValue(id,metric(mobile),'mobile').rating,'Good');
  assert.equal(metricValue(id,metric(mobile+1),'mobile').rating,'Needs improvement');
  assert.equal(metricValue(id,metric(10000),'mobile').rating,'Poor');
  assert.equal(metricValue(id,metric(10000)).rating,'Lab metric');
 }
});
test('Issue-first LCP guidance uses deep evidence instead of requiring direct metric detail rows',()=>{
 const report=importReport(JSON.parse(readFileSync(new URL('../examples/synthetic-before.json',import.meta.url))));
 const finding=report.findings.find(f=>f.id==='lh:largest-contentful-paint');
 const result=issueGuide(finding,report);
 assert.ok(result.targets.some(t=>t.selector==='main > img'));
 assert.match(result.context,/Largest available reported phase/);
 assert.ok(result.solution.length>30);
 const fallback=issueGuide({id:'lh:unknown',fix:'Review original audit'});
 assert.equal(fallback.solution,'Review original audit');assert.equal(fallback.targets.length,0);
});
test('GIF clue remains conditional and no selector is invented for resource-only findings',()=>{
 const url='https://example.test/hero.gif';
 const report={deep:{lcp:{largest:{id:'render',label:'Element render delay',value:2570},phases:[],matches:[{selector:'main > img',url,fields:[]}],resources:[],nodes:[{selector:'main > img'}]}}};
 const guide=issueGuide({id:'lh:largest-contentful-paint',rows:[]},report);
 assert.match(guide.solution,/CSS|rendering dependency/);assert.match(guide.extra,/If animated/);assert.equal(guide.targets.length,1);assert.match(guide.context,/Partial timings/);
 const resource=issueGuide({id:'lh:image-delivery-insight',fix:'Optimize images',rows:[{url}]});
 assert.equal(resource.targets[0].selector,'');assert.match(resource.extra,/optimized WebM/);
});
test('CLS problem guidance keeps actual targets without presenting score-only rows as elements',()=>{
 const node={selector:'main#primary',fields:[['Reported score','0.0809']]};
 const summary={selector:'',fields:[['Reported score','0.0809']]};
 const report={deep:{cls:{nodes:[node],rows:[node,summary],matches:[]}}};
 const guide=issueGuide({id:'lh:cumulative-layout-shift',rows:[node,summary],fix:'Inspect layout shifts'},report);
 assert.equal(guide.targets.length,1);
 assert.equal(guide.targets[0].selector,'main#primary');
 assert.equal(guide.solution,'Inspect layout shifts');
});
class Node{
 constructor(tag,text='',cls=''){this.tag=tag;this.textContent=text;this.className=cls;this.children=[];this.events={};}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(){this.children=[];}
 setAttribute(){}
 addEventListener(k,fn){this.events[k]=fn;}
 async fire(k){await this.events[k]?.();}
 get text(){return this.textContent+' '+this.children.map(n=>n.text).join(' ');}
}
const el=(tag,t,c)=>new Node(tag,t,c);
const find=(n,t)=>n.textContent===t?n:n.children.map(c=>find(c,t)).find(Boolean);
test('Target controls respect validated selector and URL; copy has manual fallback',async()=>{
 let used='';
 const actions=createTargetUI({el,locate:(expression,feedback)=>{used=expression;feedback('Selected');}});
 const root=el('div');actions(root,'main#primary','https://example.test/');
 await find(root,'Locate in Elements').fire('click');assert.match(used,/inspect\(nodes\[0\]\)/);
 const unsupported=el('div');actions(unsupported,'main + img','https://example.test/');
 assert.equal(find(unsupported,'Locate in Elements'),undefined);assert.ok(find(unsupported,'Copy selector'));
 const urlMismatch=el('div');actions(urlMismatch,'main#primary','https://example.test/?secret=hidden');assert.equal(find(urlMismatch,'Locate in Elements'),undefined);
});
test('Standalone cross-audit UI is removed; issue guidance still uses cross-audit data',()=>{
 const html=readFileSync(new URL('../panel/panel.html',import.meta.url),'utf8');
 const js=readFileSync(new URL('../panel/panel.js',import.meta.url),'utf8');
 assert.doesNotMatch(html,/deep-panel|deep-content|Cross-audit intelligence/);
 assert.doesNotMatch(js,/createDeepUI|renderDeep|deep-panel|deep-content/);
 assert.match(html,/report-issues-slot/);
 assert.match(html,/report-comparison/);
 assert.match(js,/issueGuide\(item,isLive\?null:active\)/);
});
