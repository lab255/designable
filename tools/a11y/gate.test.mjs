// Run with node --test tools/a11y/gate.test.mjs. No browser or fixture build needed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const root=mkdtempSync(join(tmpdir(),'able-audit-'));
const fixture=join(root,'rows.jsonl');
const id='fixture--gate';
const layout={overflow:0,clip:[],overlap:[]};
const clean={
  status:'success',addon:[],violations:[],text:[],targets:[],boundaries:[],motion:[],focus:[],
  forced:{targets:[],focus:[]},normal:layout,spacing:layout,double:layout,narrow:layout
};
const rows=['technical','friendly'].flatMap(l=>['marketing','product','machine']
  .flatMap(p=>['light','dark'].map(s=>({...clean,key:[id,l,p,s].join('/')}))));

function gate(records,story=id) {
  writeFileSync(join(root,'index.json'),JSON.stringify({entries:{[story]:{id:story,type:'story'}}}));
  writeFileSync(fixture,records.map(r=>JSON.stringify(r)).join('\n'));
  const result=spawnSync(process.execPath,['tools/a11y/run.mjs','--static',root,'--out',root,'--replay',fixture],{encoding:'utf8'});
  assert.equal(result.stderr,'');
  return [result.status,JSON.parse(readFileSync(join(root,'regressions.json')))];
}

test('all twelve variants required',()=>{
  assert.deepEqual(gate(rows),[0,[]]);
  assert.deepEqual(gate(rows.slice(1)),[1,[{key:rows[0].key,issue:'runtime',n:1,previous:0}]]);
});
test('date fields need the kit target even when the segments meet 24px',()=>{
  const field={id:'able-Field-control',kitOK:true,aa:true};
  const part={id:'able-DateSegment',datePart:true,kitOK:false,aa:true};
  const run=(...targets)=>gate([...rows,{...rows[0],targets,forced:{targets,focus:[]}}]);
  assert.deepEqual(run(field,part),[0,[]]);
  assert.deepEqual(run(field,{...part,aa:false,spaced:true}),[0,[]]);
  assert.equal(run({...field,kitOK:false},part)[1][0].issue,'kit able-Field-control');
  for(const id of ['able-DateSegment','able-Field-input'])
    assert.equal(run(field,{...part,id,aa:false})[1][0].issue,'size '+id);
  assert.equal(run(field,{...part,datePart:false})[0],1);
});

test('one increased count fails only the affected variant',()=>{
  const bad={...rows[8],narrow:{...layout,overflow:1}};
  assert.deepEqual(gate([...rows,bad]),[1,[{key:bad.key,issue:'narrow/overflow',n:1,previous:0}]]);
});
test('a play exception fails even when storyFinished reports success',()=>{
  const bad={...rows[4],error:'expected a focused dialog'};
  assert.deepEqual(gate([...rows,bad]),[1,[{key:bad.key,issue:'story',n:1,previous:0}]]);
});

test('incomplete contrast stays visible separately from violations',()=>{
  const contrastReview=[{id:'color-contrast',nodes:[{target:['.label'],reasons:['Pseudo-element']}] }];
  assert.deepEqual(gate([...rows,{...rows[0],contrastReview}]),[0,[]]);
  assert.deepEqual(JSON.parse(readFileSync(join(root,'contrast-review.json'))),[
    {key:rows[0].key,rules:contrastReview}
  ]);
  assert.match(readFileSync(join(root,'summary.txt'),'utf8'),/1 cases, 1 nodes/);
});

