// Thử tệp cài bản debug trên máy thật hoặc máy giả lập qua adb. Google là giả lập; micro, camera, quyền, dịch vụ nền là thật của máy.
// Dùng: ADB=<đường dẫn adb> node device.cjs <thư mục ảnh ra>   (đã cài app-debug.apk và cấp quyền)
const {execSync,spawnSync}=require('child_process');const A=process.env.ADB||'adb',P='io.github.noivadich.talktranslate',out=process.argv[2],only=process.argv[3]||'';
const sh=c=>execSync(A+' shell '+JSON.stringify(c),{timeout:60000}).toString().trim(),W=ms=>new Promise(r=>setTimeout(r,ms));let pass=0,bad=0;const ok=(c,n)=>{c?pass++:bad++;console.log((c?'ok   ':'FAIL ')+n)};
const shot=n=>{require('fs').writeFileSync(out+'/'+n+'.png',execSync(A+' exec-out screencap -p',{maxBuffer:3e7,timeout:60000}))};
(async()=>{
const pid=sh('pidof '+P);execSync(`${A} forward tcp:9333 localabstract:webview_devtools_remote_${pid}`);
let page;for(let i=0;i<20&&!page;i++){try{page=(await (await fetch('http://127.0.0.1:9333/json')).json()).find(x=>x.type==='page')}catch{await W(2000)}}
const ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const wait={};
ws.onmessage=e=>{const m=JSON.parse(e.data);if(wait[m.id]){wait[m.id](m);delete wait[m.id]}};
const ev=x=>new Promise((res,rej)=>{const i=++id;wait[i]=m=>m.result&&!m.result.exceptionDetails?res(m.result.result.value):rej(new Error(JSON.stringify(m.error||m.result.exceptionDetails.exception)));ws.send(JSON.stringify({id:i,method:'Runtime.evaluate',params:{expression:x,awaitPromise:true,returnByValue:true,userGesture:true}}))});
const until=async(x,s=40)=>{for(let i=0;i<s;i++){if(await ev(x))return true;await W(1000)}return false};
const part=async(n,f)=>{if(only&&!only.split(',').includes(n))return;const t=Date.now();try{await f()}catch(e){ok(false,n+': '+e.message.slice(0,300))}console.log('     '+n,Math.round((Date.now()-t)/1000)+' s')};
await ev(`(()=>{if(window.__s)return;window.__s=[];window.WebSocket=class{constructor(){this.readyState=0;this.n=0;__s.push(this);setTimeout(()=>{this.readyState=1;this.onopen()},50)}em(o){this.onmessage({data:JSON.stringify(o)})}send(x){const m=JSON.parse(x);if(m.setup)setTimeout(()=>this.em({setupComplete:{}}),50);if(m.realtimeInput&&m.realtimeInput.audio)this.n++}close(){this.readyState=3}};
 const F=fetch;window.fetch=async(u,o)=>String(u).includes('generateContent')?new Response(JSON.stringify({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({blocks:[{box_2d:[300,200,420,800],text:'EXIT',translation:'LỐI RA'},{box_2d:[500,200,600,800],text:'Push the door',translation:'Đẩy cửa để ra ngoài'}]})}]}}]})):F(u,o);
 apiKey='TEST';for(const d of document.querySelectorAll('dialog[open]'))d.close()})()`);
await part('basic',async()=>{
  const b=await ev(`({ver:VER,n:!!Native,s:isSecureContext,md:!!navigator.mediaDevices,mix:CSS.supports('color','color-mix(in srgb,red,blue)'),w:innerWidth,sw:document.documentElement.scrollWidth,ua:navigator.userAgent.match(/Chrome\\/\\d+/)[0]})`);console.log('    ',JSON.stringify(b));ok(b.n&&b.s&&b.md&&b.mix&&b.sw<=b.w,'page runs in the app');
  await ev(`navigator.clipboard.writeText('xin chào')`);ok(await ev(`navigator.clipboard.readText()`)==='xin chào','clipboard through the phone');ok(JSON.parse(await ev(`Native.find('Settings')`)||'{}').id==='com.android.settings','finds an installed app');shot('d1-home')});
await part('mic',async()=>{
  await ev(`setMode('L');$('bVi').click()`);ok(await until(`L.on&&!!mic.stream&&__s.at(-1)&&__s.at(-1).n>5`,60),'microphone sound reaches the page');
  await W(3000);let s=sh('dumpsys activity services '+P);ok(/isForeground=true/.test(s),'background service runs');console.log('     types',(s.match(/types=\S+/)||[''])[0]);shot('d2-listen');
  const n0=await ev(`__s.at(-1).n`);sh('input keyevent 223');await W(4000);ok(/Asleep|Dozing/.test(sh('dumpsys power | grep mWakefulness=')),'screen is off');const n1=await ev(`__s.at(-1).n`);await W(20000);const r=await ev(`({n:__s.at(-1).n,on:L.on,hid:document.hidden,ctx:audio.get().state,muted:mic.track().muted})`);console.log('    ',n0,n1,JSON.stringify(r));ok(r.on&&!r.hid&&r.n-n1>50,'keeps sending sound while locked: '+(r.n-n1)+' chunks in about 20 s');
  sh('input keyevent 224');sh('wm dismiss-keyguard');await W(3000);sh('input keyevent 3');await W(3000);const h1=await ev(`__s.at(-1).n`);await W(8000);ok(await ev(`__s.at(-1).n`)-h1>20&&await ev('L.on'),'keeps going behind another app');
  sh(`am start -n ${P}/.MainActivity -a ${P}.STOP`);ok(await until('!L.on',20),'Stop button ends listening');await W(3000);ok(!/isForeground=true/.test(sh('dumpsys activity services '+P)),'service stopped')});
await part('camera',async()=>{
  await ev(`setMode('S');$('cOpen').click()`);ok(await until(`!!S.stream&&$('cVid').videoWidth>0`,60),'camera opens');console.log('    ',await ev(`$('cVid').videoWidth+'x'+$('cVid').videoHeight+' '+$('notice').textContent`));await W(3000);shot('d3-camera');
  await ev(`$('cShot').click()`);ok(await until(`!!S.photo&&!!S.photo.blocks`,30),'photo translated');await W(2000);shot('d4-photo');
  await ev(`$('cRead2').click()`);await W(8000);console.log('     voice:',await ev(`$('cRead2').textContent.trim()+' | '+$('notice').firstElementChild.textContent`));
  sh('input keyevent 4');ok(await until(`!S.photo`,20),'back button closes the photo');sh('input keyevent 3');ok(await until(`!S.stream`,20),'camera off when leaving the app');sh(`am start -n ${P}/.MainActivity`);ok(await until(`!!S.stream`,40),'camera returns')});
await part('open',async()=>{
  await ev(`setMode('C');cAct({kind:'open_app',app:'Settings'})`);await W(500);await ev(`C.all.at(-1).p.querySelector('a.go').click()`);let f='';for(let i=0;i<12&&!/settings/.test(f);i++){await W(2000);f=sh('dumpsys activity activities | grep -m1 topResumedActivity')}ok(/settings/.test(f),'opens another app from a card');sh(`am start -n ${P}/.MainActivity`)});
console.log(pass,'pass',bad,'fail');process.exit(bad?1:0)})().catch(e=>{console.error(e);process.exit(2)});
