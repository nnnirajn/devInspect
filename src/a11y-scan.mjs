// Fixed authored read-only program, serialized into the inspected-window eval.
// No event dispatch, page changes, observers, fetches, form values or storage.
// Main document only; selected mode checks one element and relevant ancestors.
export function scanAccessibility(selected=null){
 const MAX=4000, STRUCTURE_MS=150, STYLE_MS=80, STYLE_MAX=180, RECT_MAX=60, SAMPLE_MAX=12;
 const started=performance.now(),counts=Object.create(null),samples=Object.create(null),checked=new Set();
 const text=(v,n=500)=>typeof v==='string'?v.slice(0,n):'';
 const tag=n=>text(n?.localName,40).toLowerCase();
 const attr=(n,k)=>text(n?.getAttribute?.(k),1000).trim();
 const has=(n,k)=>n?.hasAttribute?.(k)===true;
 const tokens=(n,k)=>attr(n,k).split(/\s+/).filter(Boolean).slice(0,32);
 const nativeControl=n=>['button','select','textarea','input'].includes(tag(n))&&(tag(n)!=='input'||attr(n,'type').toLowerCase()!=='hidden');
 const link=n=>['a','area'].includes(tag(n))&&has(n,'href');
 const nativeInteractive=n=>nativeControl(n)||link(n)||tag(n)==='summary';
 const role=n=>tokens(n,'role')[0]?.toLowerCase()||'';
 const interactiveRoles=new Set('button link checkbox radio switch slider spinbutton textbox searchbox combobox menuitem menuitemcheckbox menuitemradio tab option scrollbar treeitem'.split(' '));
 const abstractRoles=new Set('command composite input landmark range roletype section sectionhead select structure widget window'.split(' '));
 const validRoles=new Set(('alert alertdialog application article banner blockquote button caption cell checkbox code columnheader combobox command comment complementary contentinfo definition deletion dialog directory document emphasis feed figure form generic graphics-document graphics-object graphics-symbol grid gridcell group heading img insertion link list listbox listitem log main marquee math menu menubar menuitem menuitemcheckbox menuitemradio meter navigation none note option paragraph presentation progressbar radio radiogroup region row rowgroup rowheader scrollbar search searchbox section sectionhead separator slider spinbutton status strong subscript suggestion superscript switch tab table tablist tabpanel term textbox time timer toolbar tooltip tree treegrid treeitem associationlist associationlistitemkey associationlistitemvalue doc-abstract doc-acknowledgments doc-afterword doc-appendix doc-backlink doc-biblioentry doc-bibliography doc-biblioref doc-chapter doc-colophon doc-conclusion doc-cover doc-credit doc-credits doc-dedication doc-endnote doc-endnotes doc-epigraph doc-epilogue doc-errata doc-example doc-footnote doc-foreword doc-glossary doc-glossref doc-index doc-introduction doc-noteref doc-notice doc-pagebreak doc-pagelist doc-part doc-preface doc-prologue doc-pullquote doc-qna doc-quote doc-section doc-subtitle doc-tip doc-toc').split(' '));
 const selector=n=>{
  const parts=[];let p=n;
  for(let d=0;p&&d<12;d++,p=p.parentElement){
   const t=tag(p);if(!/^[a-z][a-z0-9-]*$/.test(t))return '';
   let i=1,s=p.previousElementSibling;while(s&&i<128){i++;s=s.previousElementSibling;}
   if(s)return '';parts.unshift(t+':nth-child('+i+')');
  }
  const path=parts.join(' > ');return p||path.length>500?'':path;
 };
 const hit=(id,n,fields=[])=>{
  counts[id]=(counts[id]||0)+1;if(!samples[id])samples[id]=[];
  if(n&&samples[id].length<SAMPLE_MAX)samples[id].push({selector:selector(n),tag:tag(n),fields});
 };
 const test=(id,n,bad,fields=[])=>{if(bad===null||bad===undefined)return;checked.add(id);if(bad)hit(id,n,fields);};
 const ancestor=(n,predicate,include=true)=>{let p=include?n:n?.parentElement;for(let i=0;p&&i<40;i++,p=p.parentElement)if(predicate(p))return p;return null;};
 const disabled=n=>n?.disabled===true||attr(n,'aria-disabled').toLowerCase()==='true'||(nativeControl(n)&&!!ancestor(n,p=>tag(p)==='fieldset'&&p.disabled===true,false));
 const hidden=n=>!!ancestor(n,p=>p.hidden===true||has(p,'hidden')||has(p,'inert')||attr(p,'aria-hidden').toLowerCase()==='true');
 const unavailable=n=>!!ancestor(n,p=>p.hidden===true||has(p,'hidden')||has(p,'inert'));
 const potentialFocus=n=>!disabled(n)&&!unavailable(n)&&(Number(n?.tabIndex)>=0||nativeInteractive(n)&&!has(n,'tabindex')||has(n,'contenteditable')&&attr(n,'contenteditable')!=='false');
 const getId=id=>{try{return document.getElementById(id);}catch{return null;}};
 // Inspect only bounded text/name hints; never return text content or read control values.
 const contentHint=(n,includeRoot=true,allowHidden=false)=>{
  if(!n)return false;const queue=includeRoot?[n]:[];let truncated=false;
  const addChildren=p=>{let c=p.firstChild;for(let i=0;c&&i<24;i++,c=c.nextSibling)queue.push(c);if(c)truncated=true;};
  if(!includeRoot)addChildren(n);
  let k=0;
  while(queue.length&&k++<80){const p=queue.shift();
   if(p.nodeType===3){if(text(p.nodeValue,300).trim())return true;continue;}
   if(p.nodeType!==1||['script','style','template','noscript'].includes(tag(p))||!allowHidden&&(p.hidden===true||attr(p,'aria-hidden')==='true'))continue;
   if(attr(p,'aria-label')||tag(p)==='img'&&attr(p,'alt')||tag(p)==='area'&&attr(p,'alt'))return true;
   addChildren(p);
  }
  // Uninspected content is not evidence of a missing name.
  return truncated||queue.length>0;
 };
 const descendantHint=(root,predicate)=>{
  const queue=[];let truncated=false;const addChildren=n=>{let c=n.firstChild;for(let i=0;c&&i<24;i++,c=c.nextSibling)if(c.nodeType===1)queue.push(c);if(c)truncated=true;};
  addChildren(root);let visited=0;while(queue.length&&visited++<100){const c=queue.shift();if(predicate(c))return true;addChildren(c);}
  return truncated||queue.length?null:false;
 };
 const references=n=>tokens(n,'aria-labelledby').some(id=>{
  const ref=getId(id);return !!ref&&(attr(ref,'aria-label')||attr(ref,'alt')||attr(ref,'title')||contentHint(ref,true,true));
 });
 const labelHint=n=>{try{const labels=n.labels;for(let i=0;i<Math.min(labels?.length||0,10);i++)if(contentHint(labels[i])||attr(labels[i],'aria-label'))return true;}catch{}return false;};
 const directText=n=>{let out='';for(let c=n.firstChild,i=0;c&&i<12&&out.length<120;c=c.nextSibling,i++)if(c.nodeType===3)out+=' '+text(c.nodeValue,120-out.length);return out.trim().replace(/\s+/g,' ').toLowerCase();};
 const nameHint=(n,fromContent=false)=>!!(references(n)||attr(n,'aria-label')||attr(n,'title')||labelHint(n)||fromContent&&contentHint(n,false));
 const invalidLang=value=>{if(!value)return false;try{return Intl.getCanonicalLocales(value).length!==1;}catch{return true;}};
 const integer=v=>/^[+-]?\d+$/.test(v)&&Number.isFinite(Number(v));
 const number=v=>v!==''&&Number.isFinite(Number(v));
 const bools=['aria-hidden','aria-disabled','aria-expanded','aria-selected','aria-required','aria-readonly','aria-modal','aria-multiline','aria-multiselectable','aria-atomic','aria-busy'];
 const knownAria=new Set(('activedescendant atomic autocomplete braillelabel brailleroledescription busy checked colcount colindex colindextext colspan controls current describedby description details disabled dropeffect errormessage expanded flowto grabbed haspopup hidden invalid keyshortcuts label labelledby level live modal multiline multiselectable orientation owns placeholder posinset pressed readonly relevant required roledescription rowcount rowindex rowindextext rowspan selected setsize sort valuemax valuemin valuenow valuetext').split(' ').map(k=>'aria-'+k));
 const refAttrs=['aria-labelledby','aria-describedby','aria-controls','aria-owns','aria-activedescendant','aria-details','aria-errormessage','aria-flowto'];
 const idCounts=new Map(),refNodes=[],styleCandidates=[];let nodeCount=0,lastHeading=0,mains=[],navs=[],partial=false;
 const mainRoot=document.documentElement;
 if(!mainRoot||selected&&selected.ownerDocument!==document)return {version:1,supported:false};
 const walker=selected?null:document.createTreeWalker(mainRoot,1);
 let n=selected||walker.currentNode;
 while(n&&nodeCount<MAX&&performance.now()-started<STRUCTURE_MS){
  nodeCount++;const t=tag(n),r=role(n),isHidden=hidden(n),isDisabled=disabled(n);
  const knownId=attr(n,'id');if(knownId&&!selected)idCounts.set(knownId,(idCounts.get(knownId)||0)+1);
  const namedAttr=has(n,'aria-labelledby')||has(n,'aria-label');
  if(t==='html')test('html-lang',n,!attr(n,'lang'));
  if(has(n,'lang')&&attr(n,'lang'))test('lang-invalid',n,invalidLang(attr(n,'lang')));
  if(has(n,'role'))test('role-invalid',n,!tokens(n,'role').some(x=>validRoles.has(x.toLowerCase())&&!abstractRoles.has(x.toLowerCase())));
  try{const attrs=n.getAttributeNames?.();if(Array.isArray(attrs)&&attrs.length<=100)test('aria-unknown',n,attrs.some(k=>k.startsWith('aria-')&&!knownAria.has(k)));}catch{}
  const badRefs=refAttrs.some(k=>has(n,k)&&tokens(n,k).some(id=>!getId(id)));
  if(refAttrs.some(k=>has(n,k)))test('aria-reference',n,badRefs);
  if(has(n,'aria-labelledby'))test('aria-label-empty-reference',n,!references(n));
  if(has(n,'aria-label')&&namedAttr)test('aria-label-empty',n,!attr(n,'aria-label')&&!references(n));
  let refs=[];for(const k of refAttrs)refs.push(...tokens(n,k));
  if(refs.length&&!selected)refNodes.push({n,refs});
  const invalidAria=bools.some(k=>has(n,k)&&!['true','false','undefined'].includes(attr(n,k).toLowerCase()))
   ||['aria-checked','aria-pressed'].some(k=>has(n,k)&&!['true','false','mixed','undefined'].includes(attr(n,k).toLowerCase()))
   ||has(n,'aria-live')&&!['off','polite','assertive'].includes(attr(n,'aria-live').toLowerCase())
   ||has(n,'aria-haspopup')&&!['false','true','menu','listbox','tree','grid','dialog'].includes(attr(n,'aria-haspopup').toLowerCase())
   ||has(n,'aria-sort')&&!['none','ascending','descending','other'].includes(attr(n,'aria-sort').toLowerCase());
  if(bools.some(k=>has(n,k))||['aria-checked','aria-pressed','aria-live','aria-haspopup','aria-sort'].some(k=>has(n,k)))test('aria-value',n,invalidAria);
  const level=attr(n,'aria-level'),min=attr(n,'aria-valuemin'),max=attr(n,'aria-valuemax'),now=attr(n,'aria-valuenow');
  if(['aria-level','aria-valuemin','aria-valuemax','aria-valuenow'].some(k=>has(n,k)))test('aria-range',n,has(n,'aria-level')&&(!integer(level)||Number(level)<1)||[['aria-valuemin',min],['aria-valuemax',max],['aria-valuenow',now]].some(([k,v])=>has(n,k)&&!number(v))||number(min)&&number(max)&&Number(min)>Number(max)||number(now)&&(number(min)&&Number(now)<Number(min)||number(max)&&Number(now)>Number(max)));
  if(!isHidden){
   if(t==='img')test('image-alt',n,!has(n,'alt'));
   if(t==='area'&&link(n))test('area-alt',n,!attr(n,'alt')&&!nameHint(n));
   if(t==='input'&&attr(n,'type').toLowerCase()==='image')test('input-image-alt',n,!attr(n,'alt')&&!nameHint(n));
   if(t==='iframe'||t==='frame')test('iframe-name',n,!nameHint(n));
   if((r==='img'&&t!=='img')||t==='svg'&&r==='graphics-document')test('graphic-name',n,!nameHint(n,true));
   if(nativeControl(n)&&!isDisabled){
    const type=attr(n,'type').toLowerCase();
    if(['input','select','textarea'].includes(t)&&!['hidden','submit','reset','button','image'].includes(type))test('label',n,!nameHint(n));
    if(t==='button'||t==='input'&&type==='button')test('button-name',n,!nameHint(n,t==='button')&&(t==='button'||!has(n,'value'))); // no input value read
   }
   if(link(n)&&t==='a')test('link-name',n,!nameHint(n,true));
   if(interactiveRoles.has(r)&&!nativeInteractive(n)&&!isDisabled){
    test('custom-control-name',n,!nameHint(n,true));
    test('custom-control-focus',n,!has(n,'tabindex')&&!has(n,'contenteditable')&&Number(n.tabIndex)<0);
   }
   if(nativeInteractive(n)||interactiveRoles.has(r)){
    const visibleLabel=directText(n),ariaLabel=attr(n,'aria-label').toLowerCase().replace(/\s+/g,' ');
    if(visibleLabel&&ariaLabel&&!references(n))test('label-in-name-review',n,!ariaLabel.includes(visibleLabel));
   }
   if(['dialog','alertdialog','radiogroup','listbox','meter','progressbar','region'].includes(r)||t==='dialog'&&n.open===true)
    test('named-widget-review',n,!nameHint(n));
   const expected={list:['listitem'],listbox:['option'],tablist:['tab'],menu:['menuitem','menuitemcheckbox','menuitemradio'],menubar:['menuitem','menuitemcheckbox','menuitemradio'],radiogroup:['radio'],tree:['treeitem']};
   if(Object.hasOwn(expected,r)&&!has(n,'aria-owns')){
    const child=descendantHint(n,p=>expected[r].includes(role(p))||r==='list'&&tag(p)==='li'||r==='listbox'&&tag(p)==='option');
    test('aria-children-review',n,child===null?null:!child);
   }
   if(t==='fieldset'){
    const group=descendantHint(n,p=>tag(p)==='input'&&['radio','checkbox'].includes(attr(p,'type')));
    if(group){const legend=descendantHint(n,p=>tag(p)==='legend'&&contentHint(p));test('fieldset-legend-review',n,legend===null?null:!legend&&!nameHint(n));}
   }
   if(has(n,'onclick')&&!nativeInteractive(n)&&!interactiveRoles.has(r))test('click-keyboard',n,!has(n,'tabindex'));
   if(['checkbox','radio','switch','menuitemcheckbox','menuitemradio'].includes(r)&&!nativeControl(n))test('aria-required-state',n,!has(n,'aria-checked'));
   if(['slider','scrollbar'].includes(r)&&!nativeControl(n))test('aria-required-state',n,!has(n,'aria-valuenow'));
   if(r==='combobox'&&!nativeControl(n))test('aria-required-state',n,!has(n,'aria-expanded')||attr(n,'aria-expanded')==='true'&&!attr(n,'aria-controls'));
   if(['tab','option','menuitem','menuitemcheckbox','menuitemradio'].includes(r)&&!nativeInteractive(n)){
    const allowed=r==='tab'?['tablist']:r==='option'?['listbox','combobox']:['menu','menubar'];
    test('aria-parent-review',n,!ancestor(n,p=>allowed.includes(role(p)),false));
   }
   if(r==='heading'&&!/^h[1-6]$/.test(t))test('aria-heading-level',n,!level);
   if(nativeInteractive(n)&&['none','presentation'].includes(r))test('presentational-control',n,true);
   if(/^h[1-6]$/.test(t)||r==='heading'){
    const l=/^h[1-6]$/.test(t)?Number(t[1]):integer(level)?Number(level):0;
    test('heading-empty',n,!nameHint(n,true));
    if(l&&!selected){test('heading-order',n,!!lastHeading&&l>lastHeading+1);lastHeading=l;}
   }
   if(!selected&&(t==='main'||r==='main'))mains.push(n);
   if(!selected&&(t==='nav'||r==='navigation'))navs.push(n);
   if(t==='label'&&has(n,'for')){
    const target=getId(attr(n,'for'));
    test('label-target',n,!target||!['button','input','meter','output','progress','select','textarea'].includes(tag(target))&&!tag(target).includes('-')||tag(target)==='input'&&attr(target,'type')==='hidden');
    if(!selected&&attr(n,'for'))refNodes.push({n,refs:[attr(n,'for')]});
   }
   if(t==='th'&&has(n,'scope'))test('table-scope',n,!['row','col','rowgroup','colgroup'].includes(attr(n,'scope').toLowerCase()));
   if((t==='td'||t==='th')&&has(n,'headers'))test('table-headers',n,tokens(n,'headers').some(id=>{const target=getId(id);return !target||tag(target)!=='th'||ancestor(n,p=>tag(p)==='table')!==ancestor(target,p=>tag(p)==='table');}));
   if(t==='table'&&!['presentation','none'].includes(r)){
    const hasHeader=descendantHint(n,p=>tag(p)==='th'||['columnheader','rowheader'].includes(role(p)));
    test('table-header-review',n,hasHeader===null?null:!hasHeader);
   }
   if(nativeInteractive(n)||interactiveRoles.has(r))test('nested-interactive',n,!!ancestor(n,p=>tag(p)==='button'||link(p)||role(p)==='button'||role(p)==='link',false));
   if(t==='video'){const captions=descendantHint(n,p=>tag(p)==='track'&&['captions','subtitles'].includes(attr(p,'kind').toLowerCase()));test('video-caption-review',n,captions===null?null:!captions);}
   if(['audio','video'].includes(t)&&has(n,'autoplay'))test('media-autoplay',n,!has(n,'muted')&&n.muted!==true);
   if(['marquee','blink'].includes(t))test('motion-markup',n,true);
  }
  if(has(n,'tabindex'))test('positive-tab',n,Number(n.tabIndex)>0&&!unavailable(n));
  if(potentialFocus(n))test('hidden-focus',n,!!ancestor(n,p=>attr(p,'aria-hidden').toLowerCase()==='true'));
  if(t==='meta'&&attr(n,'name').toLowerCase()==='viewport'){
   const content=attr(n,'content').toLowerCase();const scale=content.match(/maximum-scale\s*=\s*([0-9.]+)/);
   test('viewport-zoom',n,/user-scalable\s*=\s*(no|0)(?:\s|,|;|$)/.test(content)||!!scale&&Number(scale[1])<2);
  }
  if(!isHidden&&!isDisabled&&!['head','html','script','style','meta','link','title','template','noscript'].includes(t)){
   let direct=false;for(let c=n.firstChild,i=0;c&&i<24;c=c.nextSibling,i++)if(c.nodeType===3&&text(c.nodeValue,300).trim()){direct=true;break;}
   if(direct||nativeInteractive(n)||interactiveRoles.has(r))styleCandidates.push({n,direct,target:(nativeControl(n)||interactiveRoles.has(r))&&t!=='input'||t==='input'&&['button','submit','reset','checkbox','radio','image'].includes(attr(n,'type'))});
  }
  if(selected){n=null;}else n=walker.nextNode();
 }
 partial=!!n;
 if(!selected){
  // Missing/duplicate landmark checks only on sufficiently complete traversal.
  if(!partial)test('main-missing',mainRoot,!mains.length);
  for(const main of mains)test('main-multiple',main,mains.length>1);
  if(navs.length>1)for(const nav of navs)test('navigation-name-review',nav,!nameHint(nav));
  for(const ref of refNodes){
   if(performance.now()-started>=STRUCTURE_MS){partial=true;break;}
   test('referenced-id-duplicate',ref.n,ref.refs.some(id=>(idCounts.get(id)||0)>1));
  }
 }
 // Bounded second pass, only candidate elements. Computed style may trigger style
 // or layout work. Do not focus, scroll, emulate, change the viewport or mutate DOM.
 const styledAt=performance.now(),cache=new WeakMap();let styleChecked=0,rectChecked=0,unknown=0,styleLimited=false;
 const style=n=>{if(cache.has(n))return cache.get(n);const s=getComputedStyle(n);cache.set(n,s);return s;};
 const rgba=v=>{
  const m=String(v).match(/^rgba?\(\s*(\d+(?:\.\d+)?)\s*[, ]\s*(\d+(?:\.\d+)?)\s*[, ]\s*(\d+(?:\.\d+)?)(?:\s*[,/]\s*(\d+(?:\.\d+)?))?\s*\)$/i);
  if(!m)return null;const c=m.slice(1,4).map(Number),a=m[4]===undefined?1:Number(m[4]);return c.every(x=>x>=0&&x<=255)&&a>=0&&a<=1?{rgb:c,a}:null;
 };
 const luminance=c=>c.map(v=>{const x=v/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;}).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
 const visual=n=>{
  let bg=null,visible=true,complex=false,p=n;
  for(let i=0;p&&i<24;i++,p=p.parentElement){
   if(performance.now()-styledAt>=STYLE_MS){complex=true;break;}
   const s=style(p);
   if(s.display==='none'||s.visibility==='hidden'||s.visibility==='collapse'||Number(s.opacity)===0){visible=false;break;}
   if(s.opacity&&Number(s.opacity)!==1||s.filter&&s.filter!=='none'||s.mixBlendMode&&s.mixBlendMode!=='normal'||s.backdropFilter&&s.backdropFilter!=='none')complex=true;
   if(!bg){if(s.backgroundImage&&s.backgroundImage!=='none')complex=true;const c=rgba(s.backgroundColor);if(c?.a===1)bg=c.rgb;else if(!c||c.a>0)complex=true;}
  }
  if(p)complex=true;return {visible,complex,bg};
 };
 for(const c of styleCandidates){
  if(styleChecked>=STYLE_MAX||performance.now()-styledAt>=STYLE_MS){styleLimited=true;break;}
  try{
   const s=style(c.n);styleChecked++;const v=visual(c.n);if(!v.visible)continue;
   if(c.direct){
    const fg=rgba(s.color),font=parseFloat(s.fontSize),weight=parseFloat(s.fontWeight);
    if(!v.complex&&v.bg&&fg?.a===1&&Number.isFinite(font)&&Number.isFinite(weight)){
     const l1=luminance(fg.rgb),l2=luminance(v.bg),ratio=(Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05),required=font>=24||font>=18.6666667&&weight>=700?3:4.5;
     test('color-contrast',c.n,ratio<required,[['Estimated ratio',ratio.toFixed(2)+':1'],['Text target',required+':1']]);
    }else unknown++;
   }
   if(c.target&&rectChecked<RECT_MAX&&performance.now()-styledAt<STYLE_MS){
    rectChecked++;const r=c.n.getBoundingClientRect();
    if(r.width>0&&r.height>0&&Number.isFinite(r.width)&&Number.isFinite(r.height))test('target-size-review',c.n,r.width<24||r.height<24,[['Measured box',Math.round(r.width*10)/10+' × '+Math.round(r.height*10)/10+' CSS px']]);
   }else if(c.target)styleLimited=true;
  }catch{unknown++;styleLimited=true;}
 }
 return {version:1,supported:true,nodeCount,partial,styleCandidates:styleCandidates.length,styleChecked,styleLimited,rectChecked,unknown,checked:[...checked],counts,samples};
}
