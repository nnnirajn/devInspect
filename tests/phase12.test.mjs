import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {scanIntegrity} from '../src/integrity-scan.mjs';
import {normalizeIntegrity,INTEGRITY_RULES} from '../src/integrity-rules.mjs';
import {LIVE_EXPRESSION} from '../src/live-snapshot.mjs';
import {analyzeLive} from '../src/live-engine.mjs';
import {cleanSnapshot,analyze} from '../src/engine.mjs';
import {buildAdvanced} from '../src/advanced-intelligence.mjs';
import {exportModel,reportHTML} from '../src/audit-export.mjs';
import {matchesModule} from '../src/seo-rules.mjs';
const hash='A'.repeat(43)+'=';
function fixture({bad=true,http=false,large=0,extraDup=0,elapsed=false,longPolicy=false}={}){
 const nodes=[],ids=new Map();let clock=0,reads=0;
 const page=(http?'http':'https')+'://site.test/example';
 const document={title:'Example',baseURI:page,compatMode:bad?'BackCompat':'CSS1Compat',doctype:bad?null:{name:'html'},characterSet:bad?'windows-1252':'UTF-8',createTreeWalker:()=>{let i=0;return {get currentNode(){return nodes[i]},nextNode:()=>nodes[++i]||null};},getElementById:id=>ids.get(id)||null,getElementsByName:()=>[],get cookie(){throw Error('cookies read');}};
 function node(localName,attrs={},parent=null,props={}){
  const n={localName,ownerDocument:document,nodeType:1,parentElement:parent,previousElementSibling:parent?.lastElementChild||null,firstElementChild:null,childElementCount:0,firstChild:null,tabIndex:-1,labels:[],getAttribute:k=>{
    if(k==='value'||k==='srcdoc'||k.startsWith('on')||k==='nonce')throw Error('Sensitive content read: '+k);
    reads++;return Object.hasOwn(attrs,k)?attrs[k]:null;
   },hasAttribute:k=>Object.hasOwn(attrs,k),getAttributeNames:()=>Object.keys(attrs),get value(){throw Error('form value read');},get textContent(){if(localName==='script')throw Error('script body read');return '';},...props};
  if(parent){if(parent.lastElementChild)parent.lastElementChild.nextElementSibling=n;else parent.firstElementChild=n;parent.lastElementChild=n;parent.childElementCount++;}if(attrs.id&&!ids.has(attrs.id))ids.set(attrs.id,n);nodes.push(n);return n;
 }
 const html=node('html',{lang:'en'}),head=node('head',{},html),body=node('body',{},html);document.documentElement=html;document.head=head;document.body=body;
 let csp,script,pass,dup;
 if(bad){
  script=node('script',{src:'https://cdn.test/app.js?secret=private-query',async:'',defer:''},head);
  csp=node('meta',{'http-equiv':'Content-Security-Policy',content:"script-src https: 'unsafe-inline' 'unsafe-eval'; script-src 'self'; object-src *; img-src 'none' data:; frame-ancestors 'none'; sandbox allow-scripts; report-uri /private-report"},head);
  node('meta',{'http-equiv':'Content-Security-Policy-Report-Only',content:"default-src 'self'"},head);
  node('meta',{'http-equiv':'X-Frame-Options',content:'DENY'},head);
  node('meta',{'http-equiv':'Content-Security-Policy',content:''},head);
  node('meta',{'http-equiv':'Content-Security-Policy',content:"script-src 'nonce-secret-nonce-value'"},body);
  node('meta',{name:'referrer',content:'unsafe-url'},head);
  node('meta',{'http-equiv':'refresh',content:'0; url=http://external.test/private?secret=refresh'},head);
  node('script',{src:'https://cdn.test/bad.js',integrity:'sha256-nope'},head);
  node('link',{rel:'stylesheet',href:'https://cdn.test/style.css',integrity:'sha256-'+hash},head);
  node('script',{src:' ',type:'text/javascript'},head);
  node('script',{src:'/module.js',type:'module',nomodule:''},head);
  node('script',{src:'/data.json',type:'application/json'},head);
  node('link',{rel:'stylesheet',href:''},head);
  node('meta',{charset:'windows-1252'},head);node('meta',{charset:'utf-8'},head);
  node('a',{href:'javascript:void(0)',onclick:'private-handler',ping:'https://analytics.test/?secret=ping'},body);
  node('a',{href:'https://user:private-password@site.test/path?secret=credential',target:'_blank',rel:'opener',referrerpolicy:'unsafe-url'},body);
  node('img',{src:'http://cdn.test/photo.jpg?secret=image',loading:'later',decoding:'fast',fetchpriority:'urgent',crossorigin:'invalid',alt:''},body);
  node('img',{src:'file:///private/path',alt:''},body);
  node('img',{alt:'missing image markup'},body);
  node('iframe',{src:'https://external.test/embed?secret=frame'},body);
  node('iframe',{src:'/inside',sandbox:'allow-scripts allow-same-origin allow-top-navigation',allow:'camera *; microphone *'},body);
  node('iframe',{srcdoc:'private-srcdoc',sandbox:'allow-scripts allow-same-origin allow-popups-to-escape-sandbox'},body);
  node('object',{data:'https://external.test/object'},body);
  const form=node('form',{action:'http://external.test/login?secret=form',method:'invalid',enctype:'invalid'},body);
  pass=node('input',{type:'password',name:'private-field'},form,{form});
  node('input',{type:'fake-type',list:'not-found',form:'not-found'},body,{form:null});
  node('button',{type:'fake-type'},form,{form});
  node('button',{},form,{form});
  node('button',{type:'submit',formaction:'http://external.test/alternate?secret=override'},form,{form});
  node('form',{},form);
  const post=node('form',{action:'/auth',method:'post'},body);
  node('input',{type:'password',name:'private-post'},post,{form:post});
  node('button',{type:'submit',formmethod:'get'},post,{form:post});
  node('button',{popovertarget:'absent',popovertargetaction:'bad',commandfor:'absent'},body,{form:null});
  dup=node('div',{id:'private-duplicate-id'},body);node('span',{id:'private-duplicate-id'},body);node('span',{id:'bad id'},body);
  node('div',{id:'',referrerpolicy:'invalid'},body);
  node('a',{href:'/contact',referrerpolicy:'invalid'},body);
  const picture=node('picture',{},body);node('img',{alt:'fallback'},picture);node('source',{},picture);node('img',{src:'/a.jpg'},picture);
  const video=node('video',{},body);node('source',{},video);node('track',{kind:'bad'},video);node('track',{src:'/sub.vtt',kind:'subtitles'},video);
  node('center',{},body);node('x-not-registered',{},body);
  const svg=node('svg',{},body,{namespaceURI:'http://www.w3.org/2000/svg'});node('use',{href:'#absent'},svg,{namespaceURI:'http://www.w3.org/2000/svg'});
 }else{
  csp=node('meta',{'http-equiv':'Content-Security-Policy',content:"script-src 'nonce-privateNonceValue' 'strict-dynamic' https: 'unsafe-inline'; object-src 'none'; default-src 'self'"},head);
  script=node('script',{src:'https://cdn.test/app.js',integrity:'sha256-'+hash,crossorigin:'anonymous',defer:''},head);
  node('meta',{charset:'utf-8'},head);node('meta',{name:'referrer',content:'strict-origin-when-cross-origin'},head);
  const form=node('form',{action:'/auth',method:'post'},body);
  pass=node('input',{type:'password',name:'private-field'},form,{form});
  node('button',{type:'submit'},form,{form});
  node('a',{href:'https://external.test/',target:'_blank'},body);
  node('iframe',{src:'https://provider.test/embed',sandbox:'allow-scripts'},body);
  node('img',{src:'/image.jpg',loading:'lazy',decoding:'async',alt:'Photo'},body);
 }
 if(longPolicy)node('meta',{'http-equiv':'Content-Security-Policy',content:'default-src '+('x'.repeat(9000))},head);
 for(let i=0;i<extraDup;i++)node('span',{id:'private-duplicate-id'},body);
 for(let i=0;i<large;i++)node('div',{},body);
 const context={document,location:new URL(page),URL,performance:{now:()=>elapsed?clock+=30:0,timeOrigin:1,getEntriesByType:()=>[]},customElements:{get:()=>undefined},fetch(){throw Error('network request');},get localStorage(){throw Error('storage read');}};
 return {context,csp,script,pass,dup,stats:()=>reads};
}
const scan=(f,selected=null)=>{const context=Object.defineProperties({},Object.getOwnPropertyDescriptors(f.context));context.selected=selected;return runInNewContext('('+scanIntegrity.toString()+')(selected)',context);};
test('Strict Security and Technical markup checks, private data redaction, evidence and export',()=>{
 const f=fixture(),raw=scan(f),result=normalizeIntegrity(raw);
 const ids=new Set(result.issues.map(i=>i.id));
 for(const id of ['http-resource-reference','link-opener','insecure-form','sec-submit-action-http','sec-password-get','sec-password-get-override','sec-form-cross-origin','sec-submit-action-cross-origin','sec-url-credentials','sec-js-navigation','sec-inline-event-review','sec-link-ping','sec-referrer-unsafe','sec-refresh-http','sec-external-no-sri','sec-sri-format','sec-sri-cors','sec-external-frame-unsandboxed','sec-sandbox-same-origin-scripts','sec-sandbox-broad-navigation','sec-frame-permissions-wildcard','sec-external-embed-review','sec-csp-outside-head','sec-csp-empty','sec-csp-report-only-meta','sec-header-only-meta','sec-csp-meta-unsupported','sec-csp-duplicate-directive','sec-csp-late-meta','sec-csp-unsafe-inline','sec-csp-unsafe-eval','sec-csp-broad-script','sec-csp-broad-object','sec-csp-none-mixed','tech-invalid-id','tech-duplicate-id','tech-quirks-mode','tech-encoding-review','tech-meta-charset','tech-charset-multiple','tech-form-target','tech-datalist-target','tech-popover-target','tech-popover-action','tech-command-target','tech-invalid-input-type','tech-invalid-button-type','tech-button-default-submit','tech-invalid-form-method','tech-invalid-form-enctype','tech-nested-form','tech-script-empty-src','tech-script-module-nomodule','tech-script-async-defer','tech-script-data-src','tech-link-empty-href','tech-resource-scheme','tech-img-no-source','tech-picture-fallback','tech-picture-count','tech-picture-order','tech-source-missing','tech-track-kind','tech-track-source','tech-track-language','tech-invalid-decoding','tech-invalid-loading','tech-invalid-fetchpriority','tech-invalid-crossorigin','tech-referrer-invalid','tech-obsolete-element','tech-custom-element-unregistered','tech-svg-use-target'])assert.ok(ids.has(id),id);
 for(const id of Object.keys(raw.counts))assert.ok(Object.hasOwn(INTEGRITY_RULES,id),id);
 assert.equal(raw.counts['tech-duplicate-id'],2);assert.equal(raw.counts['sec-password-get-override'],1);
 assert.equal(raw.partial,false);assert.doesNotMatch(JSON.stringify(raw),/private-|secret=|javascript:void|user:|nonce-secret|windows-1252/);
 const credential=result.issues.find(i=>i.id==='sec-url-credentials');assert.ok(credential.rows.every(r=>!r.url));
 const live=analyzeLive(runInNewContext(LIVE_EXPRESSION,f.context));assert.ok(live.snapshot.integrityAudit);
 assert.ok(live.result.issues.some(i=>i.id==='sec-csp-meta-unsupported'));assert.equal(new Set(live.result.issues.map(i=>i.id)).size,live.result.issues.length);
 assert.ok(live.result.issues.some(i=>i.id==='sec-sri-cors'&&matchesModule(i,'Security')&&matchesModule(i,'Technical')));
 const exp=exportModel(buildAdvanced('live',live),true);
 assert.equal(exp.integrityCoverage.nodeCount,raw.nodeCount);assert.match(reportHTML(exp),/Security and technical:.*Passive markup observations only/);
 assert.doesNotMatch(JSON.stringify(exp),/private-password|private-query|private-srcdoc|nonce-secret/);
});
test('Healthy markup and modern implicit opener behavior do not produce speculative findings',()=>{
 const raw=scan(fixture({bad:false}));assert.deepEqual(normalizeIntegrity(raw).issues,[]);
});
test('Password on HTTP flagged without reading values and without implying an actual submission',()=>{
 const raw=scan(fixture({bad:false,http:true}));assert.ok(raw.counts['sec-password-http']);assert.ok(!raw.counts['sec-password-get']);
});
test('Selected element checks applicable markup only',()=>{
 const f=fixture(),raw=scan(f,f.script);assert.equal(raw.nodeCount,1);assert.ok(raw.counts['sec-external-no-sri']);assert.ok(raw.counts['tech-script-async-defer']);assert.ok(!raw.counts['tech-duplicate-id']);assert.ok(!raw.counts['tech-quirks-mode']);
 const s=cleanSnapshot({page:{url:'https://site.test/example'},element:{tag:'script'},integrityAudit:raw});
 assert.ok(analyze(s).issues.some(i=>i.id==='sec-external-no-sri'));
});
test('Bounded traversal, attributes and sample count; no no-CSP failure',()=>{
 const f=fixture({large:4200,extraDup:40,longPolicy:true}),raw=scan(f);
 assert.equal(raw.nodeCount,4000);assert.equal(raw.partial,true);assert.equal(raw.attributeLimited,true);assert.equal(raw.samples['tech-duplicate-id'].length,12);assert.equal(raw.counts['tech-duplicate-id'],42);
 assert.ok(!Object.keys(raw.counts).some(id=>id.includes('csp-missing')||id.includes('cookie')));
 const timed=scan(fixture({elapsed:true}));assert.ok(timed.partial);
});
test('Normalization rejects invented rules, unsafe credential URLs and unsupported selected-page findings',()=>{
 const r=normalizeIntegrity({version:1,supported:true,nodeCount:1,partial:false,attributeLimited:false,counts:{'tech-duplicate-id':1,'sec-url-credentials':1,'tech-invalid-id':999,'sec-header-only-meta':1,'fake':1},samples:{'sec-url-credentials':[{selector:'a',tag:'a',url:'https://user:secret@site.test/path?token=private',fields:[['Directive','private-secret']]}],'sec-header-only-meta':[{selector:'meta',tag:'meta',fields:[['Header name','x-frame-options'],['Count','private-secret']]}]}},'element');
 assert.deepEqual(r.issues.map(i=>i.id),['sec-url-credentials','sec-header-only-meta']);assert.doesNotMatch(JSON.stringify(r),/user:|token=|private-secret|fake/);
});
test('Document-level compatibility evidence is independent of selected markup',()=>{
 const f=fixture({bad:false});f.context.document.doctype=null;
 const live=scan(f);assert.ok(live.counts['tech-doctype-review']);
 assert.ok(!scan(f,f.script).counts['tech-doctype-review']);
});
