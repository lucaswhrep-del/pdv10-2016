import {buildMonthlyResult,monthlyResultHTML,monthlyResultCSV} from './monthly-results.js';
export function attachMonthlyResults({getProfile,getSession,getMonth}){
 const panel=document.createElement('section');panel.className='spaced monthly-result-controls';panel.hidden=true;panel.id='monthly-result-controls';
 const title=document.createElement('h3');title.textContent='Resultado do mês';
 const hint=document.createElement('p');hint.className='muted';hint.textContent='Gere a apuração do mês selecionado acima: ranking, pontos, premiações e Conquista do Mês por equipe. Pendências são destacadas no relatório.';
 const button=document.createElement('button');button.type='button';button.className='primary';button.textContent='Gerar resultado do mês';
 const status=document.createElement('p');status.className='notice';status.setAttribute('role','status');panel.append(title,hint,button,status);
 document.querySelector('#campaign-summary').before(panel);
 const dialog=document.createElement('dialog');dialog.id='monthly-result-dialog';dialog.setAttribute('aria-label','Resultado mensal da campanha');
 const toolbar=document.createElement('div');toolbar.className='monthly-result-toolbar';
 const print=document.createElement('button');print.type='button';print.textContent='Imprimir / salvar PDF';
 const csv=document.createElement('button');csv.type='button';csv.textContent='Baixar planilha (CSV)';
 const close=document.createElement('button');close.type='button';close.textContent='Fechar relatório';
 const content=document.createElement('article');content.id='monthly-result-content';toolbar.append(print,csv,close);dialog.append(toolbar,content);document.body.append(dialog);
 let result=null,loading=false,request=0;
 button.onclick=async()=>{
  if(getProfile()?.role!=='admin'||loading)return;
  const month=getMonth(),uid=getProfile().uid,sequence=++request;loading=true;button.disabled=true;status.textContent='Consultando os resultados atualizados…';
  try{
   const data=await getSession().campaign.dashboard(month);
   if(sequence!==request||getProfile()?.role!=='admin'||getProfile()?.uid!==uid)return;
   if(month!==getMonth()){status.textContent='O mês selecionado mudou. Gere o resultado novamente.';return;}
   result=buildMonthlyResult({month,data});content.innerHTML=monthlyResultHTML(result);dialog.showModal();status.textContent=result.preliminary?'Relatório gerado com pendências destacadas.':'Relatório gerado com os dados atualizados.';
  }catch(error){status.textContent=error.message||'Não foi possível gerar o relatório.';}
  finally{loading=false;button.disabled=false;}
 };
 print.onclick=()=>{if(!result||getProfile()?.role!=='admin')return;document.body.classList.add('printing-monthly-result');window.print();};
 window.addEventListener('afterprint',()=>document.body.classList.remove('printing-monthly-result'));
 csv.onclick=()=>{if(!result||getProfile()?.role!=='admin')return;const url=URL.createObjectURL(new Blob([monthlyResultCSV(result)],{type:'text/csv;charset=utf-8'})),link=document.createElement('a');link.href=url;link.download=`pdv-nota-10-resultado-${result.month}.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 close.onclick=()=>dialog.close();dialog.onclose=()=>document.body.classList.remove('printing-monthly-result');
 return {isBusy:()=>loading,setProfile(){request++;panel.hidden=getProfile()?.role!=='admin';status.textContent='';if(panel.hidden){result=null;content.replaceChildren();if(dialog.open)dialog.close();}}};
}
