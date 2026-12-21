// Defensive, passive input/markup checks for Security and Technical modules.
// No probes, submissions, scripts/source inspection, values, cookie/storage,
// headers, cross-frame access, network requests, listeners or DOM modification.
export function scanIntegrity(selected=null){
 const MAX=4000,MS=120,SAMPLE=12,ATTR_MAX=8192;
 const start=performance.now(),counts=Object.create(null),samples=Object.create(null),checked=new Set(),seen=new Map();
 const short=(v,n=1000)=>typeof v==='string'?v.slice(0,n):'';
 const tag=n=>short(n?.localName,40).toLowerCase();
 const native=n=>!n?.namespaceURI||n.namespaceURI==='http://www.w3.org/1999/xhtml';
 const has=(n,k)=>n?.hasAttribute?.(k)===true;
 let attributeLimited=false;
 const rawAttr=(n,k,max=1000)=>{const v=n?.getAttribute?.(k);if(typeof v!=='string')return '';if(v.length>max){attributeLimited=true;return null;}return v;};
 const attr=(n,k,max=1000)=>rawAttr(n,k,max)?.trim()||'';
 const lower=(n,k)=>attr(n,k).toLowerCase();
 const tokens=(n,k)=>lower(n,k).split(/\s+/).filter(Boolean);
 const parse=v=>{if(typeof v!=='string'||!v.trim()||v.length>ATTR_MAX)return null;try{return new URL(v,document.baseURI);}catch{return null;}};
 const http=u=>!!u&&['http:','https:'].includes(u.protocol);
 const page=parse(location.href),root=document.documentElement;
 if(!http(page)||!root||selected&&selected.ownerDocument!==document)return {version:1,supported:false};
 const clean=(u,originOnly=false)=>http(u)&&!u.username&&!u.password?short(originOnly?u.origin:u.origin+u.pathname,500):'';
 const path=n=>{let p=n;const parts=[];for(let d=0;p&&d<12;d++,p=p.parentElement){const t=tag(p);if(!/^[a-z][a-z0-9-]*$/.test(t))return '';let index=1,s=p.previousElementSibling;while(s&&index<128){s=s.previousElementSibling;index++;}if(s)return '';parts.unshift(t+':nth-child('+index+')');}const value=parts.join(' > ');return p||value.length>500?'':value;};
 function test(id,n,bad,fields=[],u=null,originOnly=false){
  if(bad===null||bad===undefined)return;checked.add(id);if(!bad||!n)return;
  if(!seen.has(id))seen.set(id,new Set());const targets=seen.get(id);if(targets.has(n))return;targets.add(n);
  counts[id]=(counts[id]||0)+1;if(!samples[id])samples[id]=[];
  if(samples[id].length<SAMPLE)samples[id].push({selector:path(n),tag:tag(n),url:clean(u,originOnly),fields});
 }
 const within=(n,t)=>{let p=n?.parentElement;for(let i=0;p&&i<40;i++,p=p.parentElement)if(tag(p)===t&&native(p))return p;return null;};
 const inHead=n=>!!within(n,'head');
 const byId=id=>{if(typeof document.getElementById!=='function'||!id)return null;try{return document.getElementById(id);}catch{return null;}};
 const formOf=n=>{try{if('form' in n)return tag(n.form)==='form'?n.form:null;}catch{return null;}return within(n,'form');};
 const method=n=>{const v=lower(n,'method');return ['post','dialog'].includes(v)?v:'get';};
 const action=(n,k='action')=>{const v=rawAttr(n,k,ATTR_MAX);return v===null?null:parse(v.trim()||location.href);};
 const absoluteResource=(n,k)=>{const v=rawAttr(n,k,ATTR_MAX);return v===null||!v.trim()?null:parse(v.trim());};
 const badCredentials=u=>http(u)&&!!(u.username||u.password);
 const isLoopback=u=>http(u)&&(/^(?:localhost|127(?:\.\d{1,3}){3}|\[::1\])$/i.test(u.hostname)||u.hostname.endsWith('.localhost'));
 const relAttrs=['a','area','form','link'];
 const scriptClassic=n=>{const t=lower(n,'type').split(';')[0].trim();return !t||['text/javascript','application/javascript','text/ecmascript','application/ecmascript','application/x-javascript','text/jscript','text/livescript','text/x-javascript','application/x-ecmascript'].includes(t);};
 const scriptExecutable=n=>scriptClassic(n)||lower(n,'type')==='module';
 const capFields=(k,v)=>[[k,String(v)]];
 const refPolicies=['no-referrer','no-referrer-when-downgrade','origin','origin-when-cross-origin','same-origin','strict-origin','strict-origin-when-cross-origin','unsafe-url'];
 const inputTypes=['hidden','text','search','tel','url','email','password','date','month','week','time','datetime-local','number','range','color','checkbox','radio','file','submit','image','reset','button'];
 const buttonTypes=['submit','reset','button'],enctypes=['application/x-www-form-urlencoded','multipart/form-data','text/plain'];
 const loadingTags=['img','iframe'],priorityTags=['img','script','link'],corsTags=['img','script','link','audio','video'];
 const formTags=['button','input','select','textarea','fieldset','object','output'];
 const obsoleteTags=['applet','basefont','big','blink','center','font','frame','frameset','marquee','strike','tt','dir','acronym','xmp','noembed','noframes','plaintext'];
 const headerOnly=['strict-transport-security','x-frame-options','x-content-type-options','permissions-policy','access-control-allow-origin','cross-origin-opener-policy','cross-origin-embedder-policy','cross-origin-resource-policy'];
 const eventAttrs=['onclick','ondblclick','onload','onerror','onchange','oninput','onsubmit','onfocus','onblur','onkeydown','onkeyup','onmouseover','onpointerdown','ontouchstart','onanimationend'];
 const embedPermissionFeatures=['camera','microphone','geolocation','clipboard-read','payment','display-capture','usb','serial','bluetooth','hid'];
 const idMap=new Map(),passwordForms=new Set(),getOverrides=[],charsetNodes=[];
 let count=0,cspCount=0,cspParsed=0,externalAssets=0,formCount=0,frames=0,idCount=0,fetchBeforeCsp=false;
 const cspSource=(map,key)=>map.get(key)||map.get('script-src')||map.get('default-src')||null;
 const nonceOrHash=src=>src?.some(v=>/^'(?:nonce-|sha(?:256|384|512)-)/i.test(v));
 function inspectCsp(n){
  cspCount++;
  const content=rawAttr(n,'content',ATTR_MAX);
  test('sec-csp-outside-head',n,!inHead(n));
  if(!inHead(n))return;
  if(content===null)return;
  test('sec-csp-empty',n,!content.trim());
  if(!content.trim())return;
  // Only bounded meta policy text. Never return full policy, nonce, hash or host allowlist.
  const segments=content.split(';');if(segments.length>64){attributeLimited=true;return;}
  const map=new Map(),duplicates=new Set();
  for(const segment of segments){
   const parts=segment.trim().split(/\s+/).filter(Boolean);if(!parts.length)continue;
   if(parts.length>128){attributeLimited=true;return;}
   const key=parts[0].toLowerCase();if(!/^[a-z][a-z0-9-]*$/.test(key))continue;
   if(map.has(key))duplicates.add(key);else map.set(key,parts.slice(1));
  }
  cspParsed++;
  const unsupported=['report-uri','frame-ancestors','sandbox'].filter(k=>map.has(k));
  test('sec-csp-meta-unsupported',n,unsupported.length>0,capFields('Directive',unsupported.join(', ')));
  test('sec-csp-duplicate-directive',n,duplicates.size>0,capFields('Count',duplicates.size));
  test('sec-csp-late-meta',n,!selected&&fetchBeforeCsp);
  const elem=cspSource(map,'script-src-elem'),event=cspSource(map,'script-src-attr'),script=map.get('script-src')||map.get('default-src');
  const inline=src=>src?.some(v=>v.toLowerCase()==="'unsafe-inline'")&&!nonceOrHash(src)&&!src.some(v=>v.toLowerCase()==="'strict-dynamic'");
  test('sec-csp-unsafe-inline',n,!!(inline(elem)||inline(event)));
  test('sec-csp-unsafe-eval',n,!!script?.some(v=>v.toLowerCase()==="'unsafe-eval'"));
  const broad=src=>src?.some(v=>['*','http:','https:','data:','blob:'].includes(v.toLowerCase()))&&!(nonceOrHash(src)&&src.some(v=>v.toLowerCase()==="'strict-dynamic'"));
  test('sec-csp-broad-script',n,!!broad(elem));
  const object=map.get('object-src')||map.get('default-src');
  test('sec-csp-broad-object',n,!!object?.some(v=>['*','http:','https:','data:','blob:'].includes(v.toLowerCase())));
  const noneMixed=[...map].some(([k,v])=>(k.endsWith('-src')||['default-src','script-src-elem','script-src-attr','style-src-elem','style-src-attr'].includes(k))&&v.length>1&&v.some(s=>s.toLowerCase()==="'none'"));
  test('sec-csp-none-mixed',n,noneMixed);
 }
 function integrity(n,u,isModule=false){
  if(!http(u)||badCredentials(u))return;
  if(u.origin!==page.origin)externalAssets++;
  const raw=rawAttr(n,'integrity',4096);
  if(raw===null)return;
  test('sec-external-no-sri',n,u.origin!==page.origin&&!raw.trim(),[],u);
  if(!raw.trim())return;
  const match=raw.trim().split(/\s+/).some(v=>{
   const m=v.split('?')[0].match(/^sha(256|384|512)-([A-Za-z0-9+/_-]+={0,2})$/);
   if(!m)return false;const len=m[2].replace(/=+$/,'').length;return len===({256:43,384:64,512:86})[m[1]];
  });
  test('sec-sri-format',n,!match,[],u);
  if(match)test('sec-sri-cors',n,u.origin!==page.origin&&!isModule&&!has(n,'crossorigin'),[],u);
 }
 function resource(n,t,rel){
  const refs=[];
  const add=k=>{const u=absoluteResource(n,k);if(u)refs.push(u);};
  if(['img','script','iframe','audio','video','source','embed','track','input'].includes(t)&&(t!=='input'||lower(n,'type')==='image'))add('src');
  if(t==='video')add('poster');
  if(t==='object')add('data');
  if(t==='link'&&rel.some(v=>['stylesheet','preload','modulepreload','icon','manifest','prefetch'].includes(v)))add('href');
  if(['img','audio','video'].includes(t)&&typeof n.currentSrc==='string'&&n.currentSrc.length<=ATTR_MAX){const u=parse(n.currentSrc);if(u)refs.push(u);}
  const insecure=refs.find(u=>u.protocol==='http:');
  if(page.protocol==='https:')test('http-resource-reference',n,!!insecure,[],insecure);
  test('sec-url-credentials',n,refs.some(badCredentials));
  test('tech-resource-scheme',n,refs.some(u=>['javascript:','file:','mailto:','tel:'].includes(u.protocol)));
 }
 function ref(n,k,id,expected,extra=()=>true){
  if(!has(n,k)||typeof document.getElementById!=='function')return;
  const val=rawAttr(n,k,512);if(val===null)return;
  const target=byId(val);
  test(id,n,!target||expected&&tag(target)!==expected||!extra(target));
 }
 let n=selected,walker=null;
 if(!selected){walker=document.createTreeWalker(root,1);n=walker.currentNode;}
 while(n&&count<MAX&&performance.now()-start<MS){
  count++;const t=tag(n),html=native(n);
  // Exact ID equality within visited main-document nodes. Raw IDs never leave the function.
  if(has(n,'id')){
   const id=rawAttr(n,'id',512);
   if(id!==null){
    test('tech-invalid-id',n,!id||/[\t\n\f\r ]/.test(id));
    if(id){idCount++;if(!selected){const old=idMap.get(id);if(old){test('tech-duplicate-id',old,true);test('tech-duplicate-id',n,true);}else idMap.set(id,n);}}
   }
  }
  if(html){
   const rel=tokens(n,'rel'),src=absoluteResource(n,'src'),href=absoluteResource(n,'href');
   if(['img','script','iframe','audio','video','source','embed','track','object','link','input'].includes(t))resource(n,t,rel);
   if(relAttrs.includes(t)){
    test('link-opener',n,['a','area','form'].includes(t)&&lower(n,'target')==='_blank'&&rel.includes('opener'));
    if(['a','area'].includes(t)&&has(n,'href')){
     test('sec-js-navigation',n,href?.protocol==='javascript:');
     test('sec-url-credentials',n,badCredentials(href));
     test('sec-link-ping',n,!!attr(n,'ping'));
    }
   }
   if(eventAttrs.some(k=>has(n,k)))test('sec-inline-event-review',n,true);
   if(['a','area','iframe','img','link','script'].includes(t)&&has(n,'referrerpolicy')){
    const p=lower(n,'referrerpolicy');
    test('sec-referrer-unsafe',n,p==='unsafe-url'||p==='no-referrer-when-downgrade');
    test('tech-referrer-invalid',n,!!p&&!refPolicies.includes(p));
   }
   if(t==='meta'){
    const equiv=lower(n,'http-equiv'),name=lower(n,'name');
    if(equiv==='content-security-policy')inspectCsp(n);
    if(equiv==='content-security-policy-report-only')test('sec-csp-report-only-meta',n,true);
    if(headerOnly.includes(equiv))test('sec-header-only-meta',n,true,capFields('Header name',equiv));
    if(name==='referrer'){const p=lower(n,'content');test('sec-referrer-unsafe',n,['unsafe-url','always','no-referrer-when-downgrade'].includes(p));}
    if(equiv==='refresh'){
     const content=rawAttr(n,'content',ATTR_MAX);
     if(content!==null){const m=content.match(/;\s*url\s*=\s*(.+)$/i);if(m){const dest=parse(m[1].trim().replace(/^['"]|['"]$/g,''));test('sec-refresh-http',n,page.protocol==='https:'&&dest?.protocol==='http:',[],dest,true);test('sec-url-credentials',n,badCredentials(dest));}}
    }
    if(has(n,'charset')&&inHead(n)){
     if(charsetNodes.length<100)charsetNodes.push(n);else attributeLimited=true;
     test('tech-meta-charset',n,lower(n,'charset')!=='utf-8');
    }
   }
   if(t==='base'&&has(n,'href'))test('sec-url-credentials',n,badCredentials(href));
   if(t==='script'){
    const isModule=lower(n,'type')==='module',classic=scriptClassic(n),executable=scriptExecutable(n);
    if(executable&&src){integrity(n,src,isModule);if(inHead(n))fetchBeforeCsp=true;}
    if(executable&&has(n,'src')){const v=rawAttr(n,'src',ATTR_MAX);if(v!==null)test('tech-script-empty-src',n,!v.trim());}
    if(isModule)test('tech-script-module-nomodule',n,has(n,'nomodule'));
    if(classic&&src)test('tech-script-async-defer',n,has(n,'async')&&has(n,'defer'));
    if(['application/json','application/ld+json','application/xml'].includes(lower(n,'type'))&&has(n,'src')&&lower(n,'type')!=='application/ld+json')test('tech-script-data-src',n,true);
   }
   if(t==='link'){
    if(rel.includes('stylesheet')||rel.includes('preload')||rel.includes('modulepreload')){
     test('tech-link-empty-href',n,!attr(n,'href',ATTR_MAX)&&rawAttr(n,'href',ATTR_MAX)!==null);
     if(href&&inHead(n))fetchBeforeCsp=true;
    }
    if(rel.includes('stylesheet')||rel.includes('modulepreload'))integrity(n,href,rel.includes('modulepreload'));
   }
   if(t==='iframe'){
    frames++;
    const cross=http(src)&&src.origin!==page.origin&&!has(n,'srcdoc');
    test('sec-external-frame-unsandboxed',n,cross&&!has(n,'sandbox'),[],src,true);
    if(has(n,'sandbox')){
     const sand=tokens(n,'sandbox'),same=has(n,'srcdoc')||http(src)&&src.origin===page.origin||!attr(n,'src',ATTR_MAX)||src?.protocol==='about:'&&src.pathname==='blank';
     test('sec-sandbox-same-origin-scripts',n,!!same&&sand.includes('allow-same-origin')&&sand.includes('allow-scripts'));
     test('sec-sandbox-broad-navigation',n,sand.includes('allow-top-navigation')||sand.includes('allow-popups-to-escape-sandbox'));
    }
    const allow=rawAttr(n,'allow',4096);
    if(allow!==null){const wide=allow.split(';').slice(0,40).some(s=>{const [name,...rest]=s.trim().toLowerCase().split(/\s+/);return embedPermissionFeatures.includes(name)&&rest.includes('*');});test('sec-frame-permissions-wildcard',n,wide);}
   }
   if(t==='object'||t==='embed'){const u=t==='object'?absoluteResource(n,'data'):src;test('sec-external-embed-review',n,http(u)&&u.origin!==page.origin,[],u,true);}
   if(t==='form'){
    formCount++;
    const dest=action(n);
    test('insecure-form',n,page.protocol==='https:'&&dest?.protocol==='http:',[],dest,true);
    test('sec-form-cross-origin',n,http(dest)&&dest.origin!==page.origin,[],dest,true);
    test('sec-url-credentials',n,badCredentials(dest));
    test('sec-js-navigation',n,dest?.protocol==='javascript:');
    if(has(n,'method'))test('tech-invalid-form-method',n,!['get','post','dialog'].includes(lower(n,'method')));
    if(has(n,'enctype'))test('tech-invalid-form-enctype',n,!enctypes.includes(lower(n,'enctype')));
    test('tech-nested-form',n,!!within(n,'form'));
   }
   if(formTags.includes(t))ref(n,'form','tech-form-target','form');
   if(t==='input'){
    const type=lower(n,'type');
    if(has(n,'type'))test('tech-invalid-input-type',n,!inputTypes.includes(type));
    ref(n,'list','tech-datalist-target','datalist');
    if(type==='password'&&n.disabled!==true){
     const f=formOf(n);
     test('sec-password-http',n,page.protocol==='http:'&&!isLoopback(page));
     if(f&&has(n,'name')&&attr(n,'name',512)){ // name is tested locally only, never returned
      passwordForms.add(f);
      test('sec-password-get',n,method(f)==='get');
     }
    }
   }
   if(t==='button'){
    if(has(n,'type'))test('tech-invalid-button-type',n,!buttonTypes.includes(lower(n,'type')));
    test('tech-button-default-submit',n,!!formOf(n)&&!has(n,'type')&&!has(n,'command')&&!has(n,'commandfor')&&!has(n,'popovertarget'));
    ref(n,'commandfor','tech-command-target',null);
   }
   if(t==='button'||t==='input'){
    ref(n,'popovertarget','tech-popover-target',null,target=>has(target,'popover'));
    if(has(n,'popovertargetaction'))test('tech-popover-action',n,!['show','hide','toggle'].includes(lower(n,'popovertargetaction')));
    const type=lower(n,'type'),f=formOf(n),submit=t==='button'&&!['button','reset'].includes(type)||t==='input'&&['submit','image'].includes(type);
    if(submit&&f){
     if(has(n,'formaction')){
      const dest=action(n,'formaction');
      test('sec-submit-action-http',n,page.protocol==='https:'&&dest?.protocol==='http:',[],dest,true);
      test('sec-submit-action-cross-origin',n,http(dest)&&dest.origin!==page.origin,[],dest,true);
      test('sec-url-credentials',n,badCredentials(dest));test('sec-js-navigation',n,dest?.protocol==='javascript:');
     }
     if(has(n,'formmethod')){
      const m=lower(n,'formmethod');test('tech-invalid-form-method',n,!['get','post','dialog'].includes(m));
      if(m==='get'||!['post','dialog'].includes(m))getOverrides.push({n,f});
     }
     if(has(n,'formenctype'))test('tech-invalid-form-enctype',n,!enctypes.includes(lower(n,'formenctype')));
    }
   }
   if(t==='img'){
    const source=rawAttr(n,'src',ATTR_MAX),srcset=rawAttr(n,'srcset',ATTR_MAX);
    if(source!==null&&srcset!==null)test('tech-img-no-source',n,!source.trim()&&!srcset.trim()&&tag(n.parentElement)!=='picture');
    if(tag(n.parentElement)==='picture'&&source!==null&&srcset!==null)test('tech-picture-fallback',n,!source.trim()&&!srcset.trim());
    if(has(n,'decoding'))test('tech-invalid-decoding',n,!['auto','sync','async'].includes(lower(n,'decoding')));
   }
   if(t==='picture'&&typeof n.childElementCount==='number'&&n.childElementCount<=80){
    let child=n.firstElementChild,imgs=0,after=false;
    for(let i=0;child&&i<80;i++,child=child.nextElementSibling){if(tag(child)==='img')imgs++;else if(tag(child)==='source'&&imgs>0)after=true;}
    if(!child){test('tech-picture-count',n,imgs!==1,capFields('Count',imgs));test('tech-picture-order',n,after);}
   }
   if(t==='source'){
    const parent=tag(n.parentElement),k=parent==='picture'?'srcset':['audio','video'].includes(parent)?'src':'';
    if(k&&rawAttr(n,k,ATTR_MAX)!==null)test('tech-source-missing',n,!attr(n,k,ATTR_MAX));
   }
   if(t==='track'){
    if(rawAttr(n,'src',ATTR_MAX)!==null)test('tech-track-source',n,!attr(n,'src',ATTR_MAX));
    if(has(n,'kind'))test('tech-track-kind',n,!['subtitles','captions','descriptions','chapters','metadata'].includes(lower(n,'kind')));
    if(lower(n,'kind')==='subtitles')test('tech-track-language',n,!attr(n,'srclang'));
   }
   if(loadingTags.includes(t)&&has(n,'loading'))test('tech-invalid-loading',n,!['eager','lazy'].includes(lower(n,'loading')));
   if(priorityTags.includes(t)&&has(n,'fetchpriority'))test('tech-invalid-fetchpriority',n,!['high','low','auto'].includes(lower(n,'fetchpriority')));
   if(corsTags.includes(t)&&has(n,'crossorigin'))test('tech-invalid-crossorigin',n,!['','anonymous','use-credentials'].includes(lower(n,'crossorigin')));
   test('tech-obsolete-element',n,obsoleteTags.includes(t));
   if(t.includes('-')&&/^[a-z][a-z0-9._-]+$/.test(t)&&!t.startsWith('xml')&&typeof globalThis.customElements?.get==='function'){
    let defined=null;try{defined=!!globalThis.customElements.get(t);}catch{}
    test('tech-custom-element-unregistered',n,defined===null?null:!defined);
   }
  }else if(t==='use'&&typeof document.getElementById==='function'){
   const v=rawAttr(n,'href',512)||rawAttr(n,'xlink:href',512);
   if(v&&v.startsWith('#')&&v.length>1){
    let fragment;try{fragment=decodeURIComponent(v.slice(1));}catch{}
    if(fragment)test('tech-svg-use-target',n,!byId(fragment));
   }
  }
  n=selected?null:walker.nextNode();
 }
 const partial=!!n;
 if(!selected){
  for(const {n,f} of getOverrides)test('sec-password-get-override',n,passwordForms.has(f)&&method(f)!=='get');
  if(!partial&&charsetNodes.length>1)for(const meta of charsetNodes)test('tech-charset-multiple',meta,true);
  if('compatMode' in document)test('tech-quirks-mode',root,document.compatMode==='BackCompat');
  if('doctype' in document&&document.compatMode!=='BackCompat')test('tech-doctype-review',root,!document.doctype||String(document.doctype.name).toLowerCase()!=='html');
  if(typeof document.characterSet==='string'&&document.characterSet)test('tech-encoding-review',root,document.characterSet.toLowerCase()!=='utf-8');
 }
 return {version:1,supported:true,nodeCount:count,partial,attributeLimited,cspCount,cspParsed,externalAssets,formCount,frames,idCount,counts,samples,checked:[...checked]};
}
