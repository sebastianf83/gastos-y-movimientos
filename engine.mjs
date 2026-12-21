export const clean=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export function monthOf(v){
  if(typeof v==='number'&&v>25569&&v<80000)return new Date((Math.floor(v)-25569)*86400000).toISOString().slice(0,7);
  const s=String(v??'').trim();let m=s.match(/^(\d{4})-(\d{2})(?:-|$)/);if(m&&+m[2]>=1&&+m[2]<=12)return m[1]+'-'+m[2];
  m=s.match(/^\d{1,2}[/. -](\d{1,2})[/. -](\d{2}|\d{4})$/);return m&&+m[1]>=1&&+m[1]<=12?(m[2].length===2?'20':'')+m[2]+'-'+m[1].padStart(2,'0'):'';
}
export function amount(v){
  if(typeof v==='number')return Number.isFinite(v)?v:null;
  let s=String(v??'').replace(/\s|ARS|USD|U\$S|US\$|\$/gi,'');if(!s)return null;
  if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');
  else if(/^-?\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');
  return /^-?\d+(\.\d+)?$/.test(s)?Number(s):null;
}
const cell=(row,h,k)=>row[h.indexOf(clean(k))];
function kind(t){
  const s=clean(t);
  if(/pago.*tarjeta|pago.*resumen|transferencia.*propia|entre cuentas|saldo inicial|saldo final/.test(s))return 'internal';
  if(/reintegro|devolucion|reembolso/.test(s))return 'refund';
  if(/ingreso|acreditacion|haberes|sueldo/.test(s))return 'income';
  if(/gasto|egreso|consumo|compra|debito|pago.*servicio|transferencia.*enviad|transferencia.*salien|impuesto|seguro|comision/.test(s))return 'expense';
  if(/factura|vencimiento|aviso/.test(s))return 'document';
  return 'review';
}
export function fromSheets(bank,gmail){
  const map=(rows,source)=>{const h=(rows[0]||[]).map(clean);const seen=new Set();return rows.slice(1).flatMap((r,i)=>{
    const c=k=>cell(r,h,k),bankMode=source==='banco';
    const id=String(c('ID origen')||'').trim();
    if(id&&seen.has(id))return [];
    if(id)seen.add(id);
    const amountRaw=amount(c(bankMode?'Importe original':'Importe'));const date=c(bankMode?'Fecha original':'Fecha operación'),m=monthOf(date);
    if(!m||amountRaw===null)return [];
    const state=clean(c(bankMode?'Estado':'Estado conciliación'));
    if(/anulad|rechazad|reversad|excluid|duplicad/.test(state))return [];
    const category=String(c(bankMode?'Concepto / categoría':'Categoría')||'Sin categoría');
    const name=String(c(bankMode?'Descripción original':'Proveedor')||'Sin descripción');
    const type=kind(String(c(bankMode?'Tipo registro':'Tipo documento')||'')+' '+name);
    const cr=clean(c('Moneda'));
    const currency=/usd|dolar|^u.s|^us\$/.test(cr)?'USD':/ars|peso|^\$$/.test(cr)?'ARS':'OTRA';
    return [{id:id||source+'-row-'+(i+2),month:m,date,name,category,amount:Math.abs(amountRaw),currency,source,type,bankType:String(c(bankMode?'Tipo registro':'Tipo documento')||''),linked:String(c('ID Santander vinculado')||'').trim()}];
  });};
  const verified=map(bank,'banco');const ids=new Set(verified.map(x=>x.id));
  return [...verified,...map(gmail,'gmail').filter(x=>!x.linked||!ids.has(x.linked))];
}
export function previous(m){const [y,n]=m.split('-').map(Number);return new Date(Date.UTC(y,n-2,1)).toISOString().slice(0,7);}
export function totals(rows,m,currency){let out={confirmed:0,provisional:0,review:0};for(const x of rows.filter(x=>x.month===m&&x.currency===currency)){if(x.type==='expense'||x.type==='refund'){const n=x.type==='refund'?-x.amount:x.amount;out[x.source==='banco'?'confirmed':'provisional']+=n;}else if(x.type==='review'||x.type==='document')out.review++;}return out;}
const fixed=/servicio|luz|edenor|gas|metro|coleg|educac|ingles|seguro|suscrip|internet|osde|salud|telefon|expensa|aysa|agua/;
export function compare(rows,m,currency){
 const groups=new Map();const p=previous(m);
 for(const x of rows){if(x.currency!==currency||x.source!=='banco'||!['expense','refund'].includes(x.type)||![p,m].includes(x.month)||!fixed.test(clean(x.category+' '+x.name)))continue;
 const label=x.name,key=clean(label);const t=groups.get(key)||{label,now:null,before:null};
 const k=x.month===m?'now':'before';t[k]=(t[k]??0)+(x.type==='refund'?-x.amount:x.amount);groups.set(key,t);}
 return [...groups.values()].map(t=>({...t,delta:t.now===null||!t.before?null:(t.now-t.before)/Math.abs(t.before)})).sort((a,b)=>(b.now??0)-(a.now??0));
}
