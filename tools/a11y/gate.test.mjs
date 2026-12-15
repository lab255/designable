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
writeFileSync(join(root,'index.json'),JSON.stringify({entries:{[id]:{id,type:'story'}}}));
const layout={overflow:0,clip:[],overlap:[]};
const clean={
  status:'success',addon:[],violations:[],text:[],targets:[],boundaries:[],motion:[],focus:[],
  forced:{targets:[],focus:[]},normal:layout,spacing:layout,double:layout,narrow:layout
};
const rows=['technical','friendly'].flatMap(l=>['marketing','product','machine']
  .flatMap(p=>['light','dark'].map(s=>({...clean,key:[id,l,p,s].join('/')}))));

function gate(records) {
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
