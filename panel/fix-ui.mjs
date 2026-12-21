import {STACKS,buildFixes,exampleFor,reportVerification,implementationLocation} from '../src/fix-intelligence.mjs';
import {compareReports} from '../src/lighthouse.mjs';

export function createFixUI({$,el}){
 const select=$('fix-choice'),stack=$('fix-stack'),root=$('fix-content'),section=$('fix-panel');
 const states=new WeakMap();
 let context=null,fixes=[],comparison=null,selected='';
 for(const name of STACKS){const option=el('option',name);option.value=name;stack.append(option);}
 stack.value=STACKS[0];
 const field=(parent,label,value)=>parent.append(el('h4',label,'fix-label'),el('p',value));
 function drawFix(root,fix,context,comparison,stackValue,inline=false){
  root.replaceChildren();
  if(!fix)return;
  const f=el('div','','fix-card');
  if(!inline)f.append(el('div',fix.module+' · '+fix.severity,'muted'),el('h3',fix.title),el('p',fix.evidence));
  if(fix.context&&!inline)f.append(el('p',fix.context,'fix-context'));
  if(fix.targets.length&&!inline){
   const target=el('details','','fix-targets');target.append(el('summary','Reported / selected targets'));
   for(const value of fix.targets)target.append(el('code',value,'fix-target'));
   f.append(target);
  }
  const recipe=fix.recipe;
  if(recipe){
   field(f,'What to fix',recipe.title);
   field(f,'When to apply',recipe.when);
   field(f,'Where to change',implementationLocation(fix,stackValue));
   const example=exampleFor(fix,stackValue);
   const codebox=el('div','','fix-codebox'),head=el('div','','fix-codehead');
   head.append(el('strong',example.language+(example.specific?'':' · platform-neutral example')));
   const copy=el('button','Copy fix code','secondary'),message=el('p','','muted');
   message.setAttribute('role','status');
   copy.addEventListener('click',async()=>{
    try{await navigator.clipboard.writeText(example.code);message.textContent='Code example copied. Adapt it in your project before use.';}
    catch{message.textContent='Clipboard unavailable. Select and copy the code manually.';}
   });
   head.append(copy);
   const pre=el('pre');pre.append(el('code',example.code));
   codebox.append(head,pre,message);f.append(el('p','Illustrative code only — replace example paths, dimensions, selectors and content with verified project values.','muted'),codebox);
   field(f,'What to avoid',recipe.avoid);
  }else{
   field(f,'Investigate first',fix.fix||'Inspect the original audit and evidence.');
   f.append(el('p','No supported contextual code example. Confirm the cause before editing.','muted'));
  }
  const state=states.get(context.key);
  if(!state.has(fix.id))state.set(fix.id,new Set());
  const checked=state.get(fix.id),items=[...(recipe?.checks??['Confirm the reported condition and source.','Choose and implement a narrow, manual fix.']),'Review the change on a test page.','Repeat the relevant check under comparable conditions.'];
  const progress=el('p','','muted');progress.setAttribute('role','status');
  const update=()=>progress.textContent=checked.size+' / '+items.length+' checklist steps marked';
  f.append(el('h4','Implementation checklist','fix-label'),progress);
  for(const [index,item] of items.entries()){
   const label=el('label','','fix-check'),input=el('input');input.type='checkbox';input.checked=checked.has(index);
   input.addEventListener('change',()=>{if(input.checked)checked.add(index);else checked.delete(index);update();});
   label.append(input,el('span',item));f.append(label);
  }
  update();
  field(f,'Verification',fix.verify||'Repeat the relevant test.');
  const verification=context.afterPlan?'This finding comes from the after-fix report. Use the next comparable report to assess any further change.':context.report?reportVerification(fix,context.before,context.after,comparison):context.live?'Rescan the live page and review the observed issue again. A new snapshot starts a new checklist; no absence proves compliance.':'Re-analyze the same selected element. See Verification in the Selected element section; a fresh snapshot starts a new checklist.';
  f.append(el('div',verification,'fix-verification'));root.append(f);
 }
 function draw(){
  const fix=fixes.find(x=>x.id===select.value);if(fix)selected=fix.id;
  drawFix(root,fix,context,comparison,stack.value);
 }
 const choices=new WeakMap();
 select.addEventListener('change',draw);stack.addEventListener('change',draw);
 function render({tab,last,lastLive,before,after}){
  // Lighthouse fixes are rendered only inside the selected problem card.
  const analysis=tab==='element'?last:tab==='live'?lastLive:null;
  const key=analysis;
  if(!key){section.hidden=true;context=null;fixes=[];root.replaceChildren();select.replaceChildren();return;}
  const previousKey=context?.key;
  context={key,report:null,before,after,live:tab==='live',afterPlan:false};
  if(!states.has(key))states.set(key,new Map());
  comparison=null;
  fixes=buildFixes(null,analysis);
  section.hidden=false;
  $('fix-intro').textContent=tab==='live'?'Live page · manual snapshot; rescan to refresh observations.':'Selected element · manual, read-only snapshot.';
  select.replaceChildren();
  for(const fix of fixes){const option=el('option',fix.title+' — '+fix.severity);option.value=fix.id;select.append(option);}
  select.disabled=!fixes.length;stack.disabled=!fixes.length;
  if(!fixes.length){root.replaceChildren(el('p','No findings in these evaluated checks. Other issues may exist.','empty'));return;}
  select.value=previousKey===key&&fixes.some(f=>f.id===selected)?selected:fixes[0].id;
  draw();
 }
 render.inline=({root,report,before,after,id})=>{
  root.replaceChildren();
  const fix=buildFixes(report,null).find(f=>f.id===id);if(!fix)return;
  const ctx={key:report,report,before,after,live:false,afterPlan:!!before&&report===after};
  if(!states.has(report))states.set(report,new Map());
  if(!choices.has(report))choices.set(report,new Map());
  const remembered=choices.get(report),control=el('label','','inline-stack');
  const choice=el('select');choice.className='inline-stack-choice';control.append(el('span','Your project stack','field-label'),choice);
  for(const name of STACKS){const option=el('option',name);option.value=name;choice.append(option);}
  choice.value=remembered.get(id)||stack.value;
  const body=el('div');root.append(control,body);
  const cmp=compareReports(before,after);
  const redraw=()=>drawFix(body,fix,ctx,cmp,choice.value,true);
  choice.addEventListener('change',()=>{remembered.set(id,choice.value);redraw();});
  redraw();
 };
 render.showFix=id=>{if(!fixes.some(f=>f.id===id))return false;select.value=id;draw();return true;};
 return render;
}
