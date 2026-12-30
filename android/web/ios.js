/* ---------- nghe liên tục trên iPhone: vỏ ứng dụng thu tiếng, nối với Google và phát tiếng; trang chỉ hiện chữ ---------- */
// Khi khóa máy trang bị ngừng, vỏ vẫn chạy và giữ chữ lại; mở máy ra thì đưa sang một lượt, kèm giờ của từng đoạn.
function earGo(){
  status('Connecting…');speaker.stop();if(audio.ctx)audio.ctx.suspend().catch(()=>{});const f=tSetup(L.from);
  Native.ear(JSON.stringify({url:WS_BASE+'?key='+encodeURIComponent(apiKey),setups:[0,1].map(n=>JSON.stringify({setup:f(n,false)})),read:!!readAloud,lock:cfg.lock!==false}))}
window.nativeEar=list=>{for(const [k,v,at] of list){
  if(!L.on)return;
  if(k==='ready')status('Listening and translating…');
  else if(k==='retry')status('Connection lost, reconnecting…');
  else if(k==='level')wave.push(v);
  else if(k==='in'||k==='out'){L.clock=at;try{lText(k==='in'?'src':'dst',v)}finally{L.clock=0}}
  else if(k==='cut')notice('A call or another app used the microphone for about '+span(v)+', so that part was not translated. The app is listening again.');
  else if(k==='end'){lStop();notice(v.why==='mic'?micError({name:'NotAllowedError'}):v.why==='audio'?'The microphone could not be started. Close other apps that use it, then try again.':v.why==='idle'?'Stopped because no speech was heard for 10 minutes.':explain(v.code,scrub(v.reason||'')))}}};
