const base=[
 ['Edenor','Servicios',48000,52500],['Colegio','Educación',203000,212000],['Inglés','Educación',76000,76000],['MetroGAS','Servicios',85000,101600],['Seguro del auto','Seguros',91000,91700],['Internet','Servicios',39500,39900]];
export const demo=base.flatMap(([name,category,before,now],i)=>[['2026-10',before],['2026-11',now]].map(([month,amount])=>({id:month+i,month,date:month+'-'+String(3+i*3).padStart(2,'0'),name,category,amount,currency:'ARS',source:'banco',bankType:category==='Educación'?'Transferencia enviada':'Pago de servicios',type:'expense'}))).concat([
 {id:'super',month:'2026-11',date:'2026-11-21',name:'Supermercado',category:'Compras',bankType:'Consumo tarjeta',amount:52319,currency:'ARS',source:'banco',type:'expense'},
 {id:'eq',month:'2026-11',date:'2026-11-25',name:'Pago del resumen Visa',category:'Tarjeta',amount:321000,currency:'ARS',source:'banco',type:'internal'},
 {id:'pend',month:'2026-11',date:'2026-11-29',name:'Farmacia',category:'Salud',amount:15690,currency:'ARS',source:'gmail',type:'expense'},
 {id:'sub',month:'2026-11',date:'2026-11-27',name:'Suscripción digital',category:'Suscripciones',amount:6.99,currency:'USD',source:'banco',type:'expense'}
]);
