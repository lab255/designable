import { withBook, viewport } from './browser.mjs';
import { mkdirSync, readFileSync, writeFileSync, appendFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { parseArgs } from 'node:util';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const { values: opt } = parseArgs({ options:{
  static:{type:'string'}, out:{type:'string',default:'.cache/a11y'}, match:{type:'string',default:'.'},
  workers:{type:'string',default:'6'}, update:{type:'boolean'}, replay:{type:'string',multiple:true}
}});
if (!opt.static || !/^[1-9]\d*$/.test(opt.workers) || opt.update && opt.match!=='.')
  throw Error('Use --static DIR [--out DIR] [--workers N] [--match REGEX | --update]');
const addon = realpathSync('packages/design/node_modules/@storybook/addon-a11y/package.json');
const axe = createRequire(addon).resolve('axe-core/axe.min.js');
const probes = fileURLToPath(new URL('probes.js',import.meta.url));
const baseline = new URL('baseline.json',import.meta.url);
const known = JSON.parse(readFileSync(baseline));
const current={}, totals={}, regressions=[];
// Keep the canvas and texture stories at zero even during a baseline refresh.
const blockingIssue=(id,issue)=>/^(foundations-(canvas(-and-accent)?|texture)--|marketing-sections-(cta|hero|section)--texture$)/.test(id)||
  issue==='runtime'||issue==='story'||issue.endsWith('/aria-hidden-focus')||
  issue.startsWith('high/edge ')||issue.startsWith('essential/edge ')||issue.startsWith('tip/')||issue.startsWith('texture/');
// Store one vector per story and rule. Each slot corresponds to a single kit/scheme.
function record(job,issues) {
  const [id,...variant]=job;
  const index=variants.findIndex(v=>v.join('/')===variant.join('/'));
  for(const [issue,n] of Object.entries(issues)) {
    const key=id+' '+issue;
    const blocking = blockingIssue(id,issue);
    if (!blocking) (current[key] ??= Array(variants.length).fill(0))[index] = n;
    const previous = known[key]?.[index] ?? 0;
    if (blocking || n > previous) regressions.push({ key: job.join('/'), issue, n, previous });
  }
}
mkdirSync(opt.out,{recursive:true});
const report=join(opt.out,'report.jsonl');
if (opt.replay?.some(file=>resolve(file)===resolve(report)))
  throw Error('Use a separate --out when replaying reports');
writeFileSync(report,'');
const variants=['technical','friendly'].flatMap(l=>['marketing','product','machine'].flatMap(p=>['light','dark'].map(s=>[l,p,s])));
async function tab(page, openingStop) {
  const initial=await page.evaluate(async openingStop=>{
    // Resizing and portals can reposition the focused control on the next paint.
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    const initial=openingStop===undefined
      ? window.probes.openingFocus() : openingStop;
    const start=document.createElement('span');
    start.tabIndex=-1;
    document.body.prepend(start);
    start.focus();
    start.remove();
    return initial;
  },openingStop);
  const stops=initial?[initial]:[];
  for(let i=0;i<300;i++) {
    await page.keyboard.press('Tab');
    const stop=await page.evaluate(reset=>window.probes.tabFocus(reset),i===0);
    if(!stop) return stops;
    if(i!==0 || initial?.id!==stop.id || initial?.name!==stop.name) stops.push(stop);
  }
  throw Error('Tab limit reached');
}
// Allow media queries, ResizeObservers and virtualised rows to settle.
async function layout(page) {
  return page.evaluate(async()=>{
    for(let i=0;i<3;i++) await new Promise(requestAnimationFrame);
    return window.probes.layout();
  });
}
async function scan(page,open,[id,...variant]) {
  await page.setViewportSize(viewport);
  await page.emulateMedia({forcedColors:'none',reducedMotion:'reduce',colorScheme:variant[2]});
  const story=await open(page,id,...variant);
  await page.addScriptTag({path:probes});
  await page.addScriptTag({path:axe});
  const data=await page.evaluate(async()=>{
    const result=await window.axe.run({include:['#storybook-root','[data-able-kit]']},{
      runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']},
      resultTypes:['violations','incomplete']
    });
    const violations=result.violations.map(({id,impact,helpUrl,nodes})=>({id,impact,helpUrl,
      nodes:nodes.map(({target,failureSummary})=>({target,failureSummary}))}));
    const contrastReview=result.incomplete.filter(v=>v.id.includes('contrast')).map(({id,helpUrl,nodes})=>({
      id,helpUrl,nodes:nodes.map(({target,failureSummary,any,all,none})=>({
        target,failureSummary,reasons:[...any,...all,...none].map(check=>check.message)
      }))
    }));
    return {violations,contrastReview,textures:window.probes.textures(),opening:window.probes.openingFocus(),portal:!!document.querySelector('.able-Popover,.able-Modal,.able-Toast,.able-Sheet'),incomplete:result.incomplete.map(v=>v.id),...window.probes.inspect(),normal:window.probes.layout()};
  });
  await page.emulateMedia({contrast:'more'});
  data.highEdges=await page.evaluate(async()=>{
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    for(const a of document.getAnimations()) if(a instanceof CSSTransition &&
      a.effect.getComputedTiming().endTime<=500) a.finish();
    return window.probes.inspect(true).boundaries;
  });
  const checkOff=async mode=>{
    const result=await page.evaluate(mode=>window.probes.textures(mode),mode);
    data.textures.issues.push(...result.issues);
  };
  if(data.textures.count) await checkOff('contrast');
  await page.emulateMedia({contrast:'no-preference',forcedColors:'active'});
  data.forced=await page.evaluate(async()=>{
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    return window.probes.inspect(true);
  });
  if(data.textures.count) {
    await checkOff('forced');
    await page.emulateMedia({forcedColors:'none',media:'print'});
    await checkOff('print');
    // Playwright has no reduced-transparency option.
    const cdp=await page.context().newCDPSession(page);
    try {
      await cdp.send('Emulation.setEmulatedMedia',{media:'screen',features:[
        {name:'prefers-reduced-transparency',value:'reduce'}
      ]});
      if(!await page.evaluate(()=>matchMedia('(prefers-reduced-transparency: reduce)').matches))
        throw Error('Reduced transparency emulation unavailable');
      await checkOff('transparency');
    } finally { await cdp.detach(); }
  }
  await page.emulateMedia({forcedColors:'none',media:'screen'});
  await page.setViewportSize({width:320,height:900});
  data.narrow=await layout(page);
  await page.setViewportSize(viewport);
  for(const [key,content] of Object.entries({
    spacing:'*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-block-end:2em!important}',
    double:'html{font-size:200%!important}'
  })) {
    const tag=await page.addStyleTag({content});
    data[key]=await layout(page);
    if(key==='double') {
      data.double.focusCover=await page.evaluate(()=>probes.stickyCover(document.activeElement));
      data.double.hashCover=await page.evaluate(()=>probes.hashCover());
      if(data.double.sticky) data.double.tabCovers=(await tab(page,null))
        .map(stop=>stop.stickyCover).filter(Boolean);
    }
    await tag.evaluate(el=>el.remove());
  }
  data.focus=await tab(page,data.opening);
  await page.emulateMedia({forcedColors:'active'});
  if(story.play && data.portal) {
    await open(page,id,...variant);
    await page.addScriptTag({path:probes});
  }
  data.forced.focus=await tab(page);
  return {...story,...data};
}

function findings(r) {
  const counts={};
  r.review=[];
  function flag(rule,part='',n=1) {
    const key=rule+(part?' '+part:'');
    counts[key]=(counts[key]||0)+n;
    totals[rule]=(totals[rule]||0)+n;
  }
  if(r.failure) flag('runtime');
  else {
    if(r.error || (r.status!=='success' && !r.addon.length)) flag('story');
    for(const v of r.addon) flag('addon/'+v.id,'',v.targets.length);
    for(const v of r.violations) flag('axe/'+v.id,'',v.nodes.length);
    for(const t of r.targets) if(!t.disabled) {
      if(t.id==='able-HelpTip') {
        if(t.overlap) flag('tip/overlap',t.id);
        if(!t.aa || t.w<t.kit || t.h<Math.min(29,t.kit)) flag('tip/target',t.id);
      }
      if(t.kitOK) continue;
      if(t.datePart&&t.spaced) r.review.push({rule:'date-spacing',...t});
      else if(t.inlineLink||(t.datePart||t.embedded)&&t.aa)
        r.review.push({rule:t.inlineLink?'inline':t.datePart?'date-part':'embedded',...t});
      else flag(t.aa?'kit':'size',t.id);
    }
    for(const t of r.text) if(!t.disabled && t.ratio<t.min) flag('text',t.id);
    for(const [rule,edges] of [['edge',r.boundaries],['high/edge',r.highEdges??[]]]) {
      for(const b of edges) {
        if(b.run) {
          if(b.run.problems.length) flag('high/edge',b.id);
          continue;
        }
        const standard=rule==='edge'&&!b.high;
        if(b.range) {
          const {marked,end,contrast,ink,both,distinct}=b.range;
          if(!marked || (end ? contrast<3 : ink<4.5 || !(both||distinct)))
            flag('essential/edge',b.id);
          else if(!end) r.review.push({rule,...b});
          continue;
        }
        if(b.disabled || Math.max(b.border,b.inset,b.fill,b.outline??0)>=3) continue;
        if(b.readonlyInk!==undefined) {
          if(standard && b.readonlyInk>=4.5) r.review.push({rule,...b});
          else flag(standard?'essential/edge':'high/edge',b.id);
          continue;
        }
        if(!b.requiresEdge && !(b.border||b.inset||b.fill>1)) continue;
        const readable=b.label==='text' ? b.ink>=4.5 : b.label==='icon' && b.ink>=3;
        if(readable && (standard&&(b.checkInk>=3||b.heavier) || (standard||b.ghostRest||b.embedded)&&!b.essential))
          r.review.push({rule,...b});
        else flag(b.high?'high/edge':b.essential?'essential/edge':rule,b.id);
      }
    }
    for(const kind of ['focusCover','hashCover']) if(r.double[kind]) flag('double/'+kind,r.double[kind]);
    for(const cover of r.double.tabCovers??[]) flag('double/tabCover',cover);
    for(const issue of r.textures?.issues??[]) flag('texture/'+issue);
    for(const m of r.motion) flag('motion',m.id);
    for(const key of ['normal','narrow','spacing','double']) {
      if(r[key].overflow) flag(key+'/overflow');
      for(const kind of ['clip','overlap']) for(const part of r[key][kind]) flag(key+'/'+kind,part);
    }
    for(const [mode,d] of [['focus',r],['forced',r.forced]]) {
      for(const f of d.focus) {
        if(!f.ring||f.ratio<3) flag(mode+'/ring',f.id);
        if(f.textRatio<4.5) flag(mode+'/text',f.id);
        if(f.obscured) flag(mode+'/covered',f.id);
      }
    }
    for(const t of r.forced.targets) if(!t.disabled && t.ink<3) flag('forced/ink',t.id);
    if(r.forced.targets.length<r.targets.length) flag('forced/fewer');
  }
  return counts;
}
let completed=0, plays=0;
const review=[], measurements=[];
function save(key,r) {
  if(r.play) plays++;
  if(r.contrastReview?.length) review.push({key,rules:r.contrastReview});
  const issues=findings(r);
  if(r.review.length) measurements.push({key,review:r.review});
  record(key.split('/'),issues);
  appendFileSync(report,JSON.stringify({...r,key,issues})+'\n');
  completed++;
}

// Combine reruns after review. Later reports supersede earlier cases. Never
// allow a missing case to disappear from the gate or a baseline refresh.
if (opt.replay) {
  const rows=new Map();
  for (const file of opt.replay) {
    for (const line of readFileSync(file,'utf8').trim().split('\n')) {
      const {key,...r}=JSON.parse(line);
      rows.set(key,{...r,source:file});
    }
  }
  const {entries}=JSON.parse(readFileSync(join(opt.static,'index.json')));
  for(const {id,type} of Object.values(entries)) {
    if(type!=='story' || !new RegExp(opt.match).test(id)) continue;
    for(const variant of variants) {
      const key=[id,...variant].join('/');
      save(key,rows.get(key)??{failure:'Missing case in replay'});
    }
  }
  if(!completed) throw Error('No matching stories');
} else await withBook(opt.static,async({stories,context,open})=>{
  const queue=stories.filter(id=>new RegExp(opt.match).test(id)).flatMap(id=>variants.map(v=>[id,...v]));
  const size=queue.length;
  if(!size) throw Error('No matching stories');
  console.log(size,'cases');
  await Promise.all(Array.from({length:Math.min(size,+opt.workers)},async()=>{
    let page=await context.newPage();
    while(queue.length) {
      const job=queue.shift(), key=job.join('/');
      let r;
      try { r=await scan(page,open,job); }
      catch(e) {
        r={failure:String(e).slice(0,500)};
        console.error(key,r.failure);
        await page.close();
        page=await context.newPage();
      }
      save(key,r);
      if(completed%200===0) console.log(completed,'/',size,new Date().toISOString());
    }
    await page.close();
  }));
});
if (opt.update && !totals.runtime) {
  // Never approve execution errors. A failed journey still exits non-zero
  // when explicitly refreshing the measurement counts.
  const entries = Object.keys(current).sort().map(key =>
    '  ' + JSON.stringify(key) + ': ' + JSON.stringify(current[key]));
  writeFileSync(baseline, '{\n' + entries.join(',\n') + '\n}\n');
  const failures = regressions.filter(r => blockingIssue(r.key.split('/')[0],r.issue));
  regressions.length = 0;
  regressions.push(...failures);
}
const summary=[`${completed} cases, ${plays} with play, ${regressions.length} new or increased findings`,
  'Review only: '+measurements.reduce((n,r)=>n+r.review.length,0)+' measurements. See review.json',
  'Axe contrast incomplete (manual review): '+review.length+' cases, '+
    review.reduce((sum,row)=>sum+row.rules.reduce((n,rule)=>n+rule.nodes.length,0),0)+' nodes. See contrast-review.json',
  ...Object.keys(totals).sort().map(k=>k+' '+totals[k]),
  ...regressions.slice(0,10).map(r=>r.key+' '+r.issue+' ×'+r.n)].join('\n');
writeFileSync(join(opt.out,'review.json'),JSON.stringify(measurements,null,2));
writeFileSync(join(opt.out,'contrast-review.json'),JSON.stringify(review,null,2));
writeFileSync(join(opt.out,'summary.txt'),summary+'\n');
writeFileSync(join(opt.out,'regressions.json'),JSON.stringify(regressions,null,2));
console.log(summary);
if(regressions.length) process.exitCode=1;
