import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
class MockNode {
 constructor(tag=''){this.tag=tag;this.textContent='';this.children=[];this.listeners={};this.value='';this.hidden=false;this.disabled=false;this.attributes={};this.files=[];}
 append(...children){for(const child of children){if(child.parent)child.parent.children=child.parent.children.filter(x=>x!==child);child.parent=this;this.children.push(child);}}
 replaceChildren(...children){for(const child of this.children)child.parent=null;this.children=[];this.append(...children);}
 addEventListener(type,handler){this.listeners[type]=handler;}
 setAttribute(k,v){this.attributes[k]=v;}
 async fire(event,args){await this.listeners[event]?.(args);}
 focus(){this.focused=true;}
 get allText(){return [this.textContent,...this.children.map(c=>c.allText)].join(' ');}
}
test('panel flow via mocked DOM and DevTools bridge',async()=>{
 const html=readFileSync(new URL('../panel/panel.html',import.meta.url),'utf8');
 const nodes=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new MockNode()]));
 nodes.filter.value='All';nodes.priority.value='All';nodes['report-choice'].value='before';nodes['report-choice'].options=[new MockNode(),new MockNode()];
 const sample={page:{title:'Example',url:'https://example.com/path?secret=1'},element:{tag:'img',selector:'img:nth-child(1)',epoch:1,id:'hero',altPresent:false,widthAttr:false,heightAttr:false,imageBroken:true,width:320,height:180}};
 let nav,liveCalls=0;const live={version:1,supported:true,page:{url:'https://example.com/path',title:'Example',queryFree:true,epoch:1234},stats:{nodes:12,h1:1,descriptions:1,descriptionNonempty:1,canonical:1},counts:{'image-alt':1,'image-size':1},samples:{'image-alt':[{tag:'img',selector:'img:nth-child(1)'}],'image-size':[{tag:'img',selector:'img:nth-child(1)'}]},partial:false,titlePresent:true,accessibility:{version:1,supported:true,nodeCount:12,partial:false,styleCandidates:4,styleChecked:3,styleLimited:true,rectChecked:2,unknown:1,checked:['image-alt','color-contrast'],counts:{'image-alt':1,'color-contrast':1},samples:{'image-alt':[{tag:'img',selector:'img:nth-child(1)'}],'color-contrast':[{tag:'p',selector:'main > p',fields:[['Estimated ratio','2.80:1'],['Text target','4.5:1']]}]}},resources:[{url:'https://cdn.example.com/wp-content/plugins/forms-pro/main.js?private=1',kind:'script',bytes:400000,ms:1100}],resourceCount:1};
 live.seo={version:1,supported:true,nodeCount:12,partial:false,schemaLimited:false,jsonBlocks:1,jsonParsed:1,checked:['canonical-relative'],counts:{'canonical-relative':1},samples:{'canonical-relative':[{tag:'link',selector:'head > link',url:'https://example.com/path'}]}};
 live.performanceAudit={version:1,supported:true,nodeCount:12,partial:false,rectCandidates:2,rectChecked:2,rectLimited:false,resourceCount:1,resourcesChecked:1,resourceLimited:false,transferKnown:1,bodyKnown:0,blockingKnown:0,knownTransfer:400000,navAvailable:true,checked:['perf-img-oversized'],counts:{'perf-img-oversized':1},samples:{'perf-img-oversized':[{tag:'img',selector:'img:nth-child(1)',url:'https://example.com/hero.jpg',fields:[['Intrinsic size','1800 × 900 px'],['Rendered box','200 × 100 CSS px']]}]}};
 live.integrityAudit={version:1,supported:true,nodeCount:12,partial:false,attributeLimited:false,cspCount:1,cspParsed:1,externalAssets:1,formCount:1,frames:0,idCount:4,checked:['sec-csp-meta-unsupported','tech-duplicate-id'],counts:{'sec-csp-meta-unsupported':1,'tech-duplicate-id':2},samples:{'sec-csp-meta-unsupported':[{tag:'meta',selector:'head > meta',fields:[['Directive','frame-ancestors']]}],'tech-duplicate-id':[{tag:'div',selector:'main > div:nth-child(1)'},{tag:'div',selector:'main > div:nth-child(2)'}]}};
 globalThis.document={getElementById:id=>nodes[id],createElement:tag=>new MockNode(tag),documentElement:new MockNode()};
 globalThis.chrome={devtools:{inspectedWindow:{eval:(expression,cb)=>cb(expression.includes('collectLivePage')?(liveCalls++,live):expression.includes('inspect(nodes[0])')?{status:'located'}:expression.includes('collectSelection')?sample:sample.page)},network:{onNavigated:{addListener:fn=>nav=fn}}}};
 await import('../panel/panel.js');nodes['theme-choice'].value='dark';await nodes['theme-choice'].fire('change');assert.equal(document.documentElement.attributes['data-theme'],'dark');
 assert.equal(nodes['page-url'].textContent,'https://example.com/path');
 assert.equal(nodes['filter-controls'].hidden,true);
 // Keyboard tab navigation changes only the visible workspace, never runs a scan.
 let prevented=false;const key=k=>({key:k,preventDefault(){prevented=true;}});
 await nodes['element-tab'].fire('keydown',key('ArrowRight'));
 assert.ok(prevented);assert.equal(nodes['report-tab'].attributes['aria-selected'],'true');assert.equal(nodes['report-tab'].attributes.tabindex,'0');assert.equal(nodes['element-tab'].attributes.tabindex,'-1');assert.ok(nodes['report-tab'].focused);assert.equal(nodes['report-view'].hidden,false);
 await nodes['report-tab'].fire('keydown',key('End'));assert.equal(nodes['live-tab'].attributes['aria-selected'],'true');assert.equal(liveCalls,0);
 await nodes['live-tab'].fire('keydown',key('ArrowRight'));assert.equal(nodes['element-tab'].attributes['aria-selected'],'true');
 await nodes['element-tab'].fire('keydown',key('ArrowLeft'));assert.equal(nodes['live-tab'].attributes['aria-selected'],'true');
 await nodes['live-tab'].fire('keydown',key('Home'));assert.equal(nodes['element-tab'].attributes['aria-selected'],'true');assert.equal(liveCalls,0);
 await nodes.analyze.fire('click');assert.match(nodes.findings.allText,/Image has no alt attribute/);
 assert.equal(nodes['fix-panel'].hidden,false);assert.match(nodes['fix-content'].allText,/Copy fix code/);assert.match(nodes['fix-content'].allText,/Implementation checklist/);
 sample.element.altPresent=true;await nodes.analyze.fire('click');assert.match(nodes.comparison.allText,/Condition no longer detected/);
 await nodes['report-tab'].fire('click');
 const json={lighthouseVersion:'13.0.1',categories:{performance:{auditRefs:[{id:'largest-contentful-paint'}]}},audits:{'largest-contentful-paint':{title:'Largest Contentful Paint',score:.2,displayValue:'4.2 s',details:{type:'table',items:[{url:'https://example.com/image.jpg?token=secret',node:{selector:'main > img'},wastedBytes:1000000}]}}}};
 nodes['report-file'].files=[{size:500,text:async()=>JSON.stringify(json)}];await nodes['report-file'].fire('change');assert.match(nodes.findings.allText,/Largest Contentful Paint/);assert.match(nodes.findings.allText,/Inspect the LCP element/);
 const find=(node,name)=>node.className===name?node:node.children.map(c=>find(c,name)).find(Boolean);const details=find(nodes.findings,'evidence-section');assert.ok(details);assert.match(nodes.findings.allText,/image.jpg/);assert.match(nodes.findings.allText,/Suggested solution/);assert.match(nodes.findings.allText,/Copy selector/);assert.match(nodes.findings.allText,/Fix guide & code/);details.open=true;await details.fire('toggle');assert.match(nodes.findings.allText,/https:\/\/example.com\/image.jpg/);assert.doesNotMatch(nodes.findings.allText,/token=secret/);
 const improved=structuredClone(json);improved.audits['largest-contentful-paint'].score=1; nodes['after-file'].files=[{size:500,text:async()=>JSON.stringify(improved)}];await nodes['after-file'].fire('change');assert.equal(nodes['report-comparison'].hidden,false);assert.match(nodes['comparison-status'].textContent,/Comparison limited/);assert.match(nodes['report-changes'].allText,/Not comparable/);await nodes['clear-after'].fire('click');
 nodes['report-file'].files=[{size:5,text:async()=>'{bad'}];await nodes['report-file'].fire('change');assert.match(nodes['report-info'].textContent,/Could not import/);
 await nodes['clear-report'].fire('click');assert.match(nodes['report-info'].textContent,/No imported report/);
 const demo=readFileSync(new URL('../examples/synthetic-before.json',import.meta.url),'utf8');nodes['report-file'].files=[{size:demo.length,text:async()=>demo}];await nodes['report-file'].fire('change');assert.equal(nodes['deep-panel'],undefined);assert.equal(nodes['deep-content'],undefined);assert.match(nodes.findings.allText,/Suggested solution/);assert.match(nodes.findings.allText,/Locate in Elements/);assert.match(nodes.findings.allText,/Largest available reported phase/);const locateNode=(node,pred)=>pred(node)?node:node.children.map(c=>locateNode(c,pred)).find(Boolean);
 const findDisclosure=(root,prefix)=>locateNode(root,n=>n.tag==='details'&&n.children.some(c=>c.tag==='summary'&&c.textContent.startsWith(prefix)));
 const lcpDetails=findDisclosure(nodes.findings,'LCP timing & related evidence');assert.ok(lcpDetails);lcpDetails.open=true;await lcpDetails.fire('toggle');assert.match(lcpDetails.allText,/Resource load duration/);assert.match(lcpDetails.allText,/2\.40 s/);
 const checks=findDisclosure(lcpDetails,'Resource discovery checks');checks.open=true;await checks.fire('toggle');assert.match(checks.allText,/Priority hint applied/);
 const related=findDisclosure(lcpDetails,'Related resource evidence');related.open=true;await related.fire('toggle');assert.match(related.allText,/hero.webp/);assert.ok(find(related,'secondary locate-button'));
 const optional=findDisclosure(nodes['additional-evidence'],'Additional metric evidence');assert.ok(optional);optional.open=true;await optional.fire('toggle');assert.match(optional.allText,/Good/);assert.match(optional.allText,/not a failure/);
 const clsTargets=findDisclosure(optional,'Reported elements');clsTargets.open=true;await clsTargets.fire('toggle');assert.ok(find(clsTargets,'secondary locate-button'));
 const findFixBtn=(n)=>locateNode(n,x=>x.textContent==='Fix guide & code');
 await findFixBtn(nodes.findings).fire('click');assert.equal(nodes['fix-panel'].hidden,true);
 let inline=find(nodes.findings,'inline-fix');assert.equal(inline.hidden,false);assert.match(inline.allText,/Reduce verified image transfer size/);
 const locator=find(nodes.findings,'secondary locate-button');assert.ok(locator);await locator.fire('click');assert.match(nodes.status.textContent,/Element selected/);
 const stackChoice=find(inline,'inline-stack-choice');stackChoice.value='WordPress / PHP';await stackChoice.fire('change');assert.match(inline.allText,/wp_get_attachment_image/);
 const check=locateNode(inline,n=>n.type==='checkbox');check.checked=true;await check.fire('change');assert.match(inline.allText,/1 \/ 5 checklist/);
 const copyButton=locateNode(inline,n=>n.textContent==='Copy fix code');
 let copied='';const navigatorDescriptor=Object.getOwnPropertyDescriptor(globalThis,'navigator');
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:{clipboard:{writeText:async value=>{copied=value;}}}});
 try {await copyButton.fire('click');assert.match(copied,/wp_get_attachment_image/);assert.match(inline.allText,/Code example copied/);}
 finally {if(navigatorDescriptor)Object.defineProperty(globalThis,'navigator',navigatorDescriptor);else delete globalThis.navigator;}
 const afterDemo=readFileSync(new URL('../examples/synthetic-after.json',import.meta.url),'utf8');nodes['after-file'].files=[{size:afterDemo.length,text:async()=>afterDemo}];await nodes['after-file'].fire('change');
 inline=find(nodes.findings,'inline-fix');assert.equal(nodes['report-choice'].value,'before');assert.equal(inline.hidden,false);assert.match(inline.allText,/No longer flagged in the comparable run/);assert.match(inline.allText,/1 \/ 5 checklist/);assert.match(inline.allText,/wp_get_attachment_image/);
 nodes['report-choice'].value='after';await nodes['report-choice'].fire('change');assert.doesNotMatch(nodes.findings.allText,/Largest Contentful Paint/);
 nodes['report-choice'].value='before';await nodes['report-choice'].fire('change');
 await nodes['clear-after'].fire('click');assert.match(find(nodes.findings,'inline-fix').allText,/Awaiting after-fix report/);
 await nodes['live-tab'].fire('click');assert.equal(liveCalls,0);assert.equal(nodes['live-output'].hidden,true);
 live.scanTiming={totalMs:52,baseMs:4,accessibilityMs:16,seoMs:10,performanceMs:12,integrityMs:8};
 await nodes['scan-live'].fire('click');assert.equal(liveCalls,1);
 assert.equal(nodes['scan-duration'].textContent,'52 ms');assert.equal(nodes['scan-elements'].textContent,'12');assert.equal(nodes['scan-traversal'].textContent,'Complete');assert.equal(nodes['live-inventory'].open,false);assert.equal(nodes['filter-controls'].hidden,false);
 const allTile=nodes['live-modules'].children[0],seoTile=nodes['live-modules'].children[1];assert.equal(allTile.attributes['aria-pressed'],'true');
 await seoTile.fire('click');assert.equal(nodes.filter.value,'SEO');assert.equal(seoTile.attributes['aria-pressed'],'true');assert.equal(allTile.attributes['aria-pressed'],'false');assert.ok(nodes['investigation-title'].focused);assert.match(nodes['filter-result'].textContent,/Showing/);assert.equal(nodes['reset-filters'].hidden,false);
 nodes.priority.value='High';await nodes.priority.fire('change');
 await nodes['reset-filters'].fire('click');assert.equal(nodes.filter.value,'All');assert.equal(nodes.priority.value,'All');assert.equal(nodes['reset-filters'].hidden,true);assert.equal(allTile.attributes['aria-pressed'],'true');assert.ok(nodes.filter.focused);
