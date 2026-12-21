export function createDictation({Factory,onText,onFinish,onStatus,onListening=()=>{},setTimer=setTimeout,clearTimer=clearTimeout}){
 let session=null;
 const merged=s=>[...s.pieces,...s.items.values()].map(x=>typeof x==='string'?x:x.text).filter(Boolean).join(' ').trim();
 const clear=s=>{for(const k of ['idle','silence','cap','restart','finish'])if(s[k]!=null){clearTimer(s[k]);s[k]=null;}};
 function finish(s,submit){if(session!==s||s.closed)return;s.closed=true;clear(s);const text=merged(s);session=null;onListening(false);if(submit&&text)onFinish(text);else if(submit)onStatus('No se detectó voz.');}
 function stop(submit=true){const s=session;if(!s||s.closing)return;s.closing=true;s.submit=submit;clear(s);s.finish=setTimer(()=>finish(s,submit),650);if(!submit){try{s.rec?.abort()}catch{}finish(s,false);return;}try{if(s.rec)s.rec.stop();else finish(s,true);}catch{finish(s,true);}}
 function armSilence(s){if(s.silence!=null)clearTimer(s.silence);s.silence=setTimer(()=>{if(session===s)stop(true);},3400);}
 function startCycle(s){
  if(session!==s||s.closing)return;
  let rec;
  try{rec=new Factory();}catch{onStatus('No se pudo abrir el micrófono.');finish(s,false);return;}
  s.rec=rec;rec.lang='es-AR';rec.continuous=true;rec.interimResults=true;
  rec.onresult=e=>{
   if(session!==s||s.rec!==rec||s.closed)return;
   const n=e.results.length;
   for(const k of s.items.keys())if(k>=n)s.items.delete(k);
   for(let i=e.resultIndex??0;i<n;i++){const hit=e.results[i];s.items.set(i,{text:String(hit?.[0]?.transcript??'').trim(),final:!!hit?.isFinal});}
   if(s.idle!=null){clearTimer(s.idle);s.idle=null;}
   onText(merged(s));if(!s.closing)armSilence(s);
  };
  rec.onspeechend=()=>{if(session===s&&!s.closing&&merged(s))armSilence(s);};
  rec.onerror=e=>{
   if(session!==s||s.rec!==rec||s.closing)return;
   if(e.error==='no-speech')return;
   onStatus(/not-allowed|service-not-allowed/.test(e.error)?'El navegador no permitió usar el micrófono. Probá el dictado del teclado.':'El dictado se interrumpió. No se guardó nada.');
   finish(s,false);
  };
  rec.onend=()=>{
   if(session!==s||s.rec!==rec||s.closed)return;
   s.rec=null;
   if(s.closing){finish(s,s.submit===true);return;}
   // A restarted recognizer numbers its results from zero. Keep prior words once.
   const batch=[...s.items.values()].map(x=>x.text).filter(Boolean).join(' ');
   if(batch)s.pieces.push(batch);
   s.items.clear();onText(merged(s));
   if(s.cycles>=4){stop(true);return;}
   s.restart=setTimer(()=>{s.restart=null;startCycle(s);},150);
  };
  try{s.cycles++;rec.start();}catch{onStatus('El navegador no dejó continuar el dictado. Revisá el texto antes de guardar.');finish(s,false);}
 }
 function start(){
  if(session)return false;
  const s={rec:null,pieces:[],items:new Map(),cycles:0,closed:false,closing:false};session=s;
  s.idle=setTimer(()=>{if(session===s&&!merged(s))stop(true);},10000);
  s.cap=setTimer(()=>{if(session===s)stop(true);},45000);
  onListening(true);onStatus('Escuchando…');startCycle(s);return session===s;
 }
 return {start,stop,cancel:()=>stop(false),isActive:()=>!!session};
}
