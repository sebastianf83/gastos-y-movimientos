import {clean,amount} from './engine.mjs';
const words={un:1,uno:1,una:1,dos:2,tres:3,cuatro:4,cinco:5,seis:6,siete:7,ocho:8,nueve:9,diez:10,once:11,doce:12,trece:13,catorce:14,quince:15,dieciseis:16,diecisiete:17,dieciocho:18,diecinueve:19,veinte:20,veintiuno:21,veintidos:22,veintitres:23,veinticuatro:24,veinticinco:25,veintiseis:26,veintisiete:27,veintiocho:28,veintinueve:29,treinta:30,cuarenta:40,cincuenta:50,sesenta:60,setenta:70,ochenta:80,noventa:90,cien:100,ciento:100,doscientos:200,trescientos:300,cuatrocientos:400,quinientos:500,seiscientos:600,setecientos:700,ochocientos:800,novecientos:900};
function spokenNumber(s){
 const a=clean(s).split(/\s+/);let total=0,part=0;
 for(const t of a){if(t==='y')continue;if(t==='mil'){total+=(part||1)*1000;part=0;}
 else if(t==='millon'||t==='millones'){total=(total+part||1)*1e6;part=0;}
 else if(Object.hasOwn(words,t))part+=words[t];else if(/^\d[\d.,]*$/.test(t)){const z=amount(t);if(z===null)return null;part+=z;}else return null;}
 return total+part||null;
}
const week=['domingo','lunes','martes','miercoles','jueves','viernes','sabado'];
const iso=d=>d.toISOString().slice(0,10);
function voiceBaseDate(ref){const p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Argentina/Buenos_Aires',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(ref);const field=k=>+p.find(x=>x.type===k).value;return new Date(Date.UTC(field('year'),field('month')-1,field('day'),12));}
export function interpretVoice(transcript,ref=new Date()){
 const raw=String(transcript??'').trim().replace(/[.!?]+$/,'');const s=clean(raw);const result={kind:null,title:'',date:'',time:'',value:'',currency:/\b(dolares|dolar|usd)\b|us\$/.test(s)?'USD':'ARS',method:/\befectivo\b/.test(s)?'Efectivo':'',needsReview:[]};
 const leads=[['expense',/^(?:anot[aá](?:me)? )?(?:gasto(?: de)?|gast[eé]|pagu[eé]|compr[eé])\s+/i],['income',/^(?:ingreso(?: de)?|cobr[eé]|recib[ií])\s+/i],['refund',/^(?:reintegro(?: de)?|me devolvieron)\s+/i],['task',/^(?:pendiente(?: de)?|tarea(?: de)?|record[aá]me(?: que)?|acordame(?: que)?|no me dejes olvidar(?: que)?)\s+/i],['event',/^(?:agend[aá](?:me)?|evento(?: de)?|pon[eé](?:me)? en la agenda)\s+/i],['note',/^(?:anot[aá](?:me)?|nota(?: de)?)\s+/i]];
 const hit=leads.find(([,rx])=>rx.test(raw));if(hit)result.kind=hit[0];
 let title=hit?raw.replace(hit[1],''):raw;
 if(!hit)result.needsReview.push('tipo');
 let d=voiceBaseDate(ref),explicit=false;
 const shift=(n)=>{d.setUTCDate(d.getUTCDate()+n);explicit=true;};
 const fixed=s.match(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}|\d{2}))?\b/);
 if(fixed){const y=fixed[3]?(fixed[3].length===2?2000:+fixed[3]):d.getUTCFullYear(),m=+fixed[2],day=+fixed[1],dt=new Date(Date.UTC(fixed[3]?.length===2?y+Number(fixed[3]):y,m-1,day,12));if(dt.getUTCMonth()===m-1&&dt.getUTCDate()===day){d=dt;explicit=true;}else result.needsReview.push('fecha');title=title.replace(fixed[0],'');}
 else if(/\bpasado manana\b/.test(s))shift(2);
 else if(/\bmanana\b/.test(s))shift(1);
 else if(/\bhoy\b/.test(s))shift(0);
 else{const day=week.findIndex(n=>new RegExp('\\b'+n+'\\b').test(s));if(day!==-1)shift((day-d.getUTCDay()+7)%7||7);}
 if(!result.needsReview.includes('fecha')&&(explicit||result.kind!=='event'))result.date=iso(d);
 if(result.kind==='event'&&!result.date&&!result.needsReview.includes('fecha'))result.needsReview.push('fecha');
 const hr=s.match(/\ba las?\s+(\d{1,2})(?:[:.](\d{2}))?(?:\s*(am|pm|de la tarde|de la noche|de la manana))?\b/);
 if(hr&&['event','task'].includes(result.kind)){let h=+hr[1];const m=+(hr[2]||0),p=hr[3]||'';if(/pm|tarde|noche/.test(p)&&h<12)h+=12;if(/am|manana/.test(p)&&h===12)h=0;if(h<24&&m<60)result.time=String(h).padStart(2,'0')+':'+String(m).padStart(2,'0');else result.needsReview.push('hora');title=title.replace(/\ba las?\s+\d{1,2}(?:[:.]\d{2})?(?:\s*(?:am|pm|de la tarde|de la noche|de la mañana))?/i,'');}
 title=title.replace(/\b(?:pasado mañana|mañana|hoy|el lunes|el martes|el miércoles|el jueves|el viernes|el sábado|el domingo)\b/gi,'');
 if(['expense','income','refund'].includes(result.kind)){
   const parts=title.trim().split(/\s+/);const taken=[];
   for(const token of parts){const t=clean(token).replace(/^\$/,'');if(/^\d[\d.,]*$/.test(t)||Object.hasOwn(words,t)||['mil','millon','millones','y'].includes(t))taken.push(token);else break;}
   const n=spokenNumber(taken.join(' ').replace(/\$/g,''));
   if(n!==null){result.value=String(n).replace('.',',');title=parts.slice(taken.length).join(' ');}else result.needsReview.push('importe');
   title=title.replace(/\$|\b(?:pesos|dólares|dólar|usd)\b/gi,'').replace(/\ben efectivo\b/gi,'').replace(/^\s*(?:de|en|por|para)\s+/i,'');
 }
 result.title=title.replace(/\s+/g,' ').replace(/^\s*[,;:]+\s*|[,;:\s]+$/g,'').trim();
 if(!result.title)result.needsReview.push('concepto');
 return result;
}
