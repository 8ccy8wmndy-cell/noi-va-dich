// Chạy bên trong ứng dụng iPhone trên máy giả lập: bộ đọc chữ, bộ dịch, WebKit và mạng đều là thật; chỉ camera là hình vẽ.
(()=>{const out=t=>webkit.messageHandlers.probe.postMessage(t),W=n=>new Promise(r=>setTimeout(r,n)),ok=(c,n)=>out((c?'ok   ':'FAIL ')+n);
addEventListener('error',e=>out('PAGE ERROR '+e.message+' '+e.lineno));addEventListener('unhandledrejection',e=>out('REJECT '+(e.reason&&e.reason.message||e.reason)));
localStorage.setItem('nvd.key','AIza'+'x'.repeat(35));
const S1=[['TODAY’S MENU',60,0],['Grilled salmon  $18',42,120],['Beef noodle soup  $12',42,210],['Fried rice with egg  $9',42,300],['Please ask our staff about nuts and',34,420],['milk before you order your food.',34,468]],S2=[['欢迎光临',72,0],['请勿吸烟',72,140],['营业时间九点到五点',56,280]],S3=[['Cửa hàng mở cửa hằng ngày',44,0],['Vui lòng để giày dép bên ngoài',40,110]];
let text=S1,x=150;const cv=document.createElement('canvas');cv.width=1080;cv.height=1920;const g=cv.getContext('2d');
const draw=()=>{g.fillStyle='#7a6552';g.fillRect(0,0,1080,1920);for(let i=0;i<60;i++){g.fillStyle=`hsl(${20+i%30} 25% ${25+i*7%35}%)`;g.fillRect(i*173%1080+x-150,i*311%1920,90,60)}g.fillStyle='#faf0dc';g.fillRect(x-40,520,860,640);g.fillStyle='#3c1e14';g.textBaseline='top';for(const [s,h,y] of text){g.font='600 '+h+'px -apple-system,sans-serif';g.fillText(s,x,580+y)}requestAnimationFrame(draw)};
addEventListener('load',async()=>{try{draw();await W(1200);
 ok(isSecureContext&&!!navigator.mediaDevices,'secure page with camera and microphone access');ok(!!Native&&!!OCR,'bridge present');ok(!/Android/.test(document.body.innerText),'no Android wording');
 ok($('kIn').hidden,'no in-app-browser warning');try{await audio.worklet();ok(true,'audio worklet loads')}catch(e){ok(false,'audio worklet '+e)}
 try{const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':'bad'},body:'{}'});ok(r.status>=400&&/key/i.test(await r.text()),'Google answers the page, status '+r.status)}catch(e){ok(false,'fetch Google '+e)}
 await new Promise(r=>{const w=new WebSocket(WS_BASE+'?key=bad');w.onopen=()=>w.send('{"setup":{"model":"models/x"}}');w.onclose=e=>{ok(/key/i.test(e.reason),'Google socket answers the page: '+e.code+' '+e.reason.slice(0,60));r()};setTimeout(r,8000)});
 out('SHOT 1-home');await W(1500);
 try{const st=await navigator.mediaDevices.getUserMedia({audio:true});ok(true,'microphone opens: '+st.getAudioTracks()[0].label);st.getTracks().forEach(t=>t.stop())}catch(e){out('info microphone here: '+e.name)}
 navigator.mediaDevices.getUserMedia=async()=>cv.captureStream(30);
 $('tS').click();await W(300);out('SHOT 2-camera');await W(1500);$('cOpen').click();
 const till=async(f,ms)=>{const t=performance.now();while(performance.now()-t<ms){if(f())return Math.round(performance.now()-t);await W(50)}return 0},read=()=>L2.items.map(i=>i.src).join(' / ');
 let t=await till(()=>L2.items.length>4,20000);ok(/Beef noodle soup/.test(read())&&/before you order/.test(read()),'reads the English menu after '+t+' ms: '+read());out('SHOT 3-read');await W(1500);
 const a=performance.now();for(let i=0;i<5;i++)await native('ocr',take(1120).f.toDataURL('image/jpeg',.72).split(',')[1],'latin');out('info one reading takes '+Math.round((performance.now()-a)/5)+' ms on this simulator');
 ok(!$('cPack').hidden,'offers the Vietnamese download');let why='';try{const p0=performance.now();await native('pack','vi');L2.packs.add('vi');L2.ask='';camPaint();fast(L2.items);out('info pack took '+Math.round(performance.now()-p0)+' ms')}catch(e){why=e.message;out('info pack error: '+why)}t=L2.packs.has('vi')?1:0;ok(t>0,'Vietnamese downloaded');
 t=await till(()=>L2.any,15000);ok(t>0,'translated on the device: '+L2.items.map(i=>(known(i.src)||{}).dst).join(' / '));await W(500);out('SHOT 4-live');await W(1800);
 text=S2;await W(500);{const q0=performance.now();try{const c=await native('ocr',take(1120).f.toDataURL('image/jpeg',.72).split(',')[1],'chinese');out('info Chinese reader: '+Math.round(performance.now()-q0)+' ms '+JSON.stringify(c.blocks.flat().map(l=>l.t)))}catch(e){out('info Chinese reader error: '+e.message)}}t=await till(()=>/欢迎/.test(read()),60000);ok(t>0,'finds Chinese by itself after '+t+' ms: '+read());out('SHOT 5-chinese');await W(1500);
 text=S3;$('cTo').value='en';$('cTo').onchange();t=await till(()=>/Vui lòng/.test(read()),20000);ok(/Cửa hàng mở cửa/.test(read()),'reads Vietnamese accents: '+read());await W(2500);out('info '+L2.items.map(i=>(known(i.src)||{}).dst).join(' / '));out('SHOT 6-vietnamese');await W(1500);
 $('tL').click();await W(300);ok(!S.stream,'camera closed on leaving');
 // nghe liên tục với máy chủ giả trên máy Mac
 const f=tSetup;L.on=true;L.from='vi';tButtons();const got=window.__got=[];const old=window.nativeEar;window.nativeEar=l=>{for(const m of l)if(m[0]!=='level')got.push(m);else window.__lv=(window.__lv||0)+1;old(l)};
 await Native.ear(JSON.stringify({url:'ws://localhost:8199',setups:['{"setup":{}}'],read:true,lock:true}));await till(()=>got.some(m=>m[0]==='out'||m[0]==='end'),20000);await W(500);
 const end=got.find(m=>m[0]==='end');out('info ear: '+JSON.stringify(got.slice(0,4))+' level '+(window.__lv||0));
 if(end)out('info ear stopped here: '+JSON.stringify(end[1]));else{ok(got.some(m=>m[0]==='ready')&&got.some(m=>m[0]==='out'),'live listen runs in the shell');out('SHOT 7-listen');await W(1500);out('SLEEP');const n=got.length,t0=Date.now();
  await till(()=>Date.now()-t0>14000&&!document.hidden,60000);await W(1500);const late=got.slice(n).filter(m=>m[0]==='out'),gap=Math.max(...late.slice(1).map((m,i)=>m[2]-late[i][2]));ok(late.length>8&&gap<3000,'kept translating while away: '+late.length+' pieces, longest gap '+gap+' ms');ok(T.all.length>0,'text on screen '+T.all.length);out('SHOT 8-back');await W(1500);lStop()}
 L.on=true;L.from='vi';got.length=0;earGo(1);await till(()=>got.some(m=>m[0]==='end'),20000);out('info real Google with a bad key: '+JSON.stringify(got)+' | '+$('notice').textContent);
}catch(e){out('FAIL stopped: '+e.message+' '+(e.stack||'').slice(0,300))}out('DONE')})})();
