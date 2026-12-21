import {demo} from './demo.mjs';
import {interpretVoice} from './voice.mjs';
import {createDictation} from './dictation.mjs';
import {fromSheets,previous,totals,compare,clean,amount,monthOf} from './engine.mjs';
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(v,c='ARS')=>new Intl.NumberFormat('es-AR',{style:'currency',currency:c}).format(v);
const monthName=m=>new Intl.DateTimeFormat('es-AR',{month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(m+'-01T00:00:00Z'));
const dateLabel=d=>typeof d==='number'?new Intl.DateTimeFormat('es-AR',{timeZone:'UTC'}).format(new Date((Math.floor(d)-25569)*86400000)):String(d??'');
let rows=demo,test=true,view='home',month='2026-11',query='',ccy='ARS',request=0;
let tasks=[{id:'t1',title:'Revisar próxima factura de gas',date:'2026-11-20',kind:'task',done:false},{id:'t2',title:'Guardar resumen integral',date:'2026-11-27',kind:'task',done:false}], agenda=[{id:'a1',title:'Vencimiento del seguro',date:'2026-11-22',kind:'event'},{id:'a2',title:'Cierre de cuenta',date:'2026-11-26',kind:'event'}];
let serial=0;
const positions=[{name:'ETF global (ejemplo)',units:'12',amount:145000},{name:'Efectivo en pesos',units:'',amount:30000}];
const quickViews=()=>'<div class="quickviews"><button class="secondary" data-go="moves">Ver movimientos</button><button class="secondary" data-go="fixed">Comparar gastos fijos</button><button class="secondary" data-go="close">Ver cierre</button></div>';
function subView(title){
 if(!test)return '<section class="card"><h2>'+title+'</h2><p class="muted">Todavía no está conectado a los datos reales de esta sección. No se muestran ejemplos en la sesión de Google.</p></section>';
 if(view==='tasks')return '<section class="card"><h2>Pendientes y notas</h2>'+(tasks.map(x=>'<div class="row"><div><b>'+esc(x.title)+'</b><small>'+esc(x.date)+' · '+(x.kind==='note'?'Nota':x.done?'Cumplido':'Pendiente')+'</small></div>'+(x.kind==='note'?'':x.done?badge('Cumplido'):'<button class="secondary" data-done="'+esc(x.id)+'">Completar</button>')+'</div>').join('')||'<p class="muted">No hay pendientes.</p>')+'</section>';
 if(view==='agenda')return '<section class="card"><h2>Agenda</h2><p class="muted">Eventos de ejemplo · no toca Calendar</p>'+agenda.slice().sort((a,b)=>a.date.localeCompare(b.date)).map(x=>'<div class="row"><div><b>'+esc(x.title)+'</b><small>'+esc(x.date)+(x.time?' · '+esc(x.time):'')+'</small></div>'+badge('Agendado en demo')+'</div>').join('')+'</section>';
 return '<section class="card"><h2>Inversiones</h2><p class="muted">Cartera ilustrativa · no conectada a IOL ni a cotizaciones en vivo</p><div class="metric"><small>Valuación de ejemplo</small><strong>'+esc(fmt(positions.reduce((a,b)=>a+b.amount,0)))+'</strong></div>'+positions.map(x=>'<div class="row"><div><b>'+esc(x.name)+'</b>'+(x.units?'<small>'+esc(x.units)+' unidades</small>':'')+'</div><strong>'+esc(fmt(x.amount))+'</strong></div>').join('')+'</section>';
}
function addToDemo({kind,title,date,time,method,value,currency,category}){
 title=String(title??'').trim();if(!title||!monthOf(date)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)throw Error('Completá un concepto y una fecha válida.');
 if(!test)throw Error('La vista de Google es de solo lectura.');
 const id='manual-'+(++serial),item={id,title,date,time,kind,done:false};
 if(kind==='task'||kind==='note'){tasks.push(item);view='tasks';return;}
 if(kind==='event'){agenda.push(item);view='agenda';return;}
 if(!['expense','income','refund'].includes(kind))throw Error('Elegí un tipo de registro.');
 const n=amount(value);if(n===null||n<=0)throw Error('Ingresá un importe mayor a cero.');
 if(!['ARS','USD'].includes(currency))throw Error('Elegí una moneda válida.');
 month=monthOf(date);query='';ccy=currency;
 rows=[...rows,{id,name:title,date,month,category,method,amount:n,currency,source:'manual',type:kind}];view='moves';
}

const badge=(s,w=false)=>'<span class="badge '+(w?'warn':'')+'">'+esc(s)+'</span>';
function periods(){const months=[...new Set(rows.map(x=>x.month))].sort().reverse();if(!months.includes(month))month=months[0]||new Date().toISOString().slice(0,7);$('month').innerHTML=(months.length?months:[month]).map(m=>'<option value="'+esc(m)+'"'+(m===month?' selected':'')+'>'+esc(monthName(m))+'</option>').join('');$('periodChips').innerHTML=(months.length?months.slice(0,2):[month]).map(m=>'<button type="button" data-month="'+esc(m)+'" aria-pressed="'+(m===month)+'">'+esc(monthName(m))+'</button>').join('');$('periodChips').querySelectorAll('[data-month]').forEach(b=>b.onclick=()=>{month=b.dataset.month;periods();render();});}
function rowHtml(x){
 const label={internal:'Movimiento interno · no suma al gasto',review:'Revisar tipo',income:'Ingreso',document:'Documento · no prueba pago',refund:'Reintegro'}[x.type]||(x.source==='banco'?'En resumen bancario':x.source==='manual'?'Carga manual · por conciliar':'Aviso de Gmail · por cruzar');
 return '<div class="row"><div><b>'+esc(x.name)+'</b><small>'+esc(dateLabel(x.date))+' · '+esc(x.category)+(x.method?' · '+esc(x.method):'')+'</small></div><strong>'+esc(x.currency==='OTRA'?x.amount+' · moneda sin verificar':fmt(x.amount,x.currency))+'</strong><div>'+badge(label,x.source!=='banco'||x.type==='review')+'</div></div>';
}
function spendMix(rs){
 const colors=['#8bb7f9','#c5a3e9','#7fd5a8','#8393a9'], labels=['Tarjetas','Transferencias','Servicios y otros','Sin clasificar'];
 let amounts=[0,0,0,0];
 for(const x of rs){if(x.source!=='banco'||x.currency!=='ARS'||x.type!=='expense')continue;
 const k=clean((x.bankType||'')+' '+x.category);
 amounts[/tarjeta|visa|american express|mastercard/.test(k)?0:/transferencia/.test(k)?1:/sin categoria|sin clasificar/.test(k)?3:2]+=x.amount;}
 const sum=amounts.reduce((a,b)=>a+b,0);
 let offset=0;
 const slices=amounts.map((v,i)=>{const n=100*v/(sum||1);const arc=n?'<circle cx="55" cy="55" r="43" pathLength="100" fill="none" stroke="'+colors[i]+'" stroke-width="13" stroke-dasharray="'+Math.max(0,n-(n<100?1:0)).toFixed(3)+' 100" stroke-dashoffset="'+(-offset).toFixed(3)+'"/>':'';offset+=n;return arc;}).join('');
 const legend=amounts.map((v,i)=>v?'<div><i class="dot d'+i+'"></i>'+labels[i]+' <b>'+esc(fmt(v))+'</b> <small>('+Math.round(100*v/sum)+'%)</small></div>':'').join('');
 return '<section class="card"><h2>Cómo pagaste en pesos</h2>'+(sum?'<div class="mix"><svg viewBox="0 0 110 110" role="img" aria-label="Distribución de gastos confirmados en pesos">'+slices+'</svg><div class="legend">'+legend+'</div></div>':'<p class="muted">No hay gastos en pesos con respaldo bancario para mostrar.</p>')+'</section>';
}
function render(){
 document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view||(b.dataset.view==='home'&&['moves','fixed','close'].includes(view))));
 const rr=rows.filter(x=>x.month===month).sort((a,b)=>String(b.date).localeCompare(String(a.date)));const ars=totals(rows,month,'ARS'),usd=totals(rows,month,'USD');
 const metric=(label,n,c,foot,found)=>'<div class="card metric"><small>'+label+'</small><strong>'+esc(found?fmt(n,c):'—')+'</strong><small>'+foot+'</small></div>';
 const financial=['home','moves','fixed','close'].includes(view);
 $('periodChips').hidden=!financial;$('month').closest?.('label')?.classList.toggle('off',!financial);
 if(!financial){$('content').innerHTML=subView({tasks:'Pendientes',agenda:'Agenda',invest:'Inversiones'}[view]);}
 else if(view==='home'){
  $('content').innerHTML='<section class="metrics">'+metric('Gastos en resumen',ars.confirmed,'ARS','Pesos · sin pagos de tarjeta duplicados',rr.some(x=>x.currency==='ARS'&&x.source==='banco'&&['expense','refund'].includes(x.type)))+metric('Avisos por conciliar',ars.provisional,'ARS','No sumados al total bancario',rr.some(x=>x.currency==='ARS'&&x.source==='gmail'&&['expense','refund'].includes(x.type)))+metric('Gastos en dólares',usd.confirmed,'USD','Sin convertir a pesos',rr.some(x=>x.currency==='USD'&&x.source==='banco'&&['expense','refund'].includes(x.type)))+'</section>'+quickViews()+spendMix(rr)+'<section class="card"><h2>Movimientos recientes</h2>'+(rr.slice(0,5).map(rowHtml).join('')||'<p class="muted">No hay movimientos disponibles para este período.</p>')+'</section>';
 }else if(view==='moves'){
  $('content').innerHTML='<section class="card"><h2>Movimientos</h2><div class="filters"><label>Buscar<input id="search" placeholder="Ej. Edenor"></label><label>Moneda<select id="currency"><option value="ARS">Pesos</option><option value="USD">Dólares</option><option value="OTRA">Sin verificar</option></select></label></div><div id="results"></div></section>';
  const filter=()=>{$('results').innerHTML=rr.filter(x=>x.currency===ccy&&clean(x.name+' '+x.category).includes(clean(query))).map(rowHtml).join('')||'<p class="muted">No hay coincidencias.</p>';};
  $('search').value=query;$('currency').value=ccy;$('search').oninput=e=>{query=e.target.value;filter()};$('currency').onchange=e=>{ccy=e.target.value;filter()};filter();
 }else if(view==='fixed'){
  const pairs=compare(rows,month,ccy==='OTRA'?'ARS':ccy),c=ccy==='OTRA'?'ARS':ccy;
  const money=x=>x===null?'Sin verificar':fmt(x,c);
  $('content').innerHTML='<section class="card"><h2>Gastos fijos y recurrentes</h2><p class="muted">Comparación por mes de pago. No confunde un pago de dos facturas con el consumo de un solo período.</p><label>Moneda<select id="fixedCurrency"><option value="ARS">Pesos</option><option value="USD">Dólares</option></select></label><div class="trend colhead"><b>Servicio</b><b>'+esc(monthName(previous(month)))+'</b><b>'+esc(monthName(month))+'</b><b>Cambio</b></div>'+(pairs.map(x=>'<div class="trend"><b>'+esc(x.label)+'</b><span><small>'+esc(monthName(previous(month)))+'</small>'+esc(money(x.before))+'</span><span><small>'+esc(monthName(month))+'</small>'+esc(money(x.now))+'</span><span class="delta">'+(x.delta===null?badge('Sin base comparable',true):badge((x.delta>0?'+':'')+new Intl.NumberFormat('es-AR',{style:'percent',maximumFractionDigits:1}).format(x.delta),x.delta>0))+'</span></div>').join('')||'<p class="muted">Sin datos comparables en esta moneda.</p>')+'</section>';
  $('fixedCurrency').value=c;$('fixedCurrency').onchange=e=>{ccy=e.target.value;render()};
 }else{
  const counted=rr.filter(x=>x.source==='banco').length, pending=rr.filter(x=>x.source!=='banco').length;
  $('content').innerHTML='<section class="card"><h2>Cierre de '+esc(monthName(month))+'</h2>'+badge('Conciliación no verificada',true)+'<p>'+counted+' movimientos de resumen y '+pending+' avisos o cargas manuales sin enlace verificado en los datos cargados.</p><p class="muted">Para cerrar el mes falta auditar cobertura, resolver cruces y confirmar que el PDF corresponde al período. La vista no escribe ni concilia el banco automáticamente.</p></section>';
 }
 document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{view=b.dataset.go;render();});
 document.querySelectorAll('[data-done]').forEach(b=>b.onclick=()=>{const t=tasks.find(x=>x.id===b.dataset.done);if(t)t.done=true;render();});
}
let dictation=null;
function changeAdd(){const kind=$('addType').value,isFinancial=['expense','income','refund'].includes(kind);$('financialFields').hidden=!isFinancial;$('timeBlock').hidden=kind!=='event'&&kind!=='task';$('addAmount').required=isFinancial;}
function stopVoice(){dictation?.cancel();dictation=null;}
function showTranscript(){$('transcriptLabel').hidden=false;$('interpret').hidden=false;}
function showEntry(){$('entryFields').hidden=false;}
function fillFromVoice(){
 const line=$('transcript').value.trim();if(!line){$('voiceStatus').textContent='No escuché ningún texto todavía.';return;}
 const v=interpretVoice(line);
 if(/[.;]|\by\s+(?:agend[aá]|record[aá]me|gast[eé]|pagu[eé]|anot[aá])\b/i.test(line)){$('voiceStatus').textContent='En esta demo, dictá una acción por vez. No se guardó nada.';return;}
 $('addType').value=v.kind||'';$('addName').value=v.title;$('addDate').value=v.date;$('addTime').value=v.time;
 $('addAmount').value=v.value;$('addCurrency').value=v.currency;$('addMethod').value=v.method;changeAdd();showEntry();
 $('voiceStatus').textContent=v.needsReview.length?'Revisá '+v.needsReview.join(', ')+' antes de guardar.':'Revisá la vista previa y confirmá si está bien.';
}
$('manual').onclick=()=>{stopVoice();if(!$('addType').value)$('addType').value='expense';changeAdd();showEntry();$('addName').focus?.();};
$('interpret').onclick=fillFromVoice;
$('listen').onclick=()=>{
 if(dictation?.isActive()){dictation.stop(true);return;}
 showTranscript();
 const Api=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition;
 if(!Api){$('voiceStatus').textContent='El navegador no ofrece dictado directo. Tocá el micrófono del teclado en «Lo que entendí».';$('transcript').focus?.();return;}
 dictation=createDictation({
  Factory:Api,onText:t=>{$('transcript').value=t;},
  onFinish:t=>{$('transcript').value=t;fillFromVoice();},
  onStatus:t=>{$('voiceStatus').textContent=t;},
  onListening:on=>{$('listen').textContent=on?'Terminar dictado':'Empezar a dictar';}
 });
 dictation.start();
};
$('addDialog').addEventListener('close',()=>{stopVoice();$('listen').textContent='Empezar a dictar';});

