import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareRouteBatch,saveRouteBatch} from '../import-utils.js';
const file=name=>({name});
const report=(date,ids=['1'],team='WH')=>({date,month:date.slice(0,7),team,warnings:[],promoters:ids.map(sourceId=>({sourceId,errors:[],planned:5,valid:4}))});
test('previews valid PDFs with separate dates and keeps file-level errors',async()=>{
 let lookups=0;
 const r=await prepareRouteBatch(['a.pdf','bad.pdf','b.pdf','repeat.pdf','team.pdf','old.pdf'].map(file),{
 readRoutes:async f=>{if(f.name==='bad.pdf')throw Error('PDF ilegível');return ({'a.pdf':report('2026-12-12',['1','0']),'b.pdf':report('2026-12-13'),'repeat.pdf':report('2026-12-12'),'team.pdf':report('2026-12-12',['2'],'Interior'),'old.pdf':report('2027-01-01')})[f.name];},
 resolveRoute:async id=>{lookups++;return id==='0'?null:{owner:'user'+id};}});
 assert.deepEqual(r.map(x=>x.state),['ready','error','ready','error','ready','error']);
 assert.equal(r[0].skipped.length,1);assert.equal(lookups,3);
 assert.equal(r[4].rows[0].date,'2026-12-12');assert.equal(r[4].rows[0].team,'Interior');
});
test('checks batch size and duplicate promoter within one report',async()=>{
 await assert.rejects(prepareRouteBatch(Array.from({length:21},(_,i)=>file(i)),{}),/20 PDFs/);
 const [r]=await prepareRouteBatch([file('a.pdf')],{readRoutes:async()=>report('2026-12-12',['1','1']),resolveRoute:async()=>({owner:'a'})});
 assert.equal(r.state,'error');assert.match(r.error,/mais de uma vez/);
});
test('keeps confirmed chunks and continues to a different file after an error',async()=>{
 const entries=[{state:'ready',saved:0,rows:Array(101).fill('x')},{state:'ready',saved:0,rows:['ok']},{state:'error',rows:['skip']}];
 const calls=[];
 await saveRouteBatch(entries,{save:async rows=>{calls.push(rows.length);if(rows.length===1&&rows[0]==='x')throw Error('Já importado');return {count:rows.length};}});
 assert.deepEqual(calls,[100,1,1]);assert.deepEqual(entries.map(x=>x.state),['partial','saved','error']);assert.equal(entries[0].saved,100);
});
test('requires a server count and stops sending after session changes',async()=>{
 const entries=[{state:'ready',saved:0,rows:['x']},{state:'ready',saved:0,rows:['y']}];let active=true;
 await saveRouteBatch(entries,{current:()=>active,save:async()=>{active=false;return {};}});
 assert.equal(entries[0].state,'unconfirmed');assert.equal(entries[0].saved,0);assert.equal(entries[1].state,'ready');
});
