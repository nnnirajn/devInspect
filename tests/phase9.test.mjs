import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {scanAccessibility} from '../src/a11y-scan.mjs';
import {normalizeAccessibility,A11Y_RULES} from '../src/a11y-rules.mjs';
import {LIVE_EXPRESSION} from '../src/live-snapshot.mjs';
import {SELECTION_EXPRESSION} from '../src/snapshot.mjs';
import {analyzeLive} from '../src/live-engine.mjs';
import {cleanSnapshot,analyze} from '../src/engine.mjs';
function fixture({elapsed=false,large=0,styled=0}={}){
 const nodes=[],ids=new Map();let clock=0,styleReads=0,rectReads=0;
 const url='https://test.example/demo?private=secret#frag';
 const document={title:'Test page',baseURI:url,createTreeWalker:(root)=>{let i=nodes.indexOf(root);return {get currentNode(){return nodes[i]},nextNode:()=>nodes[++i]||null};},getElementById:id=>ids.get(id)||null};
 function append(p,n){
  if(!p)return;n.parentElement=p;n.previousElementSibling=p.lastElementChild||null;
  if(p.lastChild)p.lastChild.nextSibling=n;else p.firstChild=n;p.lastChild=n;
  if(n.nodeType===1)p.lastElementChild=n;
 }
 function node(t,a={},parent=null,extra={}){
  const n={nodeType:1,localName:t,ownerDocument:document,isConnected:true,firstChild:null,nextSibling:null,parentElement:null,previousElementSibling:null,labels:[],tabIndex:['button','input','select','textarea','a'].includes(t)?0:-1,
   getAttribute:k=>{if(k==='value')throw Error('Reading form value attribute prohibited');return Object.hasOwn(a,k)?a[k]:null;},hasAttribute:k=>Object.hasOwn(a,k),getAttributeNames:()=>Object.keys(a),
   getRootNode:()=>document,getBoundingClientRect(){rectReads++;return {width:80,height:30};},get value(){throw Error('form value read');}};
  Object.defineProperties(n,Object.getOwnPropertyDescriptors(extra));append(parent,n);nodes.push(n);if(a.id&&!ids.has(a.id))ids.set(a.id,n);return n;
 }
 const txt=(p,value)=>append(p,{nodeType:3,nodeValue:value,nextSibling:null});
 const html=node('html');document.documentElement=html;const head=node('head',{},html);
 node('meta',{name:'viewport',content:'width=device-width,user-scalable=no'},head);
 const body=node('body',{},html,{css:{backgroundColor:'rgb(255, 255, 255)'}});
 const heading=node('h1',{},body);txt(heading,'Page');node('h3',{},body);
 node('span',{lang:'@@bad'},body);
 node('img',{},body);node('img',{alt:''},body);
 const hiddenLabel=node('span',{id:'actual-label',hidden:''},body,{hidden:true});txt(hiddenLabel,'Hidden referenced name');
 const good=node('button',{'aria-labelledby':'actual-label'},body);node('button',{},body);
 const badLink=node('a',{href:'/contact'},body);node('input',{type:'image'},body);node('area',{href:'/next'},body);
 node('input',{type:'text',placeholder:'Your name'},body);
 node('iframe',{src:'https://frame.example/'},body);node('svg',{role:'img'},body);
 node('span',{id:'dup'},body);node('span',{id:'dup'},body);
 const label=node('label',{for:'dup'},body);txt(label,'Bad association');
 const custom=node('div',{role:'checkbox','aria-checked':'broken','aria-controls':'not-there','aria-typo':'true'},body);node('div',{role:'made-up-role'},body);
 node('div',{role:'slider','aria-valuemin':'10','aria-valuemax':'2'},body);
 node('div',{role:'heading'},body);
 const hidden=node('div',{'aria-hidden':'true'},body);node('button',{},hidden);
 const nested=node('a',{href:'/x'},body);node('button',{},nested);
 const rename=node('button',{'aria-label':'Send something else'},body);txt(rename,'Save');
 node('div',{role:'dialog'},body);node('div',{role:'tablist'},body);node('div',{role:'tab'},body);
 const fieldset=node('fieldset',{},body);node('input',{type:'radio'},fieldset);
 node('video',{autoplay:''},body,{muted:false});
 const table=node('table',{},body);const td=node('td',{headers:'not-there'},table);txt(td,'Value');
 node('th',{scope:'bad'},body);
 const low=node('p',{},body,{css:{color:'rgb(160, 160, 160)'}});txt(low,'Private paragraph text must never be exported by scanner');
 const small=node('button',{},body,{getBoundingClientRect(){rectReads++;return {width:15,height:20};}});txt(small,'Small');
 const gradient=node('p',{},body,{css:{color:'rgb(200, 200, 200)',backgroundImage:'linear-gradient(red, blue)'}});txt(gradient,'Gradient');
 for(let i=0;i<large;i++)node('div',{},body);
 for(let i=0;i<styled;i++){const b=node('button',{},body);txt(b,'Action');}
 const location=new URL(url),performance={now:()=>elapsed?clock+=25:0,timeOrigin:1,getEntriesByType:()=>[]};
 const context={document,location,performance,URL,getComputedStyle:n=>{styleReads++;return {display:'block',visibility:'visible',opacity:'1',backgroundColor:'rgba(0, 0, 0, 0)',backgroundImage:'none',color:'rgb(0, 0, 0)',fontSize:'16px',fontWeight:'400',filter:'none',mixBlendMode:'normal',...n.css};}};
 return {context,good,badLink,low,small,gradient,custom,stats:()=>({styleReads,rectReads})};
}
const selectedScan=(f,n)=>runInNewContext('('+scanAccessibility.toString()+')(selected)',{...f.context,selected:n});
test('Strict scan covers markup, ARIA, inherited hidden focus, text contrast and small targets',()=>{
 const f=fixture(),raw=runInNewContext(LIVE_EXPRESSION,f.context),r=analyzeLive(raw);
 assert.ok(raw.accessibility);assert.equal(r.snapshot.accessibility.partial,false);
 const ids=new Set(r.result.issues.map(i=>i.id));
 for(const id of ['html-lang','lang-invalid','image-alt','area-alt','input-image-alt','iframe-name','graphic-name','label','button-name','link-name','role-invalid','aria-reference','aria-unknown','aria-value','aria-range','aria-required-state','referenced-id-duplicate','label-target','heading-empty','heading-order','aria-heading-level','hidden-focus','nested-interactive','label-in-name-review','named-widget-review','aria-children-review','aria-parent-review','fieldset-legend-review','main-missing','viewport-zoom','video-caption-review','media-autoplay','table-headers','table-scope','color-contrast','target-size-review'])assert.ok(ids.has(id),id);
 assert.equal(r.result.issues.length,ids.size);
 assert.equal(r.result.issues.find(i=>i.id==='heading-order').module,'Accessibility');
 assert.match(r.result.issues.find(i=>i.id==='color-contrast').rows[0].fields[0][1],/:1/);
 assert.doesNotMatch(JSON.stringify(raw.accessibility),/Private paragraph|private=secret|Hidden referenced name/);
 assert.equal(selectedScan(f,f.good).counts['button-name'],undefined);
 assert.equal(selectedScan(f,f.gradient).counts['color-contrast'],undefined);
});
test('Selected element shares strict checks and keeps page-wide checks out of element view',()=>{
 const f=fixture(),raw=runInNewContext(SELECTION_EXPRESSION,{...f.context,$0:f.badLink}),state=cleanSnapshot(raw),result=analyze(state);
 assert.ok(result.issues.some(i=>i.id==='link-name'));
 assert.equal(state.accessibility.coverage.nodeCount,1);
 assert.ok(!result.issues.some(i=>['main-missing','main-multiple','heading-order'].includes(i.id)));
});
test('Strict scanning caps traversal, style sample and measured targets; missing landmark not asserted on partial',()=>{
 const f=fixture({large:4200,styled:300}),raw=runInNewContext(LIVE_EXPRESSION,f.context).accessibility;
 assert.equal(raw.partial,true);assert.ok(raw.nodeCount<=4000);assert.equal(raw.counts['main-missing'],undefined);
 const g=fixture({styled:300}),s=runInNewContext(LIVE_EXPRESSION,g.context).accessibility;
 assert.ok(s.styleChecked<=180);assert.ok(s.rectChecked<=60);assert.equal(s.styleLimited,true);
 assert.ok(g.stats().rectReads<=60);
 const time=fixture({elapsed:true}),t=runInNewContext(LIVE_EXPRESSION,time.context).accessibility;
 assert.equal(t.partial,true);
});
test('Strict result rejects unsupported keys, invalid counts and bounds evidence; no fabricated rule pass',()=>{
 const raw={version:1,supported:true,nodeCount:12,partial:true,checked:['aria-value','constructor'],counts:{'aria-value':12,'link-name':999999,'constructor':1},samples:{'aria-value':Array.from({length:25},()=>({selector:'malicious selector',tag:'div',fields:[['Estimated ratio','1:1'],['untrusted','ignored']]}))}};
 const r=normalizeAccessibility(raw);assert.equal(r.issues.length,1);assert.equal(r.issues[0].rows.length,12);assert.equal(r.issues[0].rows[0].fields.length,1);assert.equal(r.coverage.partial,true);assert.deepEqual(r.checked,['aria-value']);assert.equal(normalizeAccessibility({...raw,nodeCount:0}),null);
 assert.ok(Object.keys(A11Y_RULES).length>=40);
});
