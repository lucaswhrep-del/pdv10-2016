import {routeScore,complete,currentCampaignMonth} from './domain.js';
export const DEFAULT_RANKING_PRIZES=[800,500,400,300,300,300,200,200,150,150,150,150];
export function normaliseWinnerSelections(winner){
 if(!winner)return [];
 const entries=new Map();
 const add=(value,key)=>{if(value?.owner){const record={...value,supervisorId:value.supervisorId||key||''};entries.set(record.supervisorId||record.conquestId||record.owner,record);}};
 for(const [key,value] of Object.entries(winner))if(key.startsWith('selections.'))add(value,key.slice(11));
 for(const [key,value] of Object.entries(winner.selections||{}))add(value,key);
 if(!entries.size)for(const value of winner.placements||(winner.owner?[winner]:[]))add(value,value.supervisorId);
 return [...entries.values()].map(value=>({...value,prize:Number.isFinite(value.prize)?value.prize:200,bonus:Number.isFinite(value.bonus)?value.bonus:50}));
}
export function buildMonthlyResult({month,data,generatedAt=new Date().toISOString()}){
 if(!/^2026-(09|10|11|12)$/.test(month))throw Error('Selecione um mês válido da campanha.');
 const routes=(data.routes||[]).filter(r=>r.month===month),conquests=(data.conquests||[]).filter(c=>c.month===month),nominations=(data.nominations||[]).filter(n=>n.month===month),names=data.names||{};
 const selections=data.winner?.month&&data.winner.month!==month?[]:normaliseWinnerSelections(data.winner);
 const minimum=data.config?.eligibility?.minimumPoints||150,prizes=data.config?.prizes?.ranking||DEFAULT_RANKING_PRIZES;
 const approved=conquests.filter(c=>complete(c)&&Number.isFinite(c.grade)&&c.grade>=0&&c.grade<=10);
 const rows=[...new Set([...routes,...conquests,...selections].map(r=>r.owner).filter(Boolean))].map(uid=>{
  const days=routes.filter(r=>r.owner===uid),items=approved.filter(c=>c.owner===uid),source=[...days,...conquests.filter(c=>c.owner===uid)][0]||selections.find(s=>s.owner===uid)||{};
  const planned=days.reduce((sum,r)=>sum+r.planned,0),valid=days.reduce((sum,r)=>sum+r.valid,0),route=routeScore(valid,planned);
  const conquestPoints=Math.round(items.reduce((sum,c)=>sum+c.grade,0)*10)/10;
  const chosen=selections.find(s=>s.owner===uid),bonus=chosen?.bonus||0,total=(route.points||0)+conquestPoints+bonus;
  return {uid,name:names[uid]||uid,sourceId:source.sourceId||'',supervisorId:source.supervisorId||'',supervisor:names[source.supervisorId]||'Supervisor não informado',days:days.length,planned,valid,percent:route.percent,routePoints:route.points||0,conquestCount:items.length,conquestPoints,bonus,total,eligible:total>=minimum};
 }).sort((a,b)=>b.total-a.total||a.name.localeCompare(b.name,'pt-BR')||a.uid.localeCompare(b.uid));
 let eligiblePosition=0;
 for(const [i,row] of rows.entries()){row.position=i+1;row.prizePosition=row.eligible?++eligiblePosition:null;row.rankingPrize=row.eligible?(prizes[row.prizePosition-1]||0):0;row.tie=false;}
 // Um nome organiza a exibição, mas não decide um empate com diferença de prêmio.
 for(let i=0;i<rows.length;){let end=i+1;while(end<rows.length&&Math.abs(rows[end].total-rows[i].total)<1e-9)end++;const group=rows.slice(i,end);if(group.length>1&&new Set(group.map(r=>r.rankingPrize)).size>1)group.forEach(r=>r.tie=true);i=end;}
 const teams=[...new Set([...routes,...conquests,...nominations,...selections].map(r=>r.supervisorId).filter(Boolean))].map(uid=>{
  const selection=selections.find(s=>s.supervisorId===uid),person=rows.find(r=>r.uid===selection?.owner),conquest=conquests.find(c=>c.id===selection?.conquestId);
  return {uid,name:names[uid]||uid,selected:!!selection,owner:selection?.owner||null,promoter:person?.name||names[selection?.owner]||'',conquestId:selection?.conquestId||null,title:conquest?.title||'',clientCode:conquest?.clientCode||'',clientName:conquest?.clientName||'',grade:conquest?.grade??null,bonus:selection?.bonus||0,total:person?.total??null,eligible:!!person?.eligible,prize:selection&&person?.eligible?selection.prize:0,nominations:nominations.filter(n=>n.supervisorId===uid).length};
 }).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
 for(const row of rows){row.conquestPrizes=teams.filter(t=>t.owner===row.uid).reduce((sum,t)=>sum+t.prize,0);row.totalPrize=row.rankingPrize+row.conquestPrizes;}
 const pendingGrades=conquests.filter(c=>complete(c)&&!Number.isFinite(c.grade)).length,incomplete=conquests.filter(c=>!complete(c)).length;
 const currentMonth=data.currentMonth||currentCampaignMonth(new Date(generatedAt)),warnings=[];
 if(month>=currentMonth)warnings.push('O mês selecionado ainda está em andamento; os valores podem mudar.');
 if(!routes.length)warnings.push('Não há visitas importadas para este mês.');
 if(pendingGrades)warnings.push(`${pendingGrades} conquistas com três fotos ainda aguardam avaliação.`);
 const pendingTeams=teams.filter(t=>!t.selected);if(pendingTeams.length)warnings.push(`Conquista do Mês ainda não escolhida: ${pendingTeams.map(t=>t.name).join(', ')}.`);
 if(!teams.length)warnings.push('Não há dados de equipes para apuração neste mês.');
 if(rows.some(r=>r.tie))warnings.push('Há empate em posições com premiações diferentes. A ordem por nome é apenas de exibição; valide o desempate antes do pagamento.');
 return {month,generatedAt,minimum,ranking:rows,winners:rows.filter(r=>r.rankingPrize>0),teams,prizes,warnings,preliminary:warnings.length>0,pendingGrades,incomplete,approved:approved.length,nominations:nominations.length,routeDates:[...new Set(routes.map(r=>r.date))].sort(),totalRankingPrize:rows.reduce((sum,r)=>sum+r.rankingPrize,0),totalConquestPrize:teams.reduce((sum,t)=>sum+t.prize,0),totalPrize:rows.reduce((sum,r)=>sum+r.totalPrize,0)};
}
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number=value=>Number(value||0).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1});
const money=value=>Number(value||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const table=(headers,rows)=>`<div class="table-wrap"><table><thead><tr>${headers.map(h=>`<th scope="col">${escape(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(cell=>`<td>${escape(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
export function monthlyResultHTML(result){
 const month=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',month:'long',year:'numeric'}).format(new Date(`${result.month}-15T15:00:00Z`));
 const participantRows=result.ranking.map(r=>[r.position,r.name,r.supervisor,`${r.valid}/${r.planned}`,r.percent===null?'Sem rota':`${number(r.percent)}%`,number(r.routePoints),`${number(r.conquestPoints)} (${r.conquestCount})`,number(r.bonus),number(r.total),!r.eligible?`Abaixo de ${result.minimum} pontos`:r.tie?'Empate a validar':r.rankingPrize?'Premiado no ranking':'Fora das premiações',money(r.rankingPrize),money(r.conquestPrizes),money(r.totalPrize)]);
 const teamRows=result.teams.map(t=>[t.name,t.selected?t.promoter:'Aguardando escolha',t.selected?`${t.title||'Conquista'} · Cliente ${t.clientCode} · ${t.clientName}`:`${t.nominations} indicações`,t.grade===null?'—':number(t.grade),t.selected?`+${number(t.bonus)}`:'—',t.total===null?'—':number(t.total),!t.selected?'Pendente':t.eligible?'Apto à premiação':'Total abaixo do mínimo',money(t.prize)]);
 const winners=result.winners.map(r=>[`${r.prizePosition}º`,r.name,number(r.routePoints),number(r.conquestPoints),number(r.bonus),number(r.total),money(r.rankingPrize),r.tie?'Empate a validar':'Apto']);
 return `<header><p class="eyebrow">PDV NOTA 10 · RESULTADO MENSAL</p><h2>${escape(month)}</h2><p>${result.preliminary?'Apuração preliminar — há pendências para conferir.':'Apuração dos dados cadastrados.'}</p><p>Gerado em ${escape(new Date(result.generatedAt).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}))} · Horário de Brasília</p></header>
 ${result.warnings.length?`<div class="notice"><strong>Pendências da apuração</strong><ul>${result.warnings.map(w=>`<li>${escape(w)}</li>`).join('')}</ul></div>`:''}
 <div class="summary-grid"><div><span>Premiações no ranking</span><b>${escape(money(result.totalRankingPrize))}</b></div><div><span>Conquista do Mês</span><b>${escape(money(result.totalConquestPrize))}</b></div><div><span>Total previsto</span><b>${escape(money(result.totalPrize))}</b></div></div>
 <p>Mínimo para qualquer prêmio em dinheiro: <strong>${result.minimum} pontos</strong>. Rota: pontos a partir de 90% de cumprimento. Conquistas: soma das notas das conquistas completas e avaliadas. Conquista do Mês: bônus de 50 pontos para a escolha registrada de cada equipe.</p>
 <h3>Ganhadores do ranking — premiação prevista</h3>${winners.length?table(['Colocação premiada','Promotor','Rota (pts)','Conquistas (pts)','Bônus (pts)','Total (pts)','Prêmio','Situação'],winners):'<p>Nenhum promotor atingiu os critérios para premiação no ranking.</p>'}
 <h3>Conquista do Mês por equipe</h3>${teamRows.length?table(['Supervisor','Promotor escolhido','Conquista e cliente','Nota','Bônus (pts)','Total do promotor','Situação','Prêmio'],teamRows):'<p>Nenhuma escolha registrada.</p>'}
 <h3>Classificação e composição de pontos de todos os promotores</h3>${participantRows.length?table(['Posição','Promotor','Supervisor','Visitas feitas/previstas','Cumprimento','Rota (pts)','Conquistas: pts (quantidade)','Bônus (pts)','Total (pts)','Situação','Prêmio ranking','Prêmio conquista','Prêmio total'],participantRows):'<p>Nenhum resultado cadastrado no mês.</p>'}
 <h3>Base da apuração</h3><p>Datas de visitas consideradas (${result.routeDates.length}): ${escape(result.routeDates.map(date=>date.split('-').reverse().join('/')).join(', ')||'Nenhuma')}.</p><p>${result.approved} conquistas avaliadas pontuadas; ${result.pendingGrades} completas aguardando nota; ${result.incomplete} incompletas, sem pontuação; ${result.nominations} indicações à Conquista do Mês.</p><p>Este relatório é uma fotografia dos dados no horário acima. Confira as importações, avaliações e escolhas antes de concluir o pagamento. Gerar o relatório não fecha o mês nem escolhe vencedoras.</p>`;
}
export function monthlyResultCSV(result){
 const safe=value=>{let text=String(value??'');if(/^[=+\-@\t\r]/.test(text))text="'"+text;return '"'+text.replace(/"/g,'""')+'"';};
 const rows=[['Mês','Posição','Promotor','Supervisor','Lojas previstas','Lojas realizadas','Cumprimento (%)','Pontos rota','Pontos conquistas','Bônus conquista do mês','Total pontos','Apto (mínimo '+result.minimum+' pts)','Prêmio ranking (R$)','Prêmio conquista (R$)','Prêmio total (R$)','Situação da apuração','Empate a validar','Conquista do Mês escolhida','Cliente da conquista','Nota da conquista']];
 for(const r of result.ranking){const team=result.teams.find(t=>t.owner===r.uid);rows.push([result.month,r.position,r.name,r.supervisor,r.planned,r.valid,r.percent===null?'':number(r.percent),number(r.routePoints),number(r.conquestPoints),number(r.bonus),number(r.total),r.eligible?'Sim':'Não',r.rankingPrize,r.conquestPrizes,r.totalPrize,result.preliminary?'Preliminar':'Dados apurados',r.tie?'Sim':'Não',team?.title||'',team?`${team.clientCode} ${team.clientName}`:'',team?.grade===null||team?.grade===undefined?'':number(team.grade)]);}
 return '\uFEFF'+rows.map(row=>row.map(safe).join(';')).join('\r\n');
}
