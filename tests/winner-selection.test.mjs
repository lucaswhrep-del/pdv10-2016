import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../functions/winner-selection.js';
const selection={owner:'p',conquestId:'c',supervisorId:'s',prize:200,bonus:50};
const fail=(code,message)=>Object.assign(new Error(message),{code});
test('salva escolha em mapa por equipe e mantém merge sem nomes literais com ponto',()=>{
 let saved;core.saveTeamWinner({tx:{set:(...args)=>saved=args},ref:'winners',snapshot:{data:()=>({month:'2026-11',selections:{other:{owner:'p2'}}})},month:'2026-11',supervisorId:'s',selection,fail});
 assert.deepEqual(saved,['winners',{month:'2026-11',selections:{s:selection}},{merge:true}]);
});
test('impede escolher novamente tanto em formato aninhado quanto formato literal anterior',()=>{
 for(const data of [{selections:{s:selection}},{'selections.s':selection},{owner:'legacy'}])assert.throws(()=>core.saveTeamWinner({tx:{set:()=>assert.fail('Não deve gravar')},ref:'winner',snapshot:{data:()=>data},month:'2026-11',supervisorId:'s',selection,fail}));
});
