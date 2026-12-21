import {str,num,fmtBytes,fmtMs,urlInfo,extractEvidence,relatedFindings} from './report-evidence.mjs';
import {playbook} from './playbooks.mjs';
import {buildDeepIntelligence} from './deep-intelligence.mjs';

// Only metric values with the expected numeric unit are interpreted.
export const METRICS={
 'largest-contentful-paint':{name:'LCP',unit:'millisecond',good:2500,poor:4000},
 'cumulative-layout-shift':{name:'CLS',unit:'unitless',good:.1,poor:.25},
 'interaction-to-next-paint':{name:'INP',unit:'millisecond',good:200,poor:500},
 'first-contentful-paint':{name:'FCP',unit:'millisecond'},
 'total-blocking-time':{name:'TBT',unit:'millisecond'},
 'speed-index':{name:'Speed Index',unit:'millisecond'},
};
const AUDIT_MAP={performance:'Performance',accessibility:'Accessibility',seo:'SEO','best-practices':'Technical'};
const EXCLUDED=new Set(['manual','informative','notApplicable','error']);
const compatibleUnit=(unit,expected)=>unit===expected||(expected==='unitless'&&unit==='unitless');
const LAB_LIMITS={
 desktop:{'first-contentful-paint':[900,1600],'total-blocking-time':[150,350],'speed-index':[1300,2300]},
 mobile:{'first-contentful-paint':[1800,3000],'total-blocking-time':[200,600],'speed-index':[3400,5800]}
};
export function metricValue(id,a,device){
 const m=Object.hasOwn(METRICS,id)?METRICS[id]:null;
 if(!m||!a||EXCLUDED.has(a.scoreDisplayMode)||!compatibleUnit(a.numericUnit,m.unit))return null;
 const value=num(a.numericValue);if(value===null)return null;
 const lab=['desktop','mobile'].includes(device)?LAB_LIMITS[device][id]:null;
 const limits=m.good!==undefined?[m.good,m.poor]:lab;
 const rating=!limits?'Lab metric':value<=limits[0]?'Good':value<=limits[1]?'Needs improvement':'Poor';
 return {id,name:m.name,unit:m.unit,value,rating,ratingBasis:m.good!==undefined?'CWV guidance (lab)':lab?device+' lab threshold':'Device threshold unavailable',display:m.unit==='unitless'?String(Math.round(value*10000)/10000):fmtMs(value)};
}
function checkedStatus(a){
 if(!a||typeof a!=='object'||EXCLUDED.has(a.scoreDisplayMode)||typeof a.score!=='number'||!Number.isFinite(a.score)||a.score<0||a.score>1)return 'Not assessed';
 return a.score===1?'Pass':'Finding';
}
function auditScore(a){return checkedStatus(a)==='Not assessed'?null:a.score;}
function settingsFingerprint(config){
 if(!config||typeof config!=='object')return null;
 const form=str(config.formFactor,32),method=str(config.throttlingMethod,32);
 if(!['mobile','desktop'].includes(form)||!method)return null;
 const take=(obj,keys)=>{
  const o={};
  for(const k of keys){const v=obj?.[k];if(typeof v==='boolean'||typeof v==='string'&&v.length<=80||typeof v==='number'&&Number.isFinite(v))o[k]=v;}
  return o;
 };
 return {formFactor:form,throttlingMethod:method,throttling:take(config.throttling,['rttMs','throughputKbps','requestLatencyMs','downloadThroughputKbps','uploadThroughputKbps','cpuSlowdownMultiplier']),screenEmulation:take(config.screenEmulation,['mobile','width','height','deviceScaleFactor','disabled']),disableStorageReset:typeof config.disableStorageReset==='boolean'?config.disableStorageReset:null};
}
function priority(id,module,metric,a,rows){
 const s=num(a.details?.overallSavingsBytes)??num(a.metricSavings?.bytes);
 const biggest=rows.reduce((n,r)=>Math.max(n,r.savings??0),0);
 const bytes=Math.max(s??0,biggest);
 if(metric?.rating==='Poor')return {label:'High',rank:3,reason:'Measured lab metric exceeds the poor threshold.'};
 if(bytes>=1048576)return {label:'High',rank:3,reason:'Large reported byte-saving opportunity (at least 1 MiB in this audit or one resource).'};
 if(metric?.rating==='Needs improvement')return {label:'Medium',rank:2,reason:'Measured lab metric exceeds the good threshold.'};
 if(bytes>=102400)return {label:'Medium',rank:2,reason:'Reported byte-saving opportunity of at least 100 KiB.'};
 if(module==='Security'&&a.score===0)return {label:'High',rank:3,reason:'Failed HTTPS-related Lighthouse audit; investigate security context.'};
 if(module==='Accessibility'&&a.score===0)return {label:'Medium',rank:2,reason:'A failed automated accessibility check merits manual review.'};
 return {label:'Review',rank:1,reason:'Imported finding; confirm its actual impact before prioritizing.'};
}
export function importReport(report){
 if(!report||typeof report!=='object'||typeof report.lighthouseVersion!=='string'||!report.audits||typeof report.audits!=='object'||Array.isArray(report.audits)||!report.categories||typeof report.categories!=='object')throw Error('Expected a Lighthouse JSON report with audits and categories.');
 const version=str(report.lighthouseVersion,30);
 const url=urlInfo(report.finalDisplayedUrl)||urlInfo(report.finalUrl)||urlInfo(report.requestedUrl);
 const requested=urlInfo(report.requestedUrl);
 const findings=[],seen=new Set(),auditRecords=Object.create(null),metrics=[];
 let limited=false;
 for(const [cat,category] of Object.entries(AUDIT_MAP)){
  const refs=report.categories[cat]?.auditRefs;
  if(!Array.isArray(refs))continue;
  if(refs.length>500)limited=true;
  for(const ref of refs.slice(0,500)){
   const id=str(ref?.id,100);
   if(!id||seen.has(id)||!Object.hasOwn(report.audits,id))continue;
   seen.add(id);
   const a=report.audits[id];if(!a||typeof a!=='object')continue;
   const module=id==='is-on-https'?'Security':category;
   const title=str(a.title,140)||id;
   const metric=metricValue(id,a,report.configSettings?.formFactor);
   if(metric)metrics.push(metric);
   let state=checkedStatus(a);
   if(metric?.rating==='Good'&&state==='Finding')state='Within target';
   // A metric can require attention even if Lighthouse rounded its score to 1.
   if(metric&&['Needs improvement','Poor'].includes(metric.rating)&&state==='Pass')state='Finding';
   auditRecords[id]={id,title,module,state,score:auditScore(a)};
   if(state!=='Finding')continue;
   if(findings.length>=120){limited=true;continue;}
   const extracted=extractEvidence(a.details,url?.origin);
   const rank=priority(id,module,metric,a,extracted.rows);
   const guide=playbook(id);
   const totalBytes=num(a.details?.overallSavingsBytes);
   const bytesText=totalBytes!==null&&!/sav(?:e|ing)/i.test(str(a.displayValue,180))?' · Estimated savings: '+fmtBytes(totalBytes):'';
   const observed=str(a.displayValue,180)||metric?.display||'Lighthouse audit score '+Math.round(a.score*100)+'/100';
   const count=Array.isArray(a.details?.items)?a.details.items.length:null;
   findings.push({id:'lh:'+id,module,title,severity:rank.label,priorityRank:rank.rank,priorityReason:rank.reason,
    confidence:extracted.rows.length?'Reported evidence':'Imported finding',source:'Lighthouse '+version,
    evidence:observed+bytesText+(count!==null?' · '+count+' top-level detail rows':''),
    cause:guide.cause,fix:guide.fix,verify:guide.verify,stack:guide.stack,
    rows:extracted.rows,rowsLimited:extracted.limited,related:[],metric});
  }
 }
 const sortMetric=(a,b)=>Object.keys(METRICS).indexOf(a.id)-Object.keys(METRICS).indexOf(b.id);
 metrics.sort(sortMetric);
 relatedFindings(findings);
 findings.sort((a,b)=>b.priorityRank-a.priorityRank);
 const deep=buildDeepIntelligence(report,{metrics,findings,origin:url?.origin||''});
 return {findings,metrics,deep,auditRecords,version,limited,url:url?.display||'',urlKey:url?.key||'',requestedKey:requested?.key||'',settings:settingsFingerprint(report.configSettings),mode:str(report.gatherMode,30),fetchTime:str(report.fetchTime,40)};
}
export function compareReports(before,after){
 if(!before||!after)return null;
 const warnings=[];
 if(!before.urlKey||!after.urlKey||before.urlKey!==after.urlKey)warnings.push('Final report URLs differ or are unavailable.');
 if(!before.requestedKey||!after.requestedKey||before.requestedKey!==after.requestedKey)warnings.push('Requested URLs differ or are unavailable.');
 if(before.version!==after.version)warnings.push('Lighthouse versions differ.');
 if(!before.settings||!after.settings||JSON.stringify(before.settings)!==JSON.stringify(after.settings))warnings.push('Device, throttling, screen or storage settings differ or are unavailable.');
 if(!before.mode||!after.mode||before.mode!==after.mode)warnings.push('Audit mode differs or is unavailable.');
 const comparable=warnings.length===0;
 const metrics=[];
 for(const a of before.metrics){
  const b=after.metrics.find(x=>x.id===a.id&&x.unit===a.unit);
  if(!b)continue;
  const delta=Math.round((b.value-a.value)*10000)/10000;
  const displayDelta=(delta>0?'+':delta<0?'−':'')+(a.unit==='unitless'?String(Math.abs(delta).toFixed(4)).replace(/0+$/,'').replace(/\.$/,''):fmtMs(Math.abs(delta)));
  metrics.push({name:a.name,before:a.display,after:b.display,delta:displayDelta,direction:comparable?(delta<0?'Lower':delta>0?'Higher':'Unchanged'):'Not comparable'});
 }
 const changes=[];
 const keys=new Set([...Object.keys(before.auditRecords),...Object.keys(after.auditRecords)]);
 for(const id of keys){
  const a=before.auditRecords[id],b=after.auditRecords[id];
  const x=a?.state||'Not assessed',y=b?.state||'Not assessed';
  if(x===y)continue;
  if(x==='Not assessed'||y==='Not assessed'){
   if(x==='Finding'||y==='Finding')changes.push({title:x==='Finding'?a?.title:b?.title,before:x,after:y,change:'Coverage changed — not a verified fix'});
   continue;
  }
  if(x==='Finding'||y==='Finding')changes.push({title:b?.title||a?.title,before:x,after:y,change:!comparable?'Not comparable':x==='Finding'?'No longer flagged':'New finding'});
 }
 return {comparable,warnings,metrics,changes};
}
