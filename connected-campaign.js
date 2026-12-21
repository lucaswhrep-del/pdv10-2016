import {buildMonthlyResult,normaliseWinnerSelections} from './monthly-results.js';
import {attachMonthlyResults} from './monthly-results-ui.js';
import {routeScore,canCapture,persistenceDue,currentCampaignMonth} from './domain.js';import {compressCapture} from './photo.js?v=20260915-2';
const $=s=>document.querySelector(s),stages={before:'Antes',execution:'Execução',persistence:'Após 6 dias'};
export function attachCampaign(getSession){let profile=null,busy=false,promoterView='overview',data={routes:[],conquests:[],nominations:[],winner:null,config:null,names:{}},routeBatch=[],routeVersion=0,routeAdminUid=null,routeOperation=null,target=null,stream=null,evidenceObjectUrl=null;const status=$('#campaign-status');
 const monthlyResults=attachMonthlyResults({getProfile:()=>profile,getSession,getMonth:()=>$('#campaign-month').value});
 function lock(v){busy=v;for(const b of $('#campaign-panel').querySelectorAll('button')){if(v){b.dataset.lockDisabled=String(b.disabled);b.disabled=true;}else if('lockDisabled'in b.dataset){b.disabled=b.dataset.lockDisabled==='true';delete b.dataset.lockDisabled;}}}
 const make=(tag,text,cls)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x;},money=value=>Number(value).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}),winnerSelections=()=>normaliseWinnerSelections(data.winner);
 let activePromoter='';
 const activeFilters={promoter:'all',supervisor:'ready'},activeSearch={promoter:'',supervisor:''},isComplete=c=>Object.keys(stages).every(stage=>c.photos?.[stage]),normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 function updateCaptureAvailability(){
  if(profile?.role!=='promoter')return;
  const cards=[...$('#campaign-role-actions').querySelectorAll('.campaign-item')];
  for(const [index,card] of cards.entries()){
   const c=data.conquests[index];if(!c)continue;
   const photos=Object.fromEntries(Object.entries(c.photos||{}).map(([k,p])=>[k,{...p,at:p.at?.toDate?p.at.toDate().toISOString():p.at}]));
   for(const button of card.querySelectorAll('button[data-capture]')){
    const stage=button.dataset.capture.split('|')[1];if(photos[stage])continue;
    const enabled=canCapture({photos},stage,Date.now());
    if(busy&&'lockDisabled'in button.dataset)button.dataset.lockDisabled=String(!enabled);else button.disabled=!enabled;
    if(stage!=='persistence')continue;
    let hint=card.querySelector('.persistence-release');
    if(!hint){hint=make('p','','muted persistence-release');button.closest('.task').after(hint);}
    const due=persistenceDue(photos.execution?.at);
    hint.textContent=!photos.execution?'Registre a foto de Execução para iniciar o prazo de 6 dias.':due===null?'Não foi possível identificar a data de execução. Atualize os dados; se persistir, informe a administração.':enabled?'Terceira foto liberada. Toque em Abrir câmera; não é necessária aprovação do supervisor.':`Terceira foto liberada em ${new Date(due).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})} (horário de Brasília), após 6 dias completos da execução. Não depende de aprovação do supervisor.`;
   }
   if(!isComplete(c))for(const p of card.querySelectorAll('p.muted'))if(p.textContent==='Aguardando avaliação.')p.textContent='Em andamento. A avaliação do supervisor ocorre após confirmar as três fotos.';
  }
 }
 setInterval(()=>{if(!busy&&!document.hidden)updateCaptureAvailability();},15000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!busy)updateCaptureAvailability();});
 function conquestStatus(c,role){if(role==='promoter'){if(c===data.conquests[0])updateCaptureAvailability();if(c.nominated)return ['nominated','Indicada no mês'];if(Number.isFinite(c.grade))return ['graded','Avaliada'];if(isComplete(c))return ['review','Aguardando avaliação'];return ['incomplete','Em andamento'];}if(Number.isFinite(c.grade))return ['graded','Avaliada'];if(isComplete(c))return ['ready','Pronta para avaliar'];return ['incomplete','Incompleta'];}
 function addStatusFilter(box,role){
  const cards=[...box.querySelectorAll('.campaign-item')];if(!cards.length)return;
  const supervisor=role==='supervisor';
  cards.forEach((card,index)=>{const c=data.conquests[index],[key,label]=conquestStatus(c,role);card.dataset.owner=c.owner;card.dataset.status=key;card.dataset.complete=String(isComplete(c));card.dataset.search=normalize([c.clientCode,c.clientName,c.title,data.names[c.owner]].join(' '));card.prepend(make('span',label,`status-chip status-${key}`));});
  const toolbar=make('div',undefined,'conquest-toolbar'),count=make('strong','','conquest-count'),searchLabel=make('label',supervisor?'Buscar promotor ou cliente':'Buscar cliente'),search=document.createElement('input'),statusLabel=make('label','Filtrar por status'),select=document.createElement('select'),empty=make('p','Nenhuma conquista encontrada com estes filtros.','empty-state filter-empty');
  search.type='search';search.placeholder=supervisor?'Nome do promotor, cliente ou código':'Nome ou código do cliente';search.value=activeSearch[role];
  const options=supervisor?[['ready','Prontas para avaliar'],['incomplete','Em andamento'],['graded','Avaliadas'],['all','Todas']]:promoterView==='complete'?[['all','Todas concluídas'],['review','Aguardando avaliação'],['graded','Avaliadas'],['nominated','Indicada no mês']]:[['all','Todas em andamento']];
  if(!options.some(([value])=>value===activeFilters[role]))activeFilters[role]=supervisor?'ready':'all';
  for(const [value,text] of options){const option=document.createElement('option');option.value=value;option.textContent=supervisor?`${text} (${cards.filter(c=>value==='all'||c.dataset.status===value).length})`:text;select.append(option);}select.value=activeFilters[role];
  const ownerLabel=make('label','Promotor da equipe'),ownerSelect=document.createElement('select');
  if(supervisor){
   const all=make('option','Todos os promotores');all.value='';ownerSelect.append(all);
   const owners=[...new Set(data.conquests.map(c=>c.owner))].sort((a,b)=>String(data.names[a]||a).localeCompare(String(data.names[b]||b),'pt-BR'));
   for(const uid of owners){const ready=cards.filter(c=>c.dataset.owner===uid&&c.dataset.status==='ready').length,option=make('option',`${data.names[uid]||uid} · ${ready} prontas`);option.value=uid;ownerSelect.append(option);}
   if(!owners.includes(activePromoter))activePromoter='';ownerSelect.value=activePromoter;ownerLabel.append(ownerSelect);
  }
  const apply=()=>{activeFilters[role]=select.value;activeSearch[role]=search.value;if(supervisor)activePromoter=ownerSelect.value;const query=normalize(search.value);let visible=0;for(const card of cards){const belongs=role!=='promoter'||(promoterView==='progress'?card.dataset.complete==='false':promoterView==='complete'?card.dataset.complete==='true':true),matchesStatus=select.value==='all'||card.dataset.status===select.value,matchesSearch=!query||card.dataset.search.includes(query),matchesOwner=!supervisor||!ownerSelect.value||card.dataset.owner===ownerSelect.value;card.hidden=!(belongs&&matchesStatus&&matchesSearch&&matchesOwner);if(!card.hidden)visible++;}count.textContent=`${visible} ${visible===1?'conquista':'conquistas'}`;empty.hidden=visible!==0;};
  select.onchange=apply;search.oninput=apply;ownerSelect.onchange=apply;searchLabel.append(search);statusLabel.append(select);toolbar.append(count);if(supervisor)toolbar.append(ownerLabel);toolbar.append(searchLabel,statusLabel);box.insertBefore(toolbar,cards[0]);box.insertBefore(empty,cards[0]);
  if(supervisor){toolbar.classList.add('supervisor-toolbar');const ready=cards.filter(c=>c.dataset.status==='ready').length,incomplete=cards.filter(c=>c.dataset.status==='incomplete').length,graded=cards.filter(c=>c.dataset.status==='graded').length;box.insertBefore(make('p',`Equipe neste mês: ${cards.length} conquistas · ${ready} prontas para avaliar · ${incomplete} em andamento · ${graded} avaliadas. As conquistas com três fotos aparecem em Prontas para avaliar.`,'notice'),toolbar);}
  apply();
 }
 function applyPromoterView(){const promoter=profile?.role==='promoter',tabs=$('#promoter-campaign-tabs');tabs.hidden=!promoter;if(!promoter){$('#campaign-summary').hidden=false;$('#prize-summary').hidden=false;$('#campaign-role-actions').hidden=false;return;}for(const button of tabs.querySelectorAll('button')){const active=button.dataset.campaignView===promoterView;button.classList.toggle('active',active);button.setAttribute('aria-selected',String(active));}$('#campaign-summary').hidden=promoterView!=='overview';$('#daily-wrap').hidden=promoterView!=='overview';$('#prize-summary').hidden=promoterView!=='overview';$('#campaign-role-actions').hidden=promoterView==='overview';$('#conquest-create').hidden=promoterView!=='progress';}
 function render(){const monthNote=$('#conquest-month-note')||make('p','','notice');monthNote.id='conquest-month-note';const activeMonth=data.currentMonth||currentCampaignMonth();monthNote.textContent=`Mês de cadastro automático: ${activeMonth.slice(5)}/${activeMonth.slice(0,4)}. Novas conquistas são registradas apenas no mês vigente (horário de Brasília).`;if(!monthNote.parentNode)$('#conquest-create').prepend(monthNote);const valid=data.routes.reduce((s,r)=>s+(+r.valid||0),0),planned=data.routes.reduce((s,r)=>s+(+r.planned||0),0),score=routeScore(valid,planned),graded=data.conquests.filter(c=>Number.isFinite(c.grade)),conquestPoints=Math.round(graded.reduce((s,c)=>s+c.grade,0)*10)/10,bonus=winnerSelections().filter(p=>p.owner===profile.uid).reduce((s,p)=>s+(p.bonus||0),0),total=(score.points||0)+conquestPoints+bonus,prizes=data.config?.prizes,minimum=data.config?.eligibility?.minimumPoints||150;$('#campaign-route').textContent=score.percent===null?'—':`${score.percent.toFixed(1)}%`;$('#campaign-stores').textContent=`${valid} de ${planned} lojas`;$('#campaign-conquests').textContent=data.conquests.length;$('#campaign-points').textContent=conquestPoints;$('#campaign-total').textContent=total.toFixed(1);$('#campaign-eligibility').textContent=total>=minimum?'Apto à premiação':`Faltam ${(minimum-total).toFixed(1)} pontos para ficar apto`;$('#prize-summary').textContent=prizes?`Elegibilidade: mínimo de ${minimum} pontos para receber qualquer premiação. Ranking: ${prizes.ranking.map((v,i)=>`${i+1}º ${money(v)}`).join(' · ')} | Conquista do mês de cada equipe: ${money(prizes.conquest[0])} e +50 pontos`:'Premiação indisponível.';renderDetails();const box=$('#campaign-role-actions');box.replaceChildren();
  if(profile.role==='promoter'){box.append(make('h3',promoterView==='complete'?'Conquistas concluídas':'Conquistas em andamento'));box.append(make('p',promoterView==='complete'?'Confira as três fotos, acompanhe a avaliação e escolha uma conquista avaliada para concorrer à Conquista do Mês.':'Complete as fotos Antes, Execução e Após 6 dias. Ao confirmar a terceira foto, a conquista será movida para Concluídas.','muted'));if(!data.conquests.length)box.append(make('p','Você ainda não criou uma conquista neste mês.','empty-state'));for(const c of data.conquests){const card=make('article',undefined,'campaign-item');card.append(make('h3',c.title),make('p',`Cliente ${c.clientCode} · ${c.clientName||'Cliente'} · ${c.clientDistrict||'Bairro não informado'} · ${c.clientCity||'Cidade não informada'}`,'client-meta'));for(const stage of Object.keys(stages)){const row=make('div',undefined,'task');row.append(make('span',`${stages[stage]}: ${c.photos?.[stage]?'confirmada':'pendente'}`));if(c.photos?.[stage]){const actions=make('div',undefined,'evidence-buttons'),view=make('button','Ver foto');view.dataset.photo=`${c.id}|${stage}`;actions.append(view);const replaceAllowed=c.grade===null&&((stage==='before'&&!c.photos?.execution)||(stage==='execution'&&!c.photos?.persistence)||stage==='persistence');if(replaceAllowed){const replace=make('button','Substituir foto');replace.dataset.capture=`${c.id}|${stage}`;actions.append(replace);}row.append(actions);}else{const b=make('button','Abrir câmera');b.dataset.capture=`${c.id}|${stage}`;const photos=Object.fromEntries(Object.entries(c.photos||{}).map(([k,p])=>[k,{...p,at:p.at?.toDate?p.at.toDate().toISOString():p.at}]));b.disabled=!canCapture({photos},stage,Date.now());row.append(b);}card.append(row);}card.append(make('p',c.grade===null?'Aguardando avaliação.':`Nota: ${c.grade}`,'muted'));if(c.nominated)card.append(make('p','Esta conquista está concorrendo à Conquista do Mês.','winner'));else if(c.grade!==null&&!data.nominations.length){const b=make('button','Escolher esta conquista para concorrer no mês','primary');b.dataset.nominate=c.id;card.append(b);}box.append(card);}}
  if(profile.role==='supervisor'){box.append(make('h3','Avaliar conquistas da minha equipe'));box.append(make('p','Abra as três evidências e atribua uma nota de 0 a 10. Somente promotores vinculados a você aparecem aqui.','muted'));if(!data.conquests.length)box.append(make('p','Ainda não há conquistas enviadas pela sua equipe neste mês.','empty-state'));for(const c of data.conquests){const card=make('article',undefined,'campaign-item'),complete=isComplete(c);card.append(make('h3',`${data.names[c.owner]||c.owner} · ${c.title} · ${c.clientName||c.clientCode}`),make('p',`Cliente ${c.clientCode} · ${c.clientName||'Cliente'} · Criada em ${c.createdAt?new Date(c.createdAt?.toDate?c.createdAt.toDate():c.createdAt).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'}):'data não informada'}`,'client-meta'),make('p',complete?'Pronta para avaliação: 3 de 3 fotos confirmadas.':`Fotos confirmadas: ${Object.keys(stages).filter(s=>c.photos?.[s]).length}/3. Falta: ${Object.keys(stages).filter(s=>!c.photos?.[s]).map(s=>stages[s]).join(', ')}. A nota será liberada após completar as três fotos.`,'muted'));const photos=make('div',undefined,'evidence-buttons');for(const s of Object.keys(stages))if(c.photos?.[s]){const b=make('button',`Ver ${stages[s]}`);b.dataset.photo=`${c.id}|${s}`;photos.append(b);}card.append(photos);if(complete&&c.grade===null){const f=make('form',undefined,'grade-form');f.dataset.review=c.id;const label=make('label','Nota de 0 a 10');const i=document.createElement('input');i.name='grade';i.type='number';i.min=0;i.max=10;i.step=.1;i.required=true;label.append(i);f.append(label,make('button','Confirmar nota','primary'));card.append(f);}else if(c.grade!==null)card.append(make('b',`Nota registrada: ${c.grade}`));box.append(card);}box.append(make('h3','Conquista do mês da minha equipe'));const selected=winnerSelections().find(x=>x.supervisorId===profile.uid);if(selected)box.append(make('p',`${data.names[selected.owner]||selected.owner} · ${money(selected.prize)} · +${selected.bonus} pontos`,'winner'));else if(data.nominations.length){const f=make('form',undefined,'form-grid');f.id='winner-form';const wrap=make('label','Conquista indicada'),s=document.createElement('select');s.name='conquestId';for(const n of data.nominations){const o=document.createElement('option'),c=data.conquests.find(x=>x.id===n.conquestId);o.value=n.conquestId;o.textContent=`${data.names[n.owner]||n.owner} · ${c?.title||n.conquestId}`;s.append(o);}wrap.append(s);f.append(wrap,make('button','Escolher conquista da equipe','primary'));box.append(f);}else box.append(make('p','Sua equipe ainda não enviou indicações neste mês.','muted'));}
  if(profile.role==='admin'){
   box.append(make('h3','Conquistas indicadas para Conquista do Mês'));
   box.append(make('p',`${data.nominations.length} ${data.nominations.length===1?'indicação registrada':'indicações registradas'} no mês selecionado. Confira as fotos e os dados das conquistas escolhidas pelos promotores. A vencedora de cada equipe é definida pelo respectivo supervisor.`,'muted'));
   if(!data.nominations.length)box.append(make('p','Nenhum promotor indicou uma conquista neste mês.','empty-state'));
   const teams=[...new Set(data.nominations.map(n=>n.supervisorId))].sort((a,b)=>String(data.names[a]||a).localeCompare(String(data.names[b]||b),'pt-BR'));
   for(const uid of teams){
    const nominations=data.nominations.filter(n=>n.supervisorId===uid).sort((a,b)=>String(data.names[a.owner]||a.owner).localeCompare(String(data.names[b.owner]||b.owner),'pt-BR'));
    box.append(make('h3',`Equipe de ${data.names[uid]||'Supervisor não identificado'} · ${nominations.length} ${nominations.length===1?'indicação':'indicações'}`));
    for(const n of nominations){
     const c=data.conquests.find(c=>c.id===n.conquestId),card=make('article',undefined,'campaign-item');
     card.append(make('span','Indicada para Conquista do Mês','status-chip status-nominated'),make('h3',data.names[n.owner]||'Promotor não identificado'));
     if(!c){card.append(make('p','Não foi possível localizar os detalhes desta conquista. Atualize os resultados ou solicite a conferência do cadastro.','notice'));box.append(card);continue;}
     card.append(make('strong',c.title),make('p',`Cliente ${c.clientCode} · ${c.clientName||'Cliente'} · ${c.clientDistrict||'Bairro não informado'} · ${c.clientCity||'Cidade não informada'}`,'client-meta'),make('p',`Nota: ${Number.isFinite(c.grade)?c.grade:'Ainda não avaliada'} · Indicada em ${n.createdAt?new Date(n.createdAt?.toDate?n.createdAt.toDate():n.createdAt).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'data não informada'}`,'muted'));
     const photos=make('div',undefined,'evidence-buttons');
     for(const stage of Object.keys(stages))if(c.photos?.[stage]){const button=make('button',`Ver ${stages[stage]}`);button.type='button';button.dataset.photo=`${c.id}|${stage}`;photos.append(button);}
     card.append(photos);if(!isComplete(c))card.append(make('p','Atenção: há evidência pendente nesta conquista indicada.','notice'));
     if(winnerSelections().some(p=>p.conquestId===c.id&&p.supervisorId===uid))card.append(make('p','Escolhida como Conquista do Mês da equipe.','winner'));
     box.append(card);
    }
   }
   box.append(make('h3','Vencedoras escolhidas por equipe'));const selections=winnerSelections();
   if(selections.length)for(const p of selections)box.append(make('p',`${data.names[p.supervisorId]||'Supervisor'}: ${data.names[p.owner]||p.owner} · ${money(p.prize)} · +${p.bonus||0} pontos`,'winner'));
   else box.append(make('p','Nenhum supervisor realizou a escolha neste mês.','muted'));
  }if(profile.role==='promoter'||profile.role==='supervisor')addStatusFilter(box,profile.role);applyPromoterView();}
 function renderDetails(){const daily=$('#route-daily'),ranking=$('#campaign-ranking');daily.replaceChildren();ranking.replaceChildren();if(profile.role==='promoter'){for(const r of [...data.routes].sort((a,b)=>a.date.localeCompare(b.date))){const p=r.planned?r.valid/r.planned*100:0,tr=document.createElement('tr');for(const v of [r.date.split('-').reverse().join('/'),r.planned,r.valid,`${p.toFixed(1)}%`])tr.append(make('td',v));daily.append(tr);}$('#daily-wrap').hidden=false;}else $('#daily-wrap').hidden=true;const result=buildMonthlyResult({month:$('#campaign-month').value,data});for(const x of result.ranking){const tr=document.createElement('tr'),eligibility=x.eligible?(x.tie?'Empate a validar':x.rankingPrize?`Apto · ${money(x.rankingPrize)}`:'Apto · fora das 12 premiações'):`Não apto · faltam ${(result.minimum-x.total).toFixed(1)} pts`;for(const value of [x.position,x.name,x.percent===null?'Sem rota':`${x.percent.toFixed(1)}% · ${x.routePoints.toFixed(1)} pts`,x.conquestPoints.toFixed(1),x.bonus,x.total.toFixed(1),eligibility])tr.append(make('td',value));ranking.append(tr);}$('#ranking-wrap').hidden=profile.role==='promoter';}
 async function load(){if(!profile||busy)return;lock(true);try{data=await getSession().campaign.dashboard($('#campaign-month').value);if(profile.role==='promoter'&&data.currentMonth&&[...$('#campaign-month').options].some(o=>o.value===data.currentMonth)&&$('#campaign-month').value!==data.currentMonth){$('#campaign-month').value=data.currentMonth;data=await getSession().campaign.dashboard(data.currentMonth);}render();status.textContent=data.routes.length||data.conquests.length?'Dados reais atualizados.':'Nenhum roteiro ou conquista neste mês.';}catch(e){status.textContent=e.message||'Falha ao carregar.';}finally{lock(false);}}
 $('#promoter-campaign-tabs').onclick=e=>{const button=e.target.closest('button[data-campaign-view]');if(!button||busy)return;promoterView=button.dataset.campaignView;activeFilters.promoter='all';render();};
 const historySection=make('section',undefined,'spaced'),historyButton=make('button','Consultar datas importadas'),historyResult=make('div');
 historyButton.type='button';historyResult.setAttribute('aria-live','polite');
 historySection.append(make('h3','Datas de visitas já importadas'),make('p','Consulte o mês selecionado acima. A data das visitas é a que consta dentro do PDF, e pode ser diferente do nome do arquivo.','muted'),historyButton,historyResult);
 $('#route-admin').append(historySection);
 let historyRequest=0;
 $('#campaign-month').addEventListener('change',()=>{historyRequest++;historyResult.replaceChildren();historyButton.disabled=false;});
 historyButton.onclick=async()=>{
  if(profile?.role!=='admin')return;
  const request=++historyRequest,month=$('#campaign-month').value,uid=profile.uid;
  historyButton.disabled=true;historyResult.replaceChildren(make('p','Consultando datas importadas…','muted'));
  try{
   const days=await getSession().campaign.routeHistory(month);
   if(request!==historyRequest||profile?.uid!==uid||profile?.role!=='admin'||$('#campaign-month').value!==month)return;
   historyResult.replaceChildren(make('p',`${month.slice(5)}/${month.slice(0,4)}: ${days.length} ${days.length===1?'data com visitas importadas':'datas com visitas importadas'}.`));
   if(!days.length){historyResult.append(make('p','Nenhuma visita importada para este mês.','empty-state'));return;}
   const wrap=make('div',undefined,'table-wrap'),table=make('table'),head=document.createElement('thead'),headers=document.createElement('tr'),body=document.createElement('tbody');
   for(const text of ['Data das visitas','Promotores com registro','Lojas previstas','Lojas realizadas','Última importação da data','Ações']){const th=make('th',text);th.scope='col';headers.append(th);}head.append(headers);
   for(const day of days){
    const tr=document.createElement('tr'),dateLabel=day.date.split('-').reverse().join('/');
    for(const value of [dateLabel,day.promoters,day.planned,day.valid,day.importedAt?new Date(day.importedAt).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'Não registrada'])tr.append(make('td',value));
    const cell=make('td'),remove=make('button','Excluir visitas desta data');remove.type='button';remove.setAttribute('aria-label',`Excluir visitas de ${dateLabel}`);
    remove.onclick=async()=>{
     if(busy||profile?.role!=='admin'||profile.uid!==uid||$('#campaign-month').value!==month)return;
     if(!window.confirm(`Excluir as visitas de ${dateLabel}?\n\nSerão removidos os registros de ${day.promoters} promotores: ${day.planned} lojas previstas e ${day.valid} realizadas. Esses registros deixarão de contar no cumprimento de rota e na pontuação.\n\nA exclusão abrange todos os registros desta data, mesmo que tenham sido enviados em mais de uma importação. Você poderá importar o PDF correto novamente.\n\nConfirmar exclusão?`))return;
     lock(true);status.textContent=`Excluindo visitas de ${dateLabel}…`;
     try{
      const result=await getSession().campaignActions.deleteRouteImport({date:day.date,confirmationDate:day.date,expectedCount:day.promoters});
      historyRequest++;historyResult.replaceChildren();lock(false);await load();
      if(profile?.uid===uid&&profile?.role==='admin'&&$('#campaign-month').value===month)await historyButton.onclick();
      status.textContent=`Visitas de ${dateLabel} excluídas: ${result.count} registros removidos. O PDF correto pode ser importado novamente.`;
     }catch(error){status.textContent=error.message||'Não foi possível excluir. Consulte o histórico antes de tentar novamente.';}finally{lock(false);}
    };
    cell.append(remove);tr.append(cell);body.append(tr);
   }
   table.append(head,body);wrap.append(table);historyResult.append(wrap,make('p','Horários de importação em Brasília. A presença de uma data confirma os registros salvos; não garante que todos os promotores do PDF foram importados.','muted'));
  }catch(error){if(request===historyRequest&&profile?.uid===uid)historyResult.replaceChildren(make('p',error.message||'Não foi possível consultar as datas. Tente novamente.','notice'));}
  finally{if(request===historyRequest)historyButton.disabled=false;}
 };
 $('#campaign-refresh').onclick=load;$('#campaign-month').onchange=()=>{activeSearch.promoter='';activeSearch.supervisor='';load();};
 $('#conquest-form').onsubmit=async e=>{e.preventDefault();lock(true);try{await getSession().campaignActions.createConquest({month:data.currentMonth||currentCampaignMonth(),clientCode:e.target.clientCode.value.trim(),title:e.target.title.value.trim()});e.target.reset();lock(false);await load();}catch(x){status.textContent=x.message;lock(false);}};
 const routeForm=$('#route-form'),routePreview=$('#route-preview'),routeConfirm=$('#route-confirm'),routeResults=$('#route-file-results');
 function renderRouteBatch(message){
  routePreview.textContent=message;
  routeResults.hidden=!routeBatch.length;
  routeResults.replaceChildren(...routeBatch.map(entry=>{
   const date=entry.date?entry.date.split('-').reverse().join('/'):'',meta=date?` · ${date} · Equipe ${entry.team}`:'';
   const skipped=entry.skipped?.length?` Sem cadastro, ignorados: ${entry.skipped.map(x=>`${x.sourceId} - ${x.name}`).join('; ')}.`:'';
   const warnings=entry.warnings?.length?` Avisos: ${entry.warnings.join(' ')}`:'';
   const labels={ready:`${entry.rows.length} registros prontos`,saved:`${entry.saved} registros gravados`,partial:`${entry.saved} de ${entry.rows.length} registros com gravação confirmada`,error:'Não importado',unconfirmed:'Gravação não confirmada'};
   return make('li',`${entry.name}${meta}: ${labels[entry.state]}.${entry.error?` ${entry.error}`:''}${skipped}${warnings}`);
  }));
  const ready=routeBatch.filter(x=>x.state==='ready').length;
  routeConfirm.disabled=busy||!ready;
  routeConfirm.textContent=ready?`Confirmar importação (${ready} ${ready===1?'PDF':'PDFs'})`:'Confirmar importação';
 }
 routeForm.elements.file.onchange=()=>{
  routeVersion++;routeBatch=[];
  const count=routeForm.elements.file.files.length;
  renderRouteBatch(count?`${count} ${count===1?'PDF selecionado.':'PDFs selecionados.'} Clique em Ler e conferir.`:'');
 };
 routeForm.onsubmit=async e=>{
  e.preventDefault();if(busy||profile?.role!=='admin')return;
  const files=Array.from(routeForm.elements.file.files),version=++routeVersion,uid=profile.uid,session=getSession();
  const current=()=>version===routeVersion&&profile?.role==='admin'&&profile.uid===uid&&getSession()===session;
  routeBatch=[];renderRouteBatch('Lendo relatórios…');routeOperation='read';lock(true);routeForm.elements.file.disabled=true;
  let message='';
  try{
   const [{readRoutes},{prepareRouteBatch}]=await Promise.all([import('./importers.js'),import('./import-utils.js?v=20261221-route-batch')]);
   const entries=await prepareRouteBatch(files,{readRoutes,resolveRoute:id=>session.campaign.resolveRoute(id),current,
     onProgress:(i,total)=>{if(current())routePreview.textContent=`Lendo relatório ${i} de ${total}…`;}});
   if(!current())return;
   routeBatch=entries;const ready=entries.filter(x=>x.state==='ready').length;
   message=ready?`${ready} de ${entries.length} PDFs prontos. Confira abaixo antes de confirmar. Nada foi gravado.`:'Nenhum PDF pronto para importar. Confira os avisos abaixo.';
  }catch(error){if(current())message=error.message||'Não foi possível ler os relatórios.';}
  finally{routeOperation=null;routeForm.elements.file.disabled=false;lock(false);if(current())renderRouteBatch(message);}
 };
 routeConfirm.onclick=async()=>{
  if(busy||profile?.role!=='admin'||!routeBatch.some(x=>x.state==='ready'))return;
  const version=routeVersion,uid=profile.uid,session=getSession(),entries=routeBatch;
  const current=()=>version===routeVersion&&profile?.role==='admin'&&profile.uid===uid&&getSession()===session;
  routeOperation='save';lock(true);routeForm.elements.file.disabled=true;
  let message='',refresh=false;
  try{
   const {saveRouteBatch}=await import('./import-utils.js?v=20261221-route-batch');
   await saveRouteBatch(entries,{save:async rows=>(await session.campaignActions.importRoutes(rows)).data,current,
      onProgress:(i,total)=>{if(current())renderRouteBatch(`Gravando relatório ${i} de ${total}…`);}});
   if(!current())return;
   const done=entries.filter(x=>x.state==='saved').length, pending=entries.length-done;
   const saved=entries.reduce((total,x)=>total+(x.saved||0),0);refresh=saved>0;
   message=`Gravação concluída: ${done} de ${entries.length} PDFs importados por completo (${saved} registros confirmados).${pending?' Confira os demais resultados abaixo. Consulte o histórico antes de reenviar um PDF com falha de gravação.':''}`;
   routeForm.reset();
   if(refresh){historyRequest++;historyResult.replaceChildren();}
  }catch(error){if(current())message=error.message||'Não foi possível concluir a importação.';}
  finally{routeOperation=null;routeForm.elements.file.disabled=false;lock(false);if(current())renderRouteBatch(message);}
  if(refresh&&current())await load();
 };
 $('#prize-confirm').onclick=async()=>{lock(true);try{await getSession().campaignActions.configurePrizes({month:$('#campaign-month').value});lock(false);await load();status.textContent='Valores oficiais confirmados para o mês.';}catch(x){status.textContent=x.message;lock(false);}};
 $('#campaign-role-actions').onsubmit=async e=>{e.preventDefault();lock(true);try{if(e.target.dataset.review)await getSession().campaignActions.review({conquestId:e.target.dataset.review,grade:e.target.grade.value});if(e.target.id==='winner-form')await getSession().campaignActions.chooseWinner({month:$('#campaign-month').value,conquestId:e.target.conquestId.value});lock(false);await load();}catch(x){status.textContent=x.message;lock(false);}};
 $('#campaign-role-actions').onclick=async e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.photo){const dialog=$('#evidence-dialog'),image=$('#evidence-image'),evidenceStatus=$('#evidence-status');image.hidden=true;evidenceStatus.hidden=false;evidenceStatus.textContent='Carregando foto…';dialog.showModal();try{b.disabled=true;const [conquestId,stage]=b.dataset.photo.split('|'),photo=await getSession().campaignActions.evidence(conquestId,stage),binary=atob(photo.base64),bytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);if(evidenceObjectUrl)URL.revokeObjectURL(evidenceObjectUrl);evidenceObjectUrl=URL.createObjectURL(new Blob([bytes],{type:photo.contentType}));image.src=evidenceObjectUrl;await image.decode();image.hidden=false;evidenceStatus.hidden=true;}catch(x){evidenceStatus.textContent=x.message||'Não foi possível abrir a evidência.';}finally{b.disabled=false;}return;}if(b.dataset.nominate){lock(true);try{await getSession().campaignActions.nominate(b.dataset.nominate);lock(false);await load();}catch(x){status.textContent=x.message;lock(false);}}if(b.dataset.capture){const [conquestId,stage]=b.dataset.capture.split('|');target={conquestId,stage};$('#camera-title').textContent=b.textContent==='Substituir foto'?`Substituir foto · ${stages[stage]}`:stages[stage];$('#camera-dialog').showModal();try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});$('#camera-video').srcObject=stream;await $('#camera-video').play();$('#camera-snap').disabled=false;}catch{$('#camera-dialog').close();status.textContent='Câmera indisponível ou sem permissão.';}}};
 $('#evidence-dialog').onclose=()=>{if(evidenceObjectUrl)URL.revokeObjectURL(evidenceObjectUrl);evidenceObjectUrl=null;$('#evidence-image').removeAttribute('src');};
 $('#camera-dialog').onclose=()=>{stream?.getTracks().forEach(t=>t.stop());stream=null;target=null;$('#camera-snap').disabled=true;$('#camera-status').textContent='Posicione a câmera e confirme a captura.';};$('#camera-snap').onclick=async()=>{if(!target)return;const t={...target},cameraStatus=$('#camera-status');$('#camera-snap').disabled=true;try{cameraStatus.textContent='Comprimindo a foto…';const blob=await compressCapture($('#camera-video'),['PDV NOTA 10 · EVIDÊNCIA',`${new Date().toLocaleString('pt-BR')} · ${stages[t.stage]}`]);cameraStatus.textContent='Enviando e confirmando a evidência…';await getSession().campaignActions.uploadEvidence({...t,blob});cameraStatus.textContent='Foto confirmada.';$('#camera-dialog').close();await load();status.textContent='Foto registrada com sucesso.';}catch(x){const message=x.message||'Não foi possível enviar a foto.';cameraStatus.textContent=message;status.textContent=message;$('#camera-snap').disabled=false;}};
 return {isBusy:()=>busy||monthlyResults.isBusy(),setState(s){const next=s.status==='ready'?s.profile:null;
 // Tab/document visibility can trigger a temporary profile check while the file picker closes.
 // Keep the draft only across that transient state, not after logout, role or account changes.
 if(s.status==='checking'){
  if(routeOperation){
   routeVersion++;routeBatch=[];
   renderRouteBatch(routeOperation==='save'?'A sessão foi reconferida durante a gravação. Consulte as datas importadas antes de tentar novamente.':'A sessão foi reconferida durante a leitura. Clique em Ler e conferir novamente.');
  }
 }else{
  const nextAdmin=next?.role==='admin'?next.uid:null;
  if(routeAdminUid!==nextAdmin){routeVersion++;routeBatch=[];routeForm.reset();renderRouteBatch('');}
  routeAdminUid=nextAdmin;
 }
 profile=next;monthlyResults.setProfile();$('#campaign-panel').hidden=!profile;$('#route-admin').hidden=profile?.role!=='admin';$('#prize-admin').hidden=profile?.role!=='admin';$('#conquest-create').hidden=profile?.role!=='promoter';$('#campaign-month').disabled=profile?.role==='promoter';if(profile?.role==='promoter'){const month=currentCampaignMonth();if([...$('#campaign-month').options].some(o=>o.value===month))$('#campaign-month').value=month;}if(profile)load();}};}
