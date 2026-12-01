import test from 'node:test';
import assert from 'node:assert/strict';
import {buildMonthlyResult,normaliseWinnerSelections,monthlyResultHTML,monthlyResultCSV} from '../monthly-results.js';
const month='2026-11',photos={before:{},execution:{},persistence:{}};
const route=(owner,valid=100,planned=100,supervisorId='s')=>({owner,valid,planned,supervisorId,month,date:'2026-11-30'});
const c=(owner,grade,id='c-'+owner,supervisorId='s')=>({id,owner,grade,photos,supervisorId,month,title:'Ilha',clientCode:'123',clientName:'Loja'});
const build=data=>buildMonthlyResult({month,generatedAt:'2026-12-01T15:00:00Z',data:{currentMonth:'2026-12',names:{a:'Ana',b:'Bia',s:'Supervisor'},...data}});
test('soma notas, cumprimento ponderado e bônus antes de verificar mínimo de 150 pontos',()=>{
 const result=build({routes:[route('a',9,10),route('a',10,10)],conquests:[c('a',8),c('a',9,'c2')],winner:{month,selections:{s:{owner:'a',conquestId:'c-a',supervisorId:'s',bonus:50,prize:200}}}});
 const a=result.ranking[0];assert.equal(a.percent,95);assert.equal(a.routePoints,95);assert.equal(a.conquestPoints,17);assert.equal(a.total,162);assert.equal(a.rankingPrize,800);assert.equal(a.conquestPrizes,200);assert.equal(result.totalPrize,1000);assert.equal(result.preliminary,false);
});
test('abaixo de 90% não pontua rota; incompletas e sem nota não pontuam conquistas',()=>{
 const result=build({routes:[route('a',89,100)],conquests:[c('a',null),{...c('a',10,'incomplete'),photos:{before:{}}},c('a',5,'valid')]});assert.equal(result.ranking[0].routePoints,0);assert.equal(result.ranking[0].conquestPoints,5);assert.equal(result.pendingGrades,1);assert.equal(result.incomplete,1);assert.equal(result.totalPrize,0);assert.equal(result.preliminary,true);
});
test('mínimo também impede dinheiro da conquista do mês, preservando bônus de 50',()=>{
 const result=build({routes:[route('a',90,100)],conquests:[c('a',5)],winner:{month,selections:{s:{owner:'a',conquestId:'c-a',bonus:50,prize:200}}}});assert.equal(result.ranking[0].total,145);assert.equal(result.teams[0].prize,0);assert.equal(result.ranking[0].bonus,50);assert.equal(result.totalPrize,0);
});
test('até 12 posições premiadas e empate com diferença de prêmio exige conferência',()=>{
 const owners=Array.from({length:14},(_,i)=>'p'+i),conquests=owners.flatMap(owner=>Array.from({length:6},(_,i)=>c(owner,10,owner+'-'+i)));
 const result=build({routes:owners.map(owner=>route(owner)),conquests});assert.equal(result.winners.length,12);assert.equal(result.totalRankingPrize,3600);assert.ok(result.ranking.every(r=>r.tie));assert.ok(result.warnings.some(w=>w.includes('empate')));
});
test('resultados de outro mês não são misturados e relatório indica escolhas pendentes',()=>{
 const result=build({routes:[route('a'),{...route('b'),month:'2026-12'}],conquests:[c('a',10),{...c('b',10),month:'2026-12'}]});assert.deepEqual(result.ranking.map(r=>r.uid),['a']);assert.equal(result.teams[0].selected,false);assert.equal(result.teams[0].prize,0);assert.equal(result.preliminary,true);
});
test('normaliza escolhas por equipe e formato antigo sem duplicar bônus',()=>{
 const x={owner:'a',conquestId:'c-a',bonus:50,prize:200};const winner={'selections.s':x,selections:{s:{...x,supervisorId:'s'}}};assert.equal(normaliseWinnerSelections(winner).length,1);
 const result=build({routes:[route('a')],conquests:Array.from({length:6},(_,i)=>c('a',10,'c'+i)),winner});assert.equal(result.ranking[0].bonus,50);assert.equal(result.teams[0].prize,200);
 assert.equal(normaliseWinnerSelections({owner:'a',conquestId:'c-a'})[0].bonus,50);
});
test('relatório escapa nomes e exportação CSV neutraliza fórmulas',()=>{
 const result=build({names:{a:'=HYPERLINK("evil")<script>',s:'Equipe & Cia'},routes:[route('a')],conquests:[c('a',10)]});
 const html=monthlyResultHTML(result);assert.ok(html.includes('&lt;script&gt;'));assert.ok(!html.includes('<script>'));assert.ok(monthlyResultCSV(result).includes("'=HYPERLINK"));assert.ok(monthlyResultCSV(result).startsWith('\uFEFF'));
});
