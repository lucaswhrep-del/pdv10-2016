function saveTeamWinner({tx,ref,snapshot,supervisorId,month,selection,fail}){
 const current=snapshot.data()||{},existing=current.selections?.[supervisorId]||current[`selections.${supervisorId}`];
 if(existing)throw fail('already-exists','Você já escolheu a conquista do mês da sua equipe.');
 if(current.owner||Array.isArray(current.placements))throw fail('failed-precondition','O mês possui um fechamento no formato anterior. Procure o administrador.');
 // set com merge recebe um mapa aninhado; nomes de campos com ponto seriam literais.
 tx.set(ref,{month,selections:{[supervisorId]:selection}},{merge:true});
}
module.exports={saveTeamWinner};
