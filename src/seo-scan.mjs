// Authored, bounded SEO observation pass. Read-only rendered main document.
// No fetch, crawling, page changes, form values, cookies, storage or headers.
// Inline JSON-LD is parsed locally; its source and property values are never returned.
export function scanSEO(selected=null){
 const MAX=4000,MS=140,SAMPLE=12,JSON_CHARS=131072,JSON_BLOCKS=16;
 const start=performance.now(),counts=Object.create(null),samples=Object.create(null),checked=new Set(),seen=new Map();
 const short=(v,n=1000)=>typeof v==='string'?v.slice(0,n):'';
 const tag=n=>short(n?.localName,40).toLowerCase();
 const attr=(n,k,limit=1000)=>short(n?.getAttribute?.(k),limit).trim();
 const has=(n,k)=>n?.hasAttribute?.(k)===true;
 const tokens=(n,k)=>attr(n,k).toLowerCase().split(/\s+/).filter(Boolean);
 const toUrl=v=>{if(typeof v!=='string'||!v.trim()||v.length>8192)return null;try{return new URL(v,document.baseURI);}catch{return null;}};
 const http=u=>!!u&&['http:','https:'].includes(u.protocol)&&!u.username&&!u.password;
 const absolute=v=>/^https?:\/\//i.test(v);
 const clean=u=>http(u)?short(u.origin+u.pathname,500):'';
 const page=toUrl(location.href);
 if(!http(page)||!document.documentElement||selected&&selected.ownerDocument!==document)return {version:1,supported:false};
 const selector=n=>{
  const parts=[];let p=n;for(let d=0;p&&d<12;d++,p=p.parentElement){const t=tag(p);if(!/^[a-z][a-z0-9-]*$/.test(t))return '';let i=1,s=p.previousElementSibling;while(s&&i<128){i++;s=s.previousElementSibling;}if(s)return '';parts.unshift(t+':nth-child('+i+')');}
  const value=parts.join(' > ');return p||value.length>500?'':value;
 };
 const test=(id,n,bad,fields=[],url=null)=>{
  if(bad===null||bad===undefined)return;checked.add(id);if(!bad||!n)return;
  if(!seen.has(id))seen.set(id,new Set());const nodes=seen.get(id);if(nodes.has(n))return;nodes.add(n);
  counts[id]=(counts[id]||0)+1;if(!samples[id])samples[id]=[];
  if(samples[id].length<SAMPLE)samples[id].push({selector:selector(n),tag:tag(n),url:clean(url),fields});
 };
 // Text quality hints are intentionally narrow. Never send text, attribute values
 // other than fixed labels/numeric observations, or a query/fragment to the panel.
 const directText=n=>{let out='';for(let c=n?.firstChild,i=0;c&&i<24&&out.length<180;c=c.nextSibling,i++)if(c.nodeType===3)out+=' '+short(c.nodeValue,180);return out.trim().replace(/\s+/g,' ');};
 const ancestor=(n,predicate)=>{let p=n?.parentElement;for(let i=0;p&&i<40;i++,p=p.parentElement)if(predicate(p))return p;return null;};
 const htmlElement=n=>!n.namespaceURI||n.namespaceURI==='http://www.w3.org/1999/xhtml';
 const inHead=n=>!!ancestor(n,p=>tag(p)==='head');
 const samePage=u=>http(u)&&u.origin===page.origin&&u.pathname===page.pathname&&u.search===page.search;
 const head=document.head||document.documentElement,root=document.documentElement;
 const titleNodes=[],descriptions=[],canonicals=[],validCanonicals=[],robotNodes=[],hreflangs=[],social=new Map(),viewports=[],bases=[],h1s=[],linkedIds=[];
 let count=0,jsonBlocks=0,jsonChars=0,jsonParsed=0,schemaLimited=false,typedNodes=0,schemaChecks=0,links=0,headLimited=false;
 const headLimit=(array,n)=>{if(array.length>=100){headLimited=true;return false;}array.push(n);return true;};
 const keyFor=(n,k)=>attr(n,k).toLowerCase();
 const jsonRequirements={
  Product:['name','offers|review|aggregateRating'],
  BreadcrumbList:['itemListElement'],
  VideoObject:['name','thumbnailUrl','uploadDate'],
  Event:['name','startDate','location'],
  Recipe:['name','image'],
  LocalBusiness:['name','address'],
  WebSite:['name','url'],
  Article:['headline'],
  NewsArticle:['headline'],
  BlogPosting:['headline'],
  FAQPage:['mainEntity']
 };
 const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 const hasProperty=(o,key)=>Object.hasOwn(o,key)&&o[key]!==null&&o[key]!==''&&(!Array.isArray(o[key])||o[key].length>0);
 const schemaType=t=>typeof t==='string'&&t.length<=100?t.replace(/^https?:\/\/schema\.org\//i,'').replace(/^schema:/,''):'';
 const schemaContext=c=>typeof c==='string'?/^https?:\/\/schema\.org\/?$/i.test(c):Array.isArray(c)?c.slice(0,8).some(x=>typeof x==='string'&&/^https?:\/\/schema\.org\/?$/i.test(x)):obj(c)&&typeof c['@vocab']==='string'&&/^https?:\/\/schema\.org\/?$/i.test(c['@vocab']);
 function jsonld(n){
  jsonBlocks++;
  if(jsonBlocks>JSON_BLOCKS||jsonChars>=JSON_CHARS){schemaLimited=true;return;}
  if(has(n,'src')){test('jsonld-external',n,true);return;}
  // Read inline text nodes only, with a strict total character allowance.
  let data='',c=n.firstChild,visited=0;
  while(c&&visited++<32){
   if(c.nodeType===3||c.nodeType===4){const value=c.nodeValue;if(typeof value!=='string'||value.length>JSON_CHARS-jsonChars-data.length){schemaLimited=true;return;}data+=value;}
   c=c.nextSibling;
  }
  if(c){schemaLimited=true;return;}
  jsonChars+=data.length;test('jsonld-empty',n,!data.trim());if(!data.trim())return;
  let parsed;try{parsed=JSON.parse(data);}catch{test('jsonld-invalid',n,true);return;}
  jsonParsed++;test('jsonld-invalid',n,false);
  const top=Array.isArray(parsed)?parsed:[parsed];
  const shape=top.length>0&&top.every(obj);
  test('jsonld-shape',n,!shape);if(!shape)return;
  // A top-level @context may be inherited by nodes. Custom aliases or remote
  // contexts cannot be resolved without network access. Only supported plain
  // schema.org and fully-qualified types receive property-presence hints.
  const missingContext=top.some(x=>!Object.hasOwn(x,'@context')&&!Object.hasOwn(x,'@id')&&(x['@type']||x['@graph']));
  test('jsonld-context-review',n,missingContext);
  const queue=top.slice(0,64).map(o=>({o,depth:0,schema:schemaContext(o['@context'])}));
  if(top.length>64)schemaLimited=true;
  let typed=0,inspected=0,truncated=false;const missing=new Map();
  while(queue.length&&inspected<200&&performance.now()-start<MS){
   const entry=queue.shift(),o=entry.o;inspected++;if(!obj(o))continue;
   const context=Object.hasOwn(o,'@context')?schemaContext(o['@context']):entry.schema;
   const types=Array.isArray(o['@type'])?o['@type'].slice(0,12):[o['@type']];
   for(const raw of types){
    if(typeof raw!=='string'||!raw.trim())continue;typed++;typedNodes++;
    const type=schemaType(raw);
    if(!Object.hasOwn(jsonRequirements,type)||!context&&!/^https?:\/\/schema\.org\//i.test(raw))continue;
    schemaChecks++;const absent=jsonRequirements[type].filter(keys=>!keys.split('|').some(k=>hasProperty(o,k)));
    if(absent.length&&missing.size<8)missing.set(type,absent.join(', '));
   }
   // Only bounded nested local objects, never follow remote references.
   if(entry.depth>=7){if(Object.values(o).some(v=>v&&typeof v==='object'))truncated=true;continue;}
   const keys=Object.keys(o);
   if(keys.length>64)truncated=true;
   for(const k of keys.slice(0,64)){
    if(k==='@context')continue;const value=o[k];
    const add=v=>{if(queue.length>=200){truncated=true;return;}if(obj(v))queue.push({o:v,depth:entry.depth+1,schema:context});};
    if(Array.isArray(value)){if(value.length>32)truncated=true;for(const v of value.slice(0,32))add(v);}
    else add(value);
   }
  }
  if(queue.length||truncated)schemaLimited=true;
  if(!queue.length&&!truncated)test('jsonld-type-review',n,!typed);
  if(missing.size)test('jsonld-properties-review',n,true,[['Schema properties',Array.from(missing).map(([t,v])=>t+': '+v).join(' · ').slice(0,350)]]);
 }
 const mainWalker=selected?null:document.createTreeWalker(root,1);
 let n=selected||mainWalker.currentNode;
 while(n&&count<MAX&&performance.now()-start<MS){
  count++;const t=tag(n),headNode=inHead(n),html=htmlElement(n);
  if(t==='title'&&html){
   const value=short(n.textContent??directText(n),1000).trim();
   if(headNode)headLimit(titleNodes,n);else test('title-outside-head',n,true);
   if(headNode)test('document-title',n,!value);
   if(value)test('title-length-review',n,value.length<12||value.length>70,[['Characters',String(value.length)]]);
  }
  if(t==='meta'&&html){
   const name=keyFor(n,'name'),property=keyFor(n,'property'),content=attr(n,'content',3000);
   if(name==='description'){
    if(headNode)headLimit(descriptions,{n,content});else test('description-outside-head',n,true);
    if(headNode)test('meta-description',n,!content);
    if(content)test('description-length-review',n,content.length<50||content.length>180,[['Characters',String(content.length)]]);
   }
   if(['robots','googlebot','googlebot-news','bingbot'].includes(name)){
    const d=content.toLowerCase().replace(/\bnone\b/g,'noindex,nofollow').split(/[,\s]+/).filter(Boolean);
    headLimit(robotNodes,{n,name,d});
    test('noindex',n,d.includes('noindex'));
    test('robots-nofollow',n,d.includes('nofollow'));
    test('robots-snippet-restrictions',n,d.includes('nosnippet')||d.includes('noimageindex')||/max-snippet\s*:\s*0(?:\b|$)/i.test(content));
   }
   if(name==='viewport'){headLimit(viewports,n);test('viewport-width-review',n,!/\bwidth\s*=\s*device-width\b/i.test(content));}
   if(keyFor(n,'http-equiv')==='refresh')test('meta-refresh',n,true);
   const socialKey=/^og:/.test(property)?property:/^og:/.test(name)||/^twitter:/.test(name)?name:/^twitter:/.test(property)?property:'';
   if(socialKey){
    if(social.size<60||social.has(socialKey)){if(!social.has(socialKey))social.set(socialKey,[]);headLimit(social.get(socialKey),{n,content});}
    else headLimited=true;
    if(['og:title','og:description','og:image','og:url','og:type','twitter:card','twitter:title','twitter:description','twitter:image'].includes(socialKey))test('social-meta-empty',n,!content);
    if(['og:image','og:url','og:image:url','og:image:secure_url','twitter:image'].includes(socialKey)&&content)test('social-url-review',n,!http(toUrl(content))||!absolute(content),[],toUrl(content));
    if(socialKey==='twitter:card'&&content)test('twitter-card-review',n,!['summary','summary_large_image','app','player'].includes(content.toLowerCase()));
   }
  }
  if(t==='link'&&html){
   const rel=tokens(n,'rel'),href=attr(n,'href',8192),url=toUrl(href);
   if(rel.includes('canonical')){
    if(headNode)headLimit(canonicals,{n,url});else test('canonical-outside-head',n,true);
    test('canonical-invalid',n,!http(url));
    if(http(url)){
     if(headNode)headLimit(validCanonicals,{n,url});
     test('canonical-relative',n,!absolute(href),[],url);
     test('canonical-fragment',n,!!url.hash,[],url);
     test('canonical-other-url',n,url.origin===page.origin&&!samePage(url),[],url);
     test('canonical-cross-origin',n,url.origin!==page.origin,[],url);
     test('canonical-http',n,page.protocol==='https:'&&url.protocol==='http:',[],url);
    }
   }
   if(rel.includes('alternate')&&has(n,'hreflang')){
    const lang=keyFor(n,'hreflang');headLimit(hreflangs,{n,lang,url,headNode});
    test('hreflang-format',n,lang!=='x-default'&&!/^[a-z]{2}(?:-[a-z]{4})?(?:-[a-z]{2})?$/i.test(lang));
    test('hreflang-url',n,!http(url)||!absolute(href)||!!url?.hash,[],url);
    test('hreflang-outside-head',n,!headNode);
   }
  }
  if(t==='base'&&html){headLimit(bases,n);if(has(n,'href')){const u=toUrl(attr(n,'href',8192));test('base-url-review',n,!http(u)||u.origin!==page.origin,[],u);}}
  if(t==='h1'&&html)headLimit(h1s,n);
  if(t==='a'&&html){
   const href=attr(n,'href',8192),url=toUrl(href),rel=tokens(n,'rel'),txt=directText(n);
   const hint=has(n,'onclick')||has(n,'data-href')||has(n,'routerlink')||keyFor(n,'role')==='link';
   if(has(n,'href')||hint){
    links++;
    test('link-crawlability',n,!has(n,'href')&&hint||has(n,'href')&&(!href||/^javascript:/i.test(href)||/^#\s*$/.test(href)||!url),[],url);
    if(http(url)){
     test('link-internal-http',n,page.protocol==='https:'&&url.protocol==='http:'&&url.hostname===page.hostname,[],url);
     test('link-internal-nofollow',n,url.origin===page.origin&&rel.includes('nofollow'),[],url);
     let tracking=false;try{if(url.origin===page.origin)tracking=['utm_source','utm_medium','utm_campaign','utm_term','utm_content','gclid','fbclid'].some(k=>url.searchParams.has(k));}catch{}
     test('link-internal-tracking',n,tracking,[],url);
     if(samePage(url)&&url.hash&&!url.hash.includes(':~:text=')&&url.hash!=='#top'){
      let target='';try{target=decodeURIComponent(url.hash.slice(1));}catch{}
      if(target&&typeof document.getElementById==='function'){
       let exists=!!document.getElementById(target),certain=true;
       if(!exists){try{const byName=document.getElementsByName(target);if(byName.length>100)certain=false;else for(let i=0;i<byName.length;i++)if(tag(byName[i])==='a'){exists=true;break;}}catch{certain=false;}}
       if(certain)test('link-fragment-missing',n,!exists,[],url);
      }
     }
     if(txt&&!attr(n,'aria-label')&&!attr(n,'aria-labelledby'))test('link-generic-text',n,/^(click here|read more|learn more|more|here|link|details|view more|continue)$/i.test(txt),[],url);
    }
   }
  }
  if(keyFor(n,'role')==='link'&&t!=='a')test('link-role-crawlability',n,true);
  if(t==='img'&&has(n,'alt')){
   const alt=attr(n,'alt');if(alt)test('image-alt-quality-review',n,/^(image|photo|picture|graphic|img|untitled)(?:\s*\d+)?$/i.test(alt)||/\.(?:jpg|jpeg|png|webp|gif|svg|avif)$/i.test(alt));
  }
  if(t==='script'&&keyFor(n,'type')==='application/ld+json')jsonld(n);
  if(has(n,'itemtype')){
   const types=attr(n,'itemtype').split(/\s+/).filter(Boolean);
   test('microdata-itemtype',n,!has(n,'itemscope')||types.length===0||types.some(v=>!absolute(v)||!http(toUrl(v))));
  }
  if(has(n,'itemprop')&&!has(n,'itemscope'))test('microdata-orphan-review',n,!ancestor(n,p=>has(p,'itemscope')));
  if(has(n,'itemref')&&typeof document.getElementById==='function')test('microdata-itemref',n,attr(n,'itemref').split(/\s+/).filter(Boolean).slice(0,32).some(id=>!document.getElementById(id)));
  if(has(n,'itemscope'))test('microdata-type-review',n,!attr(n,'itemtype')&&!ancestor(n,p=>has(p,'itemscope')));
  n=selected?null:mainWalker.nextNode();
 }
 let partial=!!n||headLimited;
 if(!selected){
  // Global absence checks must never turn partial inspection into a finding.
  if(!partial){
   test('document-title',titleNodes[0]||head,!short(document.title,1000).trim());
   test('meta-description',descriptions[0]?.n||head,!descriptions.some(x=>x.content));
   test('canonical-missing',head,!canonicals.length);
   test('h1-missing',root,!h1s.length);
   test('viewport-missing',head,!viewports.length);
   if(!social.size)test('social-preview-review',head,true);
  }
  const ck=new Set(validCanonicals.map(x=>x.url.href));
  for(const [id,arr] of [['title-multiple',titleNodes],['description-multiple',descriptions.map(x=>x.n)],['canonical-multiple',canonicals.map(x=>x.n)],['h1-multiple',h1s],['viewport-multiple',viewports],['base-multiple',bases]])if(arr.length>1&&(id!=='canonical-multiple'||ck.size<=1))for(const elem of arr)test(id,elem,true);
  if(ck.size>1)for(const x of validCanonicals)test('canonical-conflicting',x.n,true,[],x.url);
  // General robots rules combine with supported agent-specific rules; nofollow/noindex may be intentional.
  const general=robotNodes.filter(x=>x.name==='robots');
  for(const x of robotNodes){
   const effective=[...general,...robotNodes.filter(y=>y.name===x.name)].flatMap(y=>y.d);
   const d=new Set(effective);
   test('robots-conflicting',x.n,d.has('noindex')&&(d.has('index')||d.has('all'))||d.has('nofollow')&&(d.has('follow')||d.has('all')));
  }
  if(robotNodes.some(x=>x.d.includes('noindex'))&&validCanonicals.some(x=>!samePage(x.url)))for(const x of validCanonicals)test('canonical-noindex-review',x.n,true,[],x.url);
  const byLang=new Map();for(const x of hreflangs){if(http(x.url)){if(!byLang.has(x.lang))byLang.set(x.lang,new Set());byLang.get(x.lang).add(x.url.href);}}
  for(const x of hreflangs)test('hreflang-conflicting',x.n,(byLang.get(x.lang)?.size||0)>1,[],x.url);
  if(!partial&&hreflangs.length)test('hreflang-self-review',hreflangs[0].n,!hreflangs.some(x=>x.lang!=='x-default'&&samePage(x.url)));
  if(social.size){
   const val=k=>social.get(k)?.some(x=>x.content);
   const og=[...social.keys()].some(k=>k.startsWith('og:')),tw=[...social.keys()].some(k=>k.startsWith('twitter:'));
   if(!partial&&og){
    const missing=['og:title','og:description','og:image','og:url','og:type'].filter(k=>!val(k));
    const node=[...social.values()][0][0].n;test('og-incomplete',node,!!missing.length,[['Review properties',missing.join(', ')]]);
    if(val('og:image'))test('og-image-alt-review',social.get('og:image')[0].n,!val('og:image:alt'));
   }
   if(!partial&&tw){
    const missing=['twitter:card',...(!val('twitter:title')&&!val('og:title')?['title']:[]),...(!val('twitter:description')&&!val('og:description')?['description']:[]),...(!val('twitter:image')&&!val('og:image')?['image']:[])].filter(k=>k!=='twitter:card'||!val(k));
    test('twitter-incomplete',social.get('twitter:card')?.[0]?.n||[...social.values()][0][0].n,!!missing.length,[['Review properties',missing.join(', ')]]);
   }
   for(const key of ['og:title','og:description','og:url','og:type','twitter:card','twitter:title','twitter:description']){
    const entries=social.get(key)||[];if(new Set(entries.map(e=>e.content)).size>1)for(const e of entries)test('social-conflict',e.n,true,[['Review properties',key]]);
   }
   if(ck.size===1&&validCanonicals.length)for(const entry of social.get('og:url')||[]){const u=toUrl(entry.content);if(http(u))test('og-canonical-review',entry.n,u.href!==validCanonicals[0].url.href,[],u);}
  }
 }
 return {version:1,supported:true,nodeCount:count,partial,schemaLimited,jsonBlocks,jsonParsed,schemaChecks,typedNodes,links,checked:[...checked],counts,samples};
}