$('addType').onchange=changeAdd;
$('add').onclick=()=>{if(!test){$('status').textContent='La conexión de Google por ahora solo permite lectura.';return;}$('addStatus').textContent='';$('voiceStatus').textContent='';$('transcript').value='';$('transcriptLabel').hidden=true;$('interpret').hidden=true;$('entryFields').hidden=true;$('addDate').value=month+'-15';$('addTime').value='';$('addName').value='';$('addAmount').value='';$('addMethod').value='';changeAdd();$('addDialog').showModal();};
$('dismissAdd').onclick=()=>$('addDialog').close();
$('addForm').onsubmit=e=>{e.preventDefault();if($('entryFields').hidden)return;try{
 addToDemo({kind:$('addType').value,title:$('addName').value,date:$('addDate').value,time:$('addTime').value,method:$('addMethod').value,value:$('addAmount').value,currency:$('addCurrency').value,category:$('addCategory').value});
 $('addDialog').close();$('addName').value='';$('addAmount').value='';periods();render();$('status').textContent='Agregado en esta demostración. No se guardó en Google.';
 }catch(e){$('addStatus').textContent=e.message;}};
$('month').onchange=e=>{month=e.target.value;periods();render();};
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{view=b.dataset.view;render();});
periods();render();
if('serviceWorker'in navigator&&/^https?:$/.test(location.protocol))navigator.serviceWorker.register('./sw.js').catch(()=>{});