assert.equal(nodes['live-output'].hidden,false);assert.match(nodes.findings.allText,/Images missing alt attributes/);assert.equal(nodes['investigation-title'].textContent,'Problems & solutions');assert.match(nodes.findings.allText,/Suggested solution/);assert.match(nodes.findings.allText,/Locate in Elements/);assert.match(nodes.findings.allText,/Fix guide & code/);assert.match(nodes.findings.allText,/Potential low text contrast/);assert.match(nodes.findings.allText,/2.80:1/);assert.match(nodes['scan-details-copy'].textContent,/visual sample limited/);assert.match(nodes.summary.textContent,/limited coverage/);assert.equal(nodes['a11y-review'].hidden,false);const manual=findDisclosure(nodes['a11y-review'],'Accessibility manual verification');manual.open=true;await manual.fire('toggle');assert.match(manual.allText,/Keyboard and focus/);assert.match(manual.allText,/3 \/ 4 style candidates sampled/);assert.doesNotMatch(nodes.findings.allText,/private=1/);assert.match(nodes['live-summary'].allText,/JSON-LD scripts/);assert.match(nodes['fix-content'].allText,/Live observation|Large observed|Copy fix code|Potential/);
 nodes.filter.value='SEO';await nodes.filter.fire('change');assert.match(nodes.findings.allText,/Relative canonical URL/);assert.match(nodes.findings.allText,/Images missing alt attributes/);assert.doesNotMatch(nodes.findings.allText,/Potential low text contrast/);assert.equal(nodes['seo-review'].hidden,false);const seoManual=findDisclosure(nodes['seo-review'],'SEO manual verification');seoManual.open=true;await seoManual.fire('toggle');assert.match(seoManual.allText,/Indexing and crawl access/);
 nodes.filter.value='Performance';await nodes.filter.fire('change');assert.match(nodes.findings.allText,/Image may be much larger/);assert.match(nodes.findings.allText,/1800 × 900 px/);assert.match(nodes.findings.allText,/Locate in Elements/);assert.match(nodes.findings.allText,/Fix guide & code/);assert.doesNotMatch(nodes.findings.allText,/Potential low text contrast/);assert.equal(nodes['performance-review'].hidden,false);const perfManual=findDisclosure(nodes['performance-review'],'Performance manual verification');perfManual.open=true;await perfManual.fire('toggle');assert.match(perfManual.allText,/Core Web Vitals/);assert.match(perfManual.allText,/1 resource timing entries examined/);
 nodes.filter.value='Security';await nodes.filter.fire('change');assert.match(nodes.findings.allText,/CSP meta contains unsupported directives/);assert.match(nodes.findings.allText,/Locate in Elements/);assert.match(nodes.findings.allText,/Fix guide & code/);assert.doesNotMatch(nodes.findings.allText,/Duplicate element IDs/);assert.equal(nodes['security-review'].hidden,false);const secManual=findDisclosure(nodes['security-review'],'Security manual verification');secManual.open=true;await secManual.fire('toggle');assert.match(secManual.allText,/HTTP headers not inspected/);
 nodes.filter.value='Technical';await nodes.filter.fire('change');assert.match(nodes.findings.allText,/Duplicate element IDs/);assert.match(nodes.findings.allText,/CSP meta contains unsupported directives/);assert.doesNotMatch(nodes.findings.allText,/Images missing alt attributes/);assert.equal(nodes['technical-review'].hidden,false);const techManual=findDisclosure(nodes['technical-review'],'Technical manual verification');techManual.open=true;await techManual.fire('toggle');assert.match(techManual.allText,/Source validity and page states/);
 nodes.filter.value='Accessibility';await nodes.filter.fire('change');assert.match(nodes.findings.allText,/Images missing alt attributes/);assert.doesNotMatch(nodes.findings.allText,/Large observed resource transfers/);await findFixBtn(nodes.findings).fire('click');assert.equal(nodes['fix-choice'].value,'image-alt');assert.match(nodes['fix-content'].allText,/Images missing alt attributes/);assert.ok(nodes['fix-title'].focused);nodes['investigation-title'].focused=false;await nodes['back-to-findings'].fire('click');assert.ok(nodes['investigation-title'].focused);
 assert.equal(nodes['live-resources'],undefined);assert.doesNotMatch(html,/Coverage and limitations|Available resource and navigation measurements/);
 assert.equal(nodes['advanced-tab'],undefined);assert.equal(nodes['advanced-view'],undefined);assert.equal(nodes['advanced-source'],undefined);
 // Related selector evidence appears inside the existing accessibility card.
 let relatedLive=findDisclosure(nodes.findings,'Related findings');assert.ok(relatedLive);relatedLive.open=true;await relatedLive.fire('toggle');
 assert.match(relatedLive.allText,/Same observed selector/);assert.match(relatedLive.allText,/Images without valid dimension attributes/);assert.ok(find(relatedLive,'secondary locate-button'));
 nodes.filter.value='All';await nodes.filter.fire('change');
 const cards=nodes.findings.children.filter(n=>n.tag==='article');const titles=cards.map(n=>n.children.find(c=>c.tag==='h3')?.textContent);
 assert.equal(new Set(titles).size,titles.length);assert.equal(titles.length,Number(nodes.summary.textContent.match(/^\d+/)[0]));assert.ok(titles.includes('Large observed resource transfers'));
 assert.doesNotMatch(nodes.findings.allText,/Largest Contentful Paint/);
 const perf=cards.find(n=>n.allText.includes('Large observed resource transfers'));
 const owns=findDisclosure(perf,'Resource ownership clues');owns.open=true;await owns.fire('toggle');assert.match(owns.allText,/Plugin path: forms-pro/);
 const pageResources=findDisclosure(nodes.findings,'Page-wide resource clues');assert.ok(pageResources);pageResources.open=true;await pageResources.fire('toggle');assert.match(pageResources.allText,/External origin/);assert.match(pageResources.allText,/WordPress path clues/);assert.match(pageResources.allText,/forms-pro/);assert.doesNotMatch(pageResources.allText,/private=1/);
 const resourceRelated=findDisclosure(perf,'Related findings');resourceRelated.open=true;await resourceRelated.fire('toggle');assert.match(resourceRelated.allText,/Shared resource path/);assert.doesNotMatch(resourceRelated.allText,/Locate in Elements/);
 assert.equal(nodes['live-clues'].hidden,true);assert.equal(liveCalls,1);
 assert.equal(nodes['export-panel'].hidden,false);nodes['export-evidence'].checked=true;
 await nodes['report-tab'].fire('click');assert.equal(nodes['export-evidence'].checked,false);assert.match(nodes.findings.allText,/Largest Contentful Paint/);assert.doesNotMatch(nodes.findings.allText,/forms-pro/);
 await nodes['live-tab'].fire('click');assert.equal(liveCalls,1);assert.match(nodes.findings.allText,/Images missing alt attributes/);
 // Rescan with no findings but a WordPress resource: informative clues, no fake issue.
 live.counts={};live.samples={};live.performanceAudit={...live.performanceAudit,counts:{},samples:{}};live.integrityAudit={...live.integrityAudit,counts:{},samples:{}};live.seo={...live.seo,counts:{},samples:{}};live.accessibility={...live.accessibility,counts:{},samples:{}};live.resources=[{url:'https://example.com/wp-content/themes/demo/style.css',kind:'css',bytes:400,ms:20}];await nodes['scan-live'].fire('click');assert.equal(liveCalls,2);assert.equal(nodes['live-clues'].hidden,false);assert.match(nodes.summary.textContent,/^0 finding types/);assert.doesNotMatch(nodes.findings.allText,/forms-pro/);
 const noIssueClues=findDisclosure(nodes['live-clues'],'Page-wide resource clues');noIssueClues.open=true;await noIssueClues.fire('toggle');assert.match(noIssueClues.allText,/Theme path: demo/);assert.doesNotMatch(noIssueClues.allText,/forms-pro/);
 nav();assert.equal(nodes['live-output'].hidden,true);assert.equal(nodes['fix-panel'].hidden,true);assert.equal(nodes['element-details'].hidden,true);assert.equal(nodes['export-panel'].hidden,true);assert.equal(nodes['live-clues'].hidden,true);assert.equal(nodes['a11y-review'].hidden,true);assert.equal(nodes['performance-review'].hidden,true);assert.equal(nodes['security-review'].hidden,true);assert.equal(nodes['technical-review'].hidden,true);
 // A long report renders in accessible batches, with accurate visible counts and focus on new cards.
 await nodes['report-tab'].fire('click');
 const ids=Array.from({length:25},(_,i)=>'qa-audit-'+i);
 const longReport={lighthouseVersion:'13.0.1',categories:{seo:{auditRefs:ids.map(id=>({id}))}},audits:Object.fromEntries(ids.map((id,i)=>[id,{title:'QA finding '+i,score:0,scoreDisplayMode:'binary',displayValue:'Review'}]))};
 nodes['report-file'].files=[{size:1000,text:async()=>JSON.stringify(longReport)}];await nodes['report-file'].fire('change');
 const renderedCards=()=>nodes.findings.children.filter(n=>n.tag==='article');
 assert.equal(renderedCards().length,12);assert.match(nodes['filter-result'].textContent,/Showing 12 of 25/);
 const more=find(nodes.findings,'secondary show-more');assert.equal(more.hidden,false);await more.fire('click');assert.equal(renderedCards().length,24);assert.ok(renderedCards()[12].focused);assert.match(nodes['filter-result'].textContent,/Showing 24 of 25/);
 await more.fire('click');assert.equal(renderedCards().length,25);assert.equal(more.hidden,true);assert.match(nodes['filter-result'].textContent,/25 findings/);
 nodes['finding-search'].value='QA finding 24';await nodes['finding-search'].fire('input');await new Promise(r=>setTimeout(r,185));assert.equal(renderedCards().length,1);assert.match(nodes['filter-result'].textContent,/Showing 1 of 25/);
 await nodes['reset-filters'].fire('click');assert.equal(renderedCards().length,12);assert.equal(nodes['finding-search'].value,'');
 delete globalThis.document;delete globalThis.chrome;
});
