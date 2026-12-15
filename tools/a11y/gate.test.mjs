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
test('one increased count fails only the affected variant',()=>{
  const bad={...rows[8],narrow:{...layout,overflow:1}};
  assert.deepEqual(gate([...rows,bad]),[1,[{key:bad.key,issue:'narrow/overflow',n:1,previous:0}]]);
});
test('a play exception fails even when storyFinished reports success',()=>{
  const bad={...rows[4],error:'expected a focused dialog'};
  assert.deepEqual(gate([...rows,bad]),[1,[{key:bad.key,issue:'story',n:1,previous:0}]]);
});
