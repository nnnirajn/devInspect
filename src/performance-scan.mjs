// Manual read-only performance investigation. No observers, network, mutations,
// source/response body reads or resource buffer changes. No CWV estimation.
export function scanPerformance(selected=null){
 const DOM_MAX=4000,DOM_MS=120,RESOURCE_MAX=300,RESOURCE_MS=45,RECT_MAX=60,SAMPLE=12;
 const counts=Object.create(null),samples=Object.create(null),checked=new Set();
 const short=(x,n=1000)=>typeof x==='string'?x.slice(0,n):'';
 const number=(x,max=86400000)=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=max?x:null;
 const positive=(x,max=1e12)=>{const v=number(x,max);return v>0?v:null;};
 const tag=n=>short(n?.localName,40).toLowerCase();
 const attr=(n,k,cap=2000)=>short(n?.getAttribute?.(k),cap).trim();
 const has=(n,k)=>n?.hasAttribute?.(k)===true;
 const tokens=(n,k)=>attr(n,k).toLowerCase().split(/\s+/).filter(Boolean);
 const url=v=>{if(typeof v!=='string'||!v.trim()||v.length>8192)return null;try{const u=new URL(v,document.baseURI);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)return null;u.hash='';return u;}catch{return null;}};
 const page=url(location.href),root=document.documentElement;
 if(!page||!root||selected&&selected.ownerDocument!==document)return {version:1,supported:false};
 const clean=u=>u?short(u.origin+u.pathname,500):'';
 const path=n=>{const parts=[];let p=n;for(let d=0;p&&d<12;d++,p=p.parentElement){const t=tag(p);if(!/^[a-z][a-z0-9-]*$/.test(t))return '';let i=1,s=p.previousElementSibling;while(s&&i<128){i++;s=s.previousElementSibling;}if(s)return '';parts.unshift(t+':nth-child('+i+')');}const v=parts.join(' > ');return p||v.length>500?'':v;};
 const fields=(...pairs)=>pairs.filter(p=>p[1]!==null&&p[1]!==undefined&&p[1]!=='').map(([k,v])=>[k,String(v)]);
 const ms=v=>v===null?null:Math.round(v)+' ms';
 const kib=v=>v===null?null:Math.round(v/1024)+' KiB';
 const test=(id,bad,n=null,u=null,f=[],name='')=>{
  if(bad===null||bad===undefined)return;checked.add(id);if(!bad)return;
  counts[id]=(counts[id]||0)+1;if(!samples[id])samples[id]=[];
  if(samples[id].length<SAMPLE)samples[id].push({selector:n?path(n):'',tag:n?tag(n):name,url:clean(u),fields:f});
 };
 const type=(e,u)=>{
  const initiator=short(e.initiatorType,40).toLowerCase(),mime=short(e.contentType,100).toLowerCase(),p=u.pathname.toLowerCase();
  if(initiator==='img'||mime.startsWith('image/')||/\.(?:png|jpe?g|gif|webp|avif|svg|ico|bmp)$/.test(p))return 'Image';
  if(initiator==='script'||/javascript|ecmascript/.test(mime)||/\.(?:m?js|cjs)$/.test(p))return 'JavaScript';
  if(mime==='text/css'||/\.css$/.test(p))return 'CSS';
  if(mime.startsWith('font/')||/\.(?:woff2?|ttf|otf|eot)$/.test(p))return 'Font';
  if(mime.startsWith('video/')||mime.startsWith('audio/')||/\.(?:mp4|webm|mp3|ogg|wav|m4a|mov)$/.test(p)||['audio','video'].includes(initiator))return 'Media';
  if(['fetch','xmlhttprequest'].includes(initiator))return 'Request';
  if(initiator==='iframe')return 'Frame';
  return 'Other';
 };
 const diff=(end,start)=>{const e=positive(end,86400000),s=positive(start,86400000);return e!==null&&s!==null&&e>=s?e-s:null;};
 // Capture existing timing entries before any optional measurements. Exact URLs
 // are kept only in this function for matching. Never export query/credentials.
 const res=[],byUrl=new Map(),totals=new Map(),origins=new Set(),repeats=new Map();
 let bufferCount=null,resourceLimited=false,transferKnown=0,nav=null,knownTransfer=0,blockingKnown=0,bodyKnown=0;
 const tstart=performance.now();
 if(!selected){
  try {
   const items=performance.getEntriesByType('resource');bufferCount=items.length;
   for(let i=0;i<Math.min(items.length,RESOURCE_MAX);i++){
    if(performance.now()-tstart>=RESOURCE_MS){resourceLimited=true;break;}
    const e=items[i],u=url(e.name);if(!u)continue;
    const bytes=positive(e.transferSize),encoded=positive(e.encodedBodySize),decoded=positive(e.decodedBodySize),duration=number(e.duration);
    const kind=type(e,u),blocking=e.renderBlockingStatus==='blocking'?true:e.renderBlockingStatus==='non-blocking'?false:null;
    const status=number(e.responseStatus,599),protocol=e.nextHopProtocol==='http/1.1'?'HTTP/1.1':['h2','h3'].includes(e.nextHopProtocol)?short(e.nextHopProtocol,10):null;
    const row={u,kind,bytes,encoded,decoded,duration,blocking,status:status>=100?status:null,protocol,wait:diff(e.responseStart,e.requestStart),download:diff(e.responseEnd,e.responseStart),dns:diff(e.domainLookupEnd,e.domainLookupStart),connect:diff(e.connectEnd,e.connectStart)};
    res.push(row);origins.add(u.origin);
    if(bytes!==null){transferKnown++;knownTransfer+=bytes;totals.set(kind,(totals.get(kind)||0)+bytes);}
    if(encoded!==null&&decoded!==null)bodyKnown++;
    if(blocking!==null)blockingKnown++;
    if(bytes!==null&&bytes>300&&['JavaScript','CSS','Image','Font'].includes(kind)){
     const key=u.href;const old=repeats.get(key);if(old)old.count++;else repeats.set(key,{row,count:1});
    }
   }
   if(items.length>RESOURCE_MAX)resourceLimited=true;
   const e=performance.getEntriesByType('navigation')[0];
   if(e){
    const first=positive(e.responseStart,86400000),start=number(e.startTime);
    const ttfb=first!==null&&start!==null&&first>=start?first-start:null;
    nav={ttfb,redirect:diff(e.redirectEnd,e.redirectStart),redirectCount:number(e.redirectCount,1000),dns:diff(e.domainLookupEnd,e.domainLookupStart),connect:diff(e.connectEnd,e.connectStart),wait:diff(e.responseStart,e.requestStart),download:diff(e.responseEnd,e.responseStart),interactive:positive(e.domInteractive,86400000),dcl:positive(e.domContentLoadedEventEnd,86400000),dclDelay:diff(e.domContentLoadedEventStart,e.domInteractive),load:positive(e.loadEventEnd,86400000),html:positive(e.encodedBodySize),decoded:positive(e.decodedBodySize),transfer:positive(e.transferSize)};
   }
  }catch{resourceLimited=true;}
 }
 const start=performance.now(),vw=positive(globalThis.innerWidth,20000),vh=positive(globalThis.innerHeight,20000),dpr=positive(globalThis.devicePixelRatio,10)||1;
 const atTop=Number.isFinite(globalThis.scrollY)&&Math.abs(globalThis.scrollY)<=20&&Number.isFinite(globalThis.scrollX)&&Math.abs(globalThis.scrollX)<=20;
 let nodeCount=0,rectCandidates=0,rectChecked=0,rectLimited=false,scriptCount=0,styles=0,frames=0,preloads=0,preconnects=0,high=0,depthMax=0,wideMax=0;
 let highNode=null,wideNode=null,deepNode=null,preloadNode=null,preconnectNode=null,frameNode=null,styleNode=null,scriptNode=null;
 const seenScript=new Map(),seenStyle=new Map(),seenPreload=new Map();
 function remember(u,n){if(!u||selected)return;const key=u.href;if(byUrl.has(key))byUrl.set(key,null);else byUrl.set(key,n);}
 function duplicate(id,map,key,n,u){if(!key||selected)return;if(map.has(key))test(id,true,n,u);else{map.set(key,n);test(id,false,n,u);}}
 function measure(n){
  rectCandidates++;
  if(rectChecked>=RECT_MAX||performance.now()-start>=DOM_MS){rectLimited=true;return null;}
  if(!vw||!vh||typeof n.getBoundingClientRect!=='function'){rectLimited=true;return null;}
  rectChecked++;try{const r=n.getBoundingClientRect();if(!r||!Number.isFinite(r.top)||!Number.isFinite(r.left)||!Number.isFinite(r.width)||!Number.isFinite(r.height)||r.width<1||r.height<1)return null;
   const bottom=r.top+r.height,right=r.left+r.width;
   return {width:r.width,height:r.height,visible:r.top<vh&&bottom>0&&r.left<vw&&right>0,far:r.top>=vh*2&&atTop};
  }catch{return null;}
 }
 const walker=selected?null:document.createTreeWalker(root,1);let n=selected||walker.currentNode;
 while(n&&nodeCount<DOM_MAX&&performance.now()-start<DOM_MS){
  nodeCount++;const t=tag(n),loading=attr(n,'loading').toLowerCase(),priority=attr(n,'fetchpriority').toLowerCase();
  const native=!n.namespaceURI||n.namespaceURI==='http://www.w3.org/1999/xhtml';
  if(!selected){
   let depth=0,p=n;while(p&&depth<64){depth++;p=p.parentElement;}
   if(depth>depthMax){depthMax=depth;deepNode=n;}
   const children=number(n.childElementCount,1000000);if(children!==null&&children>wideMax){wideMax=children;wideNode=n;}
  }
  if(native&&t==='img'){
   const u=url(n.currentSrc)||url(attr(n,'src',8192));remember(u,n);
   if(priority==='high'){high++;highNode=highNode||n;}
   // The layout sample is current geometry only. No visual visibility claim.
   const r=measure(n);
   if(r&&r.width*r.height>=10000){
    if(atTop&&r.visible){
     test('perf-img-viewport-lazy',loading==='lazy',n,u,fields(['Rendered box',Math.round(r.width)+' × '+Math.round(r.height)+' CSS px']));
     test('perf-img-viewport-low',priority==='low',n,u);
    }
    if(r.far)test('perf-img-offscreen-eager',loading!=='lazy'&&priority!=='high',n,u);
    const nw=positive(n.naturalWidth,100000),nh=positive(n.naturalHeight,100000);
    if(n.complete===true&&nw&&nh&&u&&/\.(?:png|jpe?g|gif|webp|avif|bmp)$/.test(u.pathname.toLowerCase())&&!has(n,'srcset')&&tag(n.parentElement)!=='picture'){
     const ratio=(nw*nh)/(r.width*r.height*dpr*dpr);
     test('perf-img-oversized',nw>=800&&nh>=300&&ratio>=4,n,u,fields(['Intrinsic size',nw+' × '+nh+' px'],['Rendered box',Math.round(r.width)+' × '+Math.round(r.height)+' CSS px'],['Pixel area ratio',Math.round(ratio*10)/10+'×'],['Device pixel ratio',dpr]));
    }
   }
  }
  if(native&&t==='iframe'){
   const u=url(attr(n,'src',8192));remember(u,n);frames++;frameNode=frameNode||n;
   const r=measure(n);
   if(r?.far)test('perf-frame-offscreen-eager',loading!=='lazy',n,u);
   test('perf-frame-size',!!u&&(!has(n,'width')||!has(n,'height')),n,u);
  }
  if(native&&['video','audio'].includes(t)){
   const u=url(n.currentSrc)||url(attr(n,'src',8192));remember(u,n);
   const preload=attr(n,'preload').toLowerCase();const r=t==='video'?measure(n):null;
   test('perf-media-autoplay',has(n,'autoplay'),n,u);
   test('perf-media-preload',preload==='auto'&&(t==='audio'||r?.far===true)&&!has(n,'autoplay'),n,u);
   if(t==='video')test('perf-video-size',!has(n,'width')||!has(n,'height'),n,u);
  }
  if(native&&t==='script'){
   const u=url(attr(n,'src',8192)),kind=attr(n,'type').toLowerCase();
   const classic=!kind||['text/javascript','application/javascript','text/ecmascript','application/ecmascript'].includes(kind);
   if(u&&(classic||kind==='module')){
    remember(u,n);scriptCount++;scriptNode=scriptNode||n;
    duplicate('perf-script-duplicate',seenScript,kind==='module'?'module:'+u.href:'classic:'+u.href,n,u);
    let p=n.parentElement,inHead=false;for(let i=0;p&&i<12;i++,p=p.parentElement)if(tag(p)==='head'){inHead=true;break;}
    test('perf-script-head-sync',classic&&inHead&&!has(n,'async')&&!has(n,'defer')&&!has(n,'nomodule'),n,u);
   }
  }
  if(native&&t==='link'){
   const rel=tokens(n,'rel'),u=url(attr(n,'href',8192)),as=attr(n,'as').toLowerCase();
   if(rel.includes('stylesheet')&&u){styles++;styleNode=styleNode||n;remember(u,n);duplicate('perf-style-duplicate',seenStyle,u.href+'|'+attr(n,'media').toLowerCase(),n,u);}
   if(rel.includes('preload')&&u){
    preloads++;preloadNode=preloadNode||n;
    test('perf-preload-as',!as||!['audio','document','embed','fetch','font','image','object','script','style','track','video','worker'].includes(as),n,u);
    if(as==='font')test('perf-preload-font-cors',!has(n,'crossorigin')||attr(n,'crossorigin').toLowerCase()==='use-credentials',n,u);
    duplicate('perf-preload-duplicate',seenPreload,u.href+'|'+as+'|'+attr(n,'media')+'|'+attr(n,'crossorigin')+'|'+attr(n,'imagesrcset',8192)+'|'+attr(n,'imagesizes',8192),n,u);
   }
   if(rel.includes('preconnect')&&u){preconnects++;preconnectNode=preconnectNode||n;}
  }
  n=selected?null:walker.nextNode();
 }
 const partial=!!n;
 if(!selected){
  // Page budgets are review thresholds on known lower bounds, not web standards.
  const budget=(id,count,min,node,unit)=>test(id,count>min,node,null,fields([unit,count],['Review threshold',min]));
  budget('perf-dom-size',nodeCount,1500,root,'Observed elements');
  budget('perf-dom-depth',depthMax,32,deepNode,'Observed depth');
  budget('perf-dom-children',wideMax,60,wideNode,'Direct children');
  budget('perf-priority-many',high,2,highNode,'High priority images');
  budget('perf-preload-many',preloads,8,preloadNode,'Preload links');
  budget('perf-preconnect-many',preconnects,6,preconnectNode,'Preconnect links');
  budget('perf-frame-many',frames,5,frameNode,'Observed frames');
  budget('perf-scripts-many',scriptCount,30,scriptNode,'External script tags');
  budget('perf-styles-many',styles,20,styleNode,'Stylesheet links');
  if(nav){
   const navTest=(id,v,min,f=fields(['Duration',ms(v)]))=>test(id,v===null?null:v>min,null,page,f,'Navigation');
   navTest('perf-nav-ttfb',nav.ttfb,800,fields(['TTFB',ms(nav.ttfb)],['Request wait',ms(nav.wait)],['DNS duration',ms(nav.dns)],['Connection duration',ms(nav.connect)],['Redirect duration',ms(nav.redirect)]));
   navTest('perf-nav-redirect',nav.redirectCount,1,fields(['Redirect count',nav.redirectCount],['Redirect duration',ms(nav.redirect)]));
   navTest('perf-nav-dns',nav.dns,200);
   navTest('perf-nav-connect',nav.connect,300);
   navTest('perf-nav-download',nav.download,700);
   navTest('perf-nav-dom-interactive',nav.interactive,2500);
   navTest('perf-nav-dcl-delay',nav.dclDelay,500);
   navTest('perf-nav-load',nav.load,5000);
   test('perf-nav-html-size',nav.html===null?null:nav.html>200*1024,null,page,fields(['Encoded body',kib(nav.html)]),'Navigation');
   test('perf-nav-uncompressed',nav.html===null||nav.decoded===null||!nav.transfer||nav.transfer<=300?null:nav.html>=32*1024&&nav.html/nav.decoded>=0.95,null,page,fields(['Encoded body',kib(nav.html)],['Decoded body',kib(nav.decoded)]),'Navigation');
  }
  for(const r of res){
   const target=partial?null:byUrl.get(r.u.href)||null;
   const f=fields(['Resource type',r.kind],['Reported transfer',kib(r.bytes)],['Encoded body',kib(r.encoded)],['Duration',ms(r.duration)],['Request wait',ms(r.wait)],['Download duration',ms(r.download)],['Render blocking',r.blocking===null?null:r.blocking?'Reported blocking':'Reported non-blocking']);
   test('large-resource',r.bytes===null?null:r.bytes>=256*1024,target,r.u,f,r.kind);
   test('slow-resource',r.duration===null?null:r.duration>=1000,target,r.u,f,r.kind);
   test('perf-resource-blocking',r.blocking===null||r.duration===null?null:r.blocking&&r.duration>=100,target,r.u,f,r.kind);
   test('perf-resource-uncompressed',!['JavaScript','CSS'].includes(r.kind)||r.encoded===null||r.decoded===null||!r.bytes||r.bytes<=300?null:r.encoded>=32*1024&&r.encoded/r.decoded>=0.95,target,r.u,f.concat(fields(['Decoded body',kib(r.decoded)])),r.kind);
   test('perf-resource-error',r.status===null?null:r.status>=400,target,r.u,fields(['Response status',r.status],['Resource type',r.kind]),r.kind);
  }
  for(const {row:r,count} of repeats.values())test('perf-resource-repeat',count>1,partial?null:byUrl.get(r.u.href)||null,r.u,fields(['Observed transfers',count],['Resource type',r.kind]),r.kind);
  for(const [id,kind,min] of [['perf-js-budget','JavaScript',500],['perf-css-budget','CSS',200],['perf-image-budget','Image',1024],['perf-font-budget','Font',200],['perf-media-budget','Media',2048]]){
   const size=totals.get(kind)||0;
   test(id,transferKnown?size>=min*1024:null,null,null,fields(['Resource type',kind],['Known transfer total',kib(size)],['Review threshold',min+' KiB']),kind);
  }
  test('perf-total-budget',transferKnown?knownTransfer>=2*1024*1024:null,null,null,fields(['Known transfer total',kib(knownTransfer)],['Entries with sizes',transferKnown]),'Resource sample');
  test('perf-request-budget',bufferCount===null?null:res.length>100,null,null,fields(['Observed entries',res.length]),'Resource sample');
  test('perf-origins-budget',bufferCount===null?null:origins.size>10,null,null,fields(['Observed origins',origins.size]),'Resource sample');
  const http1=res.filter(r=>r.protocol==='HTTP/1.1'&&r.bytes>300);
  test('perf-http1-review',http1.length>10,null,null,fields(['HTTP/1.1 entries',http1.length]),'Resource sample');
 }
 return {version:1,supported:true,nodeCount,partial,rectCandidates,rectChecked,rectLimited,resourceCount:bufferCount,resourcesChecked:res.length,resourceLimited,transferKnown,bodyKnown,blockingKnown,knownTransfer,navAvailable:!!nav,counts,samples,checked:[...checked]};
}
