// Run: node benchmarks/phase13.mjs [absolute path to v0.12.0/src/live-snapshot.mjs]
// Synthetic Node VM workload. Does not measure Chrome, extension bridge, layout or field CWV.
import {performance} from 'node:perf_hooks';
import {Script,createContext} from 'node:vm';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {qaFixture} from '../tests/helpers/qa-fixture.mjs';
import {LIVE_EXPRESSION} from '../src/live-snapshot.mjs';
import {analyzeLive} from '../src/live-engine.mjs';
const versions=[['0.13.0',new Script(LIVE_EXPRESSION)]];
if(process.argv[2]){const before=await import(pathToFileURL(resolve(process.argv[2])));versions.unshift(['0.12.0',new Script(before.LIVE_EXPRESSION)]);}
const runs=15,warmups=3,round=x=>Math.round(x*100)/100;
function stats(times){const s=[...times].sort((a,b)=>a-b);return {median:round(s[Math.floor(s.length/2)]),p95:round(s[Math.ceil(.95*s.length)-1]),max:round(s.at(-1))};}
const outcomes=[];
for(const size of [351,1500,4000,6000]){
 const records=new Map(versions.map(([v])=>[v,{eval:[],pageSide:[],normalize:[],partials:0,styles:[],rects:[],nodes:[]}]));
 // Alternate measured versions by iteration to reduce ordering bias.
 for(let i=-warmups;i<runs;i++)for(const [v,script] of i%2?[...versions].reverse():versions){
  const f=qaFixture({size,entriesCount:size===351?47:Math.min(300,Math.round(size/8)),realClock:true});
  const context=createContext(f.context);
  const start=performance.now(),raw=script.runInContext(context),evalMs=performance.now()-start;
  const nstart=performance.now(),normalized=analyzeLive(raw),normMs=performance.now()-nstart;
  if(!normalized||f.calls.mutations||f.calls.network||f.calls.sensitive)throw Error('Scan failed or attempted forbidden operation');
  if(i<0)continue;
  const r=records.get(v);r.eval.push(evalMs);r.normalize.push(normMs);if(Number.isFinite(raw.scanTiming?.totalMs))r.pageSide.push(raw.scanTiming.totalMs);
  if(raw.partial||['seo','accessibility','performanceAudit','integrityAudit'].some(k=>!raw[k]||raw[k].partial))r.partials++;
  r.styles.push(f.calls.style);r.rects.push(f.calls.rect);r.nodes.push(raw.stats.nodes);
 }
 for(const [version,r] of records)outcomes.push({version,nodesInFixture:size,runs,baseNodesRange:[Math.min(...r.nodes),Math.max(...r.nodes)],partialTraversalRuns:r.partials,vmEvaluationMs:stats(r.eval),normalizationMs:stats(r.normalize),pageSideMeasuredMs:r.pageSide.length?stats(r.pageSide):null,maxStyleReads:Math.max(...r.styles),maxRectReads:Math.max(...r.rects)});
}
console.log(JSON.stringify({method:'Node VM with deterministic mock DOM and clock; excludes real browser geometry and DevTools UI; normalization uses v0.13.0 for both versions',node:process.version,runs,warmups,outcomes},null,2));
