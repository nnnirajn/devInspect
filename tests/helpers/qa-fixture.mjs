// Deterministic, browser-like test double. Not a browser or a layout engine.
import {performance as clock} from 'node:perf_hooks';
export function qaFixture({size=351,bad=true,transfer=0,entriesCount=47,realClock=false,missingMeta=true}={}){
 const page='https://example.test/project',nodes=[],ids=new Map(),entries=[];
 const calls={sensitive:0,network:0,mutations:0,style:0,rect:0};
 const forbid=key=>()=>{calls[key]++;throw Error('Forbidden scan operation: '+key);};
 const document={title:'A representative project page',baseURI:page,compatMode:'CSS1Compat',doctype:{name:'html'},characterSet:'UTF-8',
  createTreeWalker(root){let i=nodes.indexOf(root);return {get currentNode(){return nodes[i]},nextNode(){return nodes[++i]||null;}};},
  getElementById:id=>ids.get(id)||null,getElementsByName:()=>[],createElement:forbid('mutations'),write:forbid('mutations')};
 Object.defineProperty(document,'cookie',{get:forbid('sensitive')});
 const append=(p,n)=>{if(!p)return;n.parentElement=p;if(p.lastChild)p.lastChild.nextSibling=n;else p.firstChild=n;p.lastChild=n;
  if(n.nodeType===1){n.previousElementSibling=p.lastElementChild||null;if(p.lastElementChild)p.lastElementChild.nextElementSibling=n;else p.firstElementChild=n;p.lastElementChild=n;p.childElementCount++;}};
 function node(t,a={},p=null,content='',props={}){
  const n={nodeType:1,localName:t,ownerDocument:document,isConnected:true,firstChild:null,nextSibling:null,parentElement:null,previousElementSibling:null,firstElementChild:null,childElementCount:0,labels:[],tabIndex:['button','input','select','textarea','a'].includes(t)?0:-1,
   getAttribute(k){if(k==='value'||k==='nonce'||k==='srcdoc'||k.startsWith('on'))return forbid('sensitive')();return Object.hasOwn(a,k)?a[k]:null;},hasAttribute:k=>Object.hasOwn(a,k),getAttributeNames:()=>Object.keys(a),
   getRootNode:()=>document,getBoundingClientRect(){calls.rect++;return {top:20,left:0,width:200,height:100};},
   setAttribute:forbid('mutations'),removeAttribute:forbid('mutations'),appendChild:forbid('mutations'),remove:forbid('mutations'),focus:forbid('mutations'),scrollIntoView:forbid('mutations'),
   get value(){return forbid('sensitive')();},...props};
  append(p,n);nodes.push(n);if(a.id&&!ids.has(a.id))ids.set(a.id,n);
  if(content)append(n,{nodeType:3,nodeValue:content,nextSibling:null});return n;
 }
 const html=node('html',{lang:'en'}),head=node('head',{},html);document.documentElement=html;document.head=head;
 node('title',{},head,document.title);node('meta',{charset:'utf-8'},head);
 node('meta',{name:'viewport',content:'width=device-width,initial-scale=1'},head);
 if(!missingMeta)node('meta',{name:'description',content:bad?'':'A representative page description with meaningful context for users.'},head);
 node('link',{rel:'canonical',href:page},head);
 for(let i=0;i<7;i++)node('script',{src:'https://assets.test/wp-content/plugins/sample/file'+i+'.js?token=private',...(bad?{}:{defer:''})},head);
 for(let i=0;i<65&&bad;i++)node('meta',{name:'other-'+i,content:'x'},head);
 const body=node('body',{},html);document.body=body;
 const main=node('main',{},body);node('h1',{},main,'A project gallery');
 const form=node('form',{action:bad?'https://forms.test/post':'/post',method:'post'},main,'',{action:bad?'https://forms.test/post':'https://example.test/post'});
 node('input',bad?{type:'text'}:{type:'text','aria-label':'Name'},form);
 let group=main;
 for(let i=nodes.length;nodes.length<size;i++){
  if(i%12===0){group=node('section',{},main);continue;}
  if(i%7===0)node('img',{src:'/wp-content/uploads/photo'+i+'.jpg',...(bad?{}:{alt:'Project detail',width:'200',height:'100'})},group,'',{complete:true,currentSrc:'https://example.test/wp-content/uploads/photo'+i+'.jpg',naturalWidth:bad?1400:200,naturalHeight:bad?700:100});
  else if(i%9===0)node('a',{href:'/contact'},group,bad?'':'Contact the team');
  else if(i%3===0)node('p',{},group,'Representative page copy');
  else node('div',{},group);
 }
 for(let i=0;i<entriesCount;i++)entries.push({name:'https://assets.test/wp-content/plugins/sample/file'+i+'.js?token=private',initiatorType:'script',transferSize:transfer,encodedBodySize:10000,decodedBodySize:15000,duration:40+i,nextHopProtocol:'http/1.1',renderBlockingStatus:'non-blocking'});
 const performance={now:()=>realClock?clock.now():0,timeOrigin:1,getEntriesByType:k=>k==='resource'?entries:k==='navigation'?[{startTime:0,responseStart:245,domContentLoadedEventEnd:441,loadEventEnd:645}]:[],clearResourceTimings:forbid('mutations'),setResourceTimingBufferSize:forbid('mutations')};
 const context={document,location:new URL(page),URL,performance,innerWidth:900,innerHeight:800,devicePixelRatio:1,scrollY:0,scrollX:0,
  fetch:forbid('network'),XMLHttpRequest:forbid('network'),PerformanceObserver:forbid('mutations'),
  getComputedStyle(n){calls.style++;return {display:'block',visibility:'visible',opacity:'1',backgroundColor:n===body?'rgb(255, 255, 255)':'rgba(0, 0, 0, 0)',backgroundImage:'none',color:'rgb(0, 0, 0)',fontSize:'16px',fontWeight:'400',filter:'none',mixBlendMode:'normal'};}};
 return {context,nodes,calls,entries};
}