test('a readable label can identify a control with a decorative edge only at ordinary contrast',()=>{
  const b={id:'action',border:1.7,inset:null,fill:1,label:'text',ink:4.5,essential:false};
  const testEdges=(boundaries,highEdges=[])=>gate([...rows,{...rows[0],boundaries,highEdges}]);
  assert.deepEqual(testEdges([b,{...b,label:'icon',ink:3}]),[0,[]]);
  assert.equal(JSON.parse(readFileSync(join(root,'review.json')))[0].review.length,2);
  const field={...b,essential:true,readonlyInk:4.5};
  const checked={...b,essential:true,checkInk:3};
  const day={...b,essential:true,range:{end:false,marked:true,ink:4.5,distinct:true,both:false}};
  assert.deepEqual(testEdges([field,checked,day,{...day,range:{end:true,marked:true,contrast:3}}]),[0,[]]);
  assert.equal(JSON.parse(readFileSync(join(root,'review.json')))[0].review.length,3);
  for(const bad of [{...field,readonlyInk:4.499},{...checked,checkInk:2.99},
    {...day,range:{...day.range,distinct:false}},{...day,range:{...day.range,marked:false}},
    {...day,range:{end:true,marked:true,contrast:2.999}}]) assert.equal(testEdges([bad])[0],1);
  assert.equal(testEdges([],[field,checked])[0],1);
  const current={...b,essential:true,heavier:true};
  assert.deepEqual(testEdges([current]),[0,[]]);
  assert.equal(testEdges([{...current,ink:4.499}])[0],1);
  assert.equal(testEdges([],[current])[0],1);
  assert.equal(testEdges([],[{...b,high:true,requiresEdge:true,border:null}])[0],1);
  assert.deepEqual(testEdges([],[{...b,high:true,ghostRest:true}]),[0,[]]);
  const [status,issues]=testEdges([
    {...b,ink:4.499},{...b,label:'icon',ink:2.999},{...b,essential:true},
    {...b,high:true},{...b,label:undefined},{...b,border:3}
  ],[b]);
  assert.equal(status,1);
  assert.deepEqual(issues.map(i=>[i.issue,i.n]),[['edge action',3],['essential/edge action',1],['high/edge action',2]]);
});

test('chart decisions are bounded by story, part, variant and count',()=>{
  const run=(story,part,n,index=0)=>gate(rows.map((row,i)=>({
    ...row,key:row.key.replace(id,story),
    narrow:{...layout,overlap:i===index?Array(n).fill(part):[]}
  })),story);
  const story='components-charts--compare';
  assert.deepEqual(run(story,'span/span',3),[0,[]]);
  assert.equal(run(story,'span/span',4)[1][0].previous,3);
  assert.equal(run(story,'span/span',3,2)[1][0].previous,2);
  assert.equal(run(story,'able-Text/able-Chart-key',1)[0],1);
  assert.equal(run('components-charts--another','span/span',1)[0],1);
});

test('selected toggles need a cue even when the button has no edge at all',()=>{
  const off={id:'able-Button',label:'text',ink:7,essential:false,fill:1,border:1.5,inset:null};
  const on={...off,essential:true,requiresEdge:true,border:null};
  const run=b=>gate([...rows,{...rows[0],boundaries:[b]}]);
  assert.deepEqual(run(off),[0,[]]);
  assert.equal(run(on)[1][0].issue,'essential/edge able-Button');
  assert.equal(run({...on,fill:2.99})[0],1);
  assert.deepEqual(run({...on,fill:3}),[0,[]]);
  assert.equal(run({...off,id:'able-Radio-box',essential:true})[0],1);
});

test('a recorded HelpTip shortfall never allows a smaller or overlapping target',()=>{
  const story='components-helptip--target';
  const base={id:'able-HelpTip',w:48,h:33,kit:48,kitOK:false,aa:true};
  const run=t=>gate(rows.map((r,i)=>({
    ...r,key:r.key.replace(id,story),targets:i===4?[t]:[],forced:{targets:i===4?[t]:[],focus:[]}
  })),story);
  assert.deepEqual(run(base),[0,[]]);
  for(const bad of [{h:23,aa:false},{h:28},{w:47},{overlap:'button'}])
    assert.ok(run({...base,...bad})[1].some(r=>r.issue.startsWith('tip/')));
});

test('a visible texture in print fails the audit',()=>{
  const bad={...rows[0],textures:{count:1,issues:['print page']}};
  assert.deepEqual(gate([...rows,bad]),[1,[{key:bad.key,issue:'texture/print page',n:1,previous:0}]]);
});
