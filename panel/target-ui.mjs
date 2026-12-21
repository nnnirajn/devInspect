import {makeLocateExpression} from '../src/locator.mjs';
export function createTargetUI({el,locate}){
 return function targetActions(parent,selector,pageKey){
  if(!selector)return;
  const actions=el('div','','target-actions'),feedback=el('p','','muted target-feedback');
  feedback.setAttribute('role','status');
  const expression=makeLocateExpression(selector,pageKey);
  if(expression){
   const btn=el('button','Locate in Elements','secondary locate-button');
   btn.addEventListener('click',()=>locate(expression,text=>feedback.textContent=text));actions.append(btn);
  }
  const copy=el('button','Copy selector','secondary copy-selector');
  copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(selector);feedback.textContent='Selector copied. Search in Elements (Ctrl/Cmd+F).';}catch{feedback.textContent='Clipboard unavailable. Select and copy the displayed selector manually.';}});
  actions.append(copy);parent.append(actions,feedback);
  if(!expression)parent.append(el('p','Automatic lookup unavailable. Copy the selector and search in Chrome Elements (Ctrl/Cmd+F).','muted'));
 };
}
