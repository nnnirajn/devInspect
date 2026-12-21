import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../panel/panel.html',import.meta.url),'utf8');
const css=readFileSync(new URL('../panel/panel.css',import.meta.url),'utf8');
const panel=readFileSync(new URL('../panel/panel.js',import.meta.url),'utf8');
const manifest=JSON.parse(readFileSync(new URL('../manifest.json',import.meta.url),'utf8'));
test('UI references remain unique, labelled, and local; ARIA workspace controls target the correct panel',()=>{
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);
 assert.equal(ids.length,new Set(ids).size);
 for(const [,targets] of html.matchAll(/\b(?:for|aria-controls|aria-labelledby|aria-describedby)="([^"]+)"/g))for(const id of targets.split(/\s+/))assert.ok(ids.includes(id),id);
 for(const name of ['element','report','live']){
  const tab=html.match(new RegExp('<button[^>]+id="'+name+'-tab"[^>]*>'))[0];
  assert.match(tab,/role="tab"/);assert.match(tab,new RegExp('aria-controls="'+name+'-view"'));
 }
 assert.equal((html.match(/aria-selected="true"/g)||[]).length,1);
 assert.match(html,/role="tablist"/);assert.match(html,/id="live-inventory"/);assert.match(html,/id="scan-details"[^>]+hidden/);
 assert.doesNotMatch(html,/\b(?:src|href)="https?:|<script(?![^>]+src=)/i);
 assert.doesNotMatch(css,/@import|url\(/i);
 assert.equal(manifest.version,'0.14.0');assert.equal(manifest.permissions,undefined);assert.equal(manifest.host_permissions,undefined);
 assert.equal(manifest.background,undefined);assert.equal(manifest.content_scripts,undefined);assert.match(manifest.content_security_policy.extension_pages,/connect-src 'none'/);
});
const colorMap=block=>Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{3,6})\b/gi)].map(m=>[m[1],m[2]]));
const luminance=hex=>(hex.length===4?hex.slice(1).replace(/./g,c=>c+c):hex.slice(1)).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0);
const contrast=(a,b)=>{let x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
test('Light and dark theme tokens meet text contrast and key control-boundary targets',()=>{
 const themeBlocks=[css.match(/:root\s*\{([^}]+)\}/)[1],css.match(/:root\[data-theme=dark\]\s*\{([^}]+)\}/)[1],css.match(/:root:not\(\[data-theme=light\]\)\s*\{([^}]+)\}/)[1]];
 for(const block of themeBlocks){
  const t=colorMap(block);
  for(const [fg,bg] of [['text','panel'],['text','bg'],['muted','panel'],['muted','bg'],['muted','surface'],['accent','panel'],['accent','soft'],['text','soft'],['danger','danger-bg'],['warning','warning-bg'],['review','review-bg'],['good','good-bg'],['code','surface'],['on-primary','primary'],['on-primary','primary-hover']]){
   assert.ok(t[fg]&&t[bg],fg+'/'+bg);assert.ok(contrast(t[fg],t[bg])>=4.5,fg+'/'+bg+' '+contrast(t[fg],t[bg]));
  }
  assert.ok(contrast(t['line-strong'],t.panel)>=3);
  assert.ok(contrast(t.accent,t.panel)>=3);
 }
});
test('Narrow-panel styling retains wrap, local table/code scrolling, focus and forced-colors affordances',()=>{
 assert.match(css,/@media\(max-width:360px\)/);
 assert.match(css,/@media\(max-width:540px\)/);
 assert.match(css,/@media\(forced-colors:active\)/);
 assert.match(css,/focus-visible/);
 assert.match(css,/\.table-wrap \{overflow-x:auto/);
 assert.match(css,/\.fix-codebox pre \{[^}]*overflow:auto/);
 assert.match(css,/grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(css,/\[hidden\] \{display:none!important\}/);
 assert.match(panel,/setVisibleCount\(shown,visible.length,list.length\)/);
});
