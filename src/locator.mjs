// The one-click locator is intentionally conservative. Only simple CSS paths
// and an exact query-free HTTP(S) report URL are accepted. Unsupported
// selectors keep the existing manual Ctrl/Cmd+F workflow.
import {urlInfo} from './report-evidence.mjs';
const IDENT='[-_a-zA-Z][-_a-zA-Z0-9]{0,79}';
const COMPOUND=new RegExp('^(?:[a-zA-Z][a-zA-Z0-9-]{0,40})?(?:[.#]'+IDENT+'){0,6}(?::nth-(?:child|of-type)\\([1-9][0-9]{0,3}\\))?$');
export function validSelector(selector){
 if(typeof selector!=='string'||selector.length>300||selector.trim()!==selector||!selector)return false;
 const parts=selector.split(/\s*>\s*/);
 return parts.length<=12&&parts.every(p=>p.length>0&&COMPOUND.test(p))&&(/[.#:]|>/.test(selector));
}
export function makeLocateExpression(selector,reportKey){
 if(!validSelector(selector)||typeof reportKey!=='string'||reportKey.length>500)return null;
 const u=urlInfo(reportKey);if(!u||u.key!==u.display||reportKey!==u.display||/[?#]/.test(reportKey))return null;
 // Quotes and report strings are serialized as literals; there is no report-
 // supplied code. The matching page and element count are checked again at click.
 return `(() => { const selector = ${JSON.stringify(selector)}, expected = ${JSON.stringify(u.display)};
  if(location.href!==expected) return {status:"page-mismatch"};
  if(document.getElementsByTagName("*").length>20000) return {status:"large-document"};
  let nodes;try {nodes=document.querySelectorAll(selector);} catch {return {status:"invalid-selector"};}
  if(nodes.length!==1) return {status:nodes.length===0?"not-found":"ambiguous"};
  if(typeof inspect!=="function") return {status:"unsupported"};
  inspect(nodes[0]);return {status:"located"}; })()`;
}
export const locatorMessage=state=>({
 'located':'Element selected in Chrome Elements. Confirm it matches the reported node.',
 'page-mismatch':'The live URL is different from this report. Open the original page first.',
 'large-document':'Large document: use manual Elements search to avoid a broad lookup.',
 'invalid-selector':'This selector is not supported on the current page. Use manual search.',
 'not-found':'No matching element now. The DOM may have changed.',
 'ambiguous':'Multiple matching elements. Use manual Elements search.',
 'unsupported':'Chrome inspection utility unavailable. Use manual Elements search.',
})[typeof state==='string'&&Object.hasOwn({'located':1,'page-mismatch':1,'large-document':1,'invalid-selector':1,'not-found':1,'ambiguous':1,'unsupported':1},state)?state:'unsupported'];
