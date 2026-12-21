import {exportPayload} from '../src/audit-export.mjs';
export function downloadPayload(payload,doc=document,urls=URL,schedule=setTimeout){
 // Local extension panel only. No downloads permission, network request or page mutation.
 const objectUrl=urls.createObjectURL(new Blob([payload.text],{type:payload.type}));
 let anchor;
 try{
  anchor=doc.createElement('a');anchor.href=objectUrl;anchor.download=payload.name;anchor.hidden=true;doc.body.append(anchor);anchor.click();
 }finally{
  anchor?.remove();
  // Let Chrome consume the URL before revoking it. Closing the panel frees it too.
  schedule(()=>urls.revokeObjectURL(objectUrl),30000)?.unref?.();
 }
}
// One compact export control for the active workspace; never merge sources.
export function createExportUI({$,getIntelligence,download=downloadPayload}){
 const section=$('export-panel'),message=$('export-status'),evidence=$('export-evidence');
 let kind='',data=null;
 for(const format of ['json','html'])$('export-'+format).addEventListener('click',()=>{
  if(!data)return;
  try{
   const current=getIntelligence(kind,data);
   download(exportPayload(current,format,evidence.checked===true));
   message.textContent='Download requested. Check Chrome downloads.';
  }catch{message.textContent='Could not start the local download. Try again or check browser download settings.';}
 });
 return function render(nextKind,nextData){
  if(nextKind!==kind||nextData!==data){evidence.checked=false;message.textContent='';section.open=false;}
  kind=nextKind;data=nextData;section.hidden=!data;
 };
}
