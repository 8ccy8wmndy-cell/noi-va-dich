// Thử phần web của ứng dụng Android trong Chromium, với Google, cầu nối Android và camera giả lập.
// Dùng: node web.cjs <thư mục trang> <thư mục có cam.y4m, menu.jpg, boxes.json (mkvid.py)>
const {chromium,devices}=require('playwright');const fs=require('fs'),http=require('http'),path=require('path');
const [site,work]=process.argv.slice(2),boxes=JSON.parse(fs.readFileSync(work+'/boxes.json'));
let pass=0,bad=0;const ok=(c,n)=>{c?pass++:bad++;console.log((c?'ok   ':'FAIL ')+n)};
const srv=http.createServer((q,r)=>{const f=path.join(site,q.url==='/'?'index.html':q.url.split('?')[0]);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':{html:'text/html',js:'text/javascript',json:'application/json',png:'image/png'}[f.split('.').pop()]});r.end(fs.readFileSync(f))}).listen(8155);
const VI={"TODAY'S MENU":'THỰC ĐƠN HÔM NAY','Grilled salmon  $18':'Cá hồi nướng  $18','Beef noodle soup  $12':'Phở bò  $12','Fried rice with egg  $9':'Cơm chiên trứng  $9','Contains nuts and milk.':'Có chứa các loại hạt và sữa.','Ask staff about allergies.':'Hãy hỏi nhân viên nếu bạn bị dị ứng.',WARNING:'CẢNH BÁO','Wet floor':'Sàn ướt','Do not run':'Không được chạy'};
const init=({boxes,VI})=>{
  window.__n=[];window.__g=[];window.__cfg={};
  if(!localStorage.getItem('nvd.cfg'))localStorage.setItem('nvd.cfg',JSON.stringify({live:false}));
  window.AndroidApp=new Proxy({},{get:(_,k)=>['ocr','pack','packs','translate'].includes(k)?undefined:(...a)=>{__n.push([k,...a]);return {paste:'AIza'+'Sy1_-'.repeat(7),copy:true,find:a[0]==='Shopee'?'{"name":"Shopee","id":"com.shopee.vn"}':''}[k]}});
  const F=window.fetch;window.fetch=async(u,o)=>{if(!String(u).includes('generateContent'))return F(u,o);
    const b=JSON.parse(o.body),model=/models\/([^:]+)/.exec(u)[1];__g.push({model,b,key:o.headers['x-goog-api-key']});await new Promise((r,j)=>{setTimeout(r,__cfg.lag||300);o.signal.addEventListener('abort',()=>j(o.signal.reason))});
    if(__cfg.net)throw new TypeError('x');const st=__cfg.status&&__cfg.status[model];if(st)return new Response(JSON.stringify({error:{message:__cfg.msg||'nope'}}),{status:st});
    if(__cfg.nothink&&b.generationConfig.thinkingConfig)return new Response(JSON.stringify({error:{message:'Thinking level is not supported'}}),{status:400});
    const ps=b.contents.at(-1).parts,props=b.generationConfig.responseSchema.properties;let out;
    if(props.blocks){ // tìm lại phần ảnh đã gửi thuộc cảnh nào và bị xén ra sao
      const im=await createImageBitmap(await (await F('data:image/jpeg;base64,'+ps.find(p=>p.inlineData).inlineData.data)).blob()),c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);const px=g.getImageData(im.width/2,im.height*.8|0,1,1).data;
      const sc=px[0]>px[2]?'a':'b',ar=im.width/im.height,W=1280,H=960,w=Math.min(W,H*ar),h=Math.min(H,W/ar),x0=(W-w)/2,y0=(H-h)/2;
      out={blocks:__cfg.none?[]:boxes[sc].map(([q,t])=>({box_2d:[(q[1]-y0)/h,(q[0]-x0)/w,(q[3]-y0)/h,(q[2]-x0)/w].map(v=>Math.round(v*1000)),text:t,translation:VI[t]}))};
    }else out={question:'Món nào không có hạt?',answer:'Trong ảnh không ghi rõ từng món. Bạn nên hỏi nhân viên.',language:'vi-VN'};
    return new Response(JSON.stringify({candidates:[{finishReason:__cfg.cut?'MAX_TOKENS':'STOP',content:{parts:[{text:JSON.stringify(out)}]}}]}))};
  window.WebSocket=class{constructor(){this.readyState=0;this.sent=[];setTimeout(()=>{this.readyState=1;this.onopen()},20)}em(o){this.onmessage({data:JSON.stringify(o)})}send(x){const m=JSON.parse(x);this.sent.push(m);if(m.setup)setTimeout(()=>this.em({setupComplete:{}}),30)}close(){this.readyState=3}}};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-video-capture='+work+'/cam.y4m']});const errs=[];
const mk=async(key=true,o={})=>{const {defaultBrowserType,...d}=devices['Pixel 7'];const c=await b.newContext({...d,permissions:['microphone','camera'],...o}),p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});await p.addInitScript(init,{boxes,VI});if(key)await p.addInitScript(()=>{localStorage.setItem('nvd.key','KEY')});await p.goto('http://localhost:8155/');return p};
const W=(p,n)=>p.waitForTimeout(n),shot=(p,n)=>p.screenshot({path:work+'/'+n+'.png'}),ev=(p,f,a)=>p.evaluate(f,a),T=(p,s)=>p.textContent(s);
// hai phần độc lập, chạy cùng lúc
const photo=async()=>{
// khóa: dán qua cầu nối
let p=await mk(false);ok(await p.isVisible('#dKey'),'key guide on first open');await p.click('#kPaste');await W(p,500);ok(await ev(p,()=>apiKey.startsWith('AIza'))&&!await p.isVisible('#dKey'),'key pasted through the bridge');ok(!/iPhone|Safari/.test(await ev(p,()=>document.body.innerText)),'no iPhone wording');
await shot(p,'1-home');
// chụp
await p.click('#tS');ok(await p.isVisible('#cIntro')&&await p.isDisabled('#cShot'),'camera intro first');await shot(p,'2-intro');ok(await ev(p,()=>document.documentElement.scrollWidth<=innerWidth),'no sideways scroll');
await p.click('#cOpen');await W(p,1500);ok(await p.isVisible('#cVid')&&!await p.isVisible('#cIntro'),'camera opens');ok(await ev(p,()=>__g.length)===0,'nothing sent before the button');await shot(p,'3-live-view');
await p.click('#cShot');ok(/Translating/.test(await T(p,'#cSay')),'says it is translating');await W(p,900);let g=await ev(p,()=>__g.at(-1));
ok(g.model==='gemini-3.8-flash'&&/Vietnamese/.test(g.b.contents[0].parts[0].text)&&g.key==='KEY'===false,'request model and language');ok(/Phở bò/.test(await T(p,'#cOut'))&&/Beef noodle/.test(await T(p,'#cOut')),'list shows both languages');ok(await ev(p,()=>!S.stream),'camera off after the photo');await shot(p,'4-photo');
await p.click('#cBig');await W(p,200);await shot(p,'5-full');await p.click('#cOrig');ok(await p.getAttribute('#cOrig','aria-pressed')==='true','original toggle');await p.click('#cOrig');await p.click('#cBig');
await p.click('#cRead2');let n=await ev(p,()=>__n.filter(x=>x[0]==='speak').at(-1));ok(/Phở bò/.test(n[2])&&n[3]==='vi-VN','read aloud uses the phone voice');ok(await T(p,'#cRead2 span')==='Stop','stop label');await ev(p,i=>nativeVoice(i,'none'),n[1]);ok(/no voice for Vietnamese/.test(await T(p,'#notice'))&&await T(p,'#cRead2 span')==='Read aloud','missing voice explained');
// hỏi
await p.fill('#cQ','Món nào không cay?');await p.click('#cAskT button');await W(p,600);ok(/hỏi nhân viên/.test(await T(p,'.qa'))&&/không cay/.test(await T(p,'.qa')),'typed question');
let r=await p.locator('#cMic').boundingBox();await p.mouse.move(r.x+20,r.y+20);await p.mouse.down();await W(p,1500);await p.mouse.up();await W(p,700);g=await ev(p,()=>{const x=__g.at(-1).b.contents;return {n:x.length,img:x.filter(c=>c.parts.some(q=>q.inlineData&&q.inlineData.mimeType==='image/jpeg')).length,wav:x.at(-1).parts[0].inlineData&&atob(x.at(-1).parts[0].inlineData.data).slice(0,4)}});
ok(g.wav==='RIFF'&&g.img===1&&g.n===3,'spoken question with one copy of the photo '+JSON.stringify(g));ok(await ev(p,()=>document.querySelectorAll('.qa').length===2)&&(await ev(p,()=>__n.filter(x=>x[0]==='speak').at(-1)))[3]==='vi-VN','spoken answer read aloud');ok(await ev(p,()=>!mic.stream),'mic closed after asking');ok(await ev(p,()=>{const c=$('cPic'),d=c.getContext('2d').getImageData(c.width/2,c.height*.8|0,1,1).data;return d[3]===255&&d[0]>200}),'photo still on screen after a spoken question');await shot(p,'6-ask');
await p.click('#bSave');ok(/^photo-/.test((await ev(p,()=>__n.at(-1)))[1]),'save through the phone');
// đổi tiếng thì dịch lại; quay lại thì về camera
let c0=await ev(p,()=>__g.length);await p.selectOption('#cTo','ja');await W(p,700);ok(await ev(p,()=>__g.length)===c0+1&&/Japanese/.test(await ev(p,()=>__g.at(-1).b.contents[0].parts[0].text)),'new language translates again');
ok(await ev(p,()=>nativeBack())===true,'back closes the photo');await W(p,900);ok(await ev(p,()=>!!S.stream&&!S.photo),'camera again');ok(await ev(p,()=>nativeBack())===false,'back leaves when nothing is open');
await p.setInputFiles('#cFile',work+'/menu.jpg');await W(p,900);ok(/Phở bò/.test(await T(p,'#cOut')),'photo from the gallery');await shot(p,'7-gallery');
// lỗi
const fail=async(c,re,name)=>{await ev(p,c=>{__cfg=c},c);await p.setInputFiles('#cFile',work+'/menu.jpg');await W(p,1300);ok(re.test(await T(p,'#notice')),name+': '+(await T(p,'#notice')).slice(0,90))};
await fail({status:{'gemini-3.8-flash':429,'gemini-3.5-flash-lite':429,'gemini-flash-lite-latest':429}},/used up/,'quota');ok(await p.isVisible('#cOut >> text=Try again'),'try again offered');
await ev(p,()=>{__cfg={status:{'gemini-3.8-flash':503}}});await p.click('#cOut >> text=Try again');await W(p,1000);ok(/Phở bò/.test(await T(p,'#cOut'))&&await ev(p,()=>__g.at(-1).model)==='gemini-3.5-flash-lite','falls back to the second model');
await fail({net:1},/Could not connect/,'network');await fail({cut:1},/too much text/,'too long');await fail({status:{'gemini-3.8-flash':400},msg:'API key not valid'},/did not accept/,'bad key');
await ev(p,()=>{__cfg={nothink:1}});await p.setInputFiles('#cFile',work+'/menu.jpg');await W(p,1300);ok(/Phở bò/.test(await T(p,'#cOut')),'works when thinking level is refused');
await ev(p,()=>{__cfg={none:1}});await p.setInputFiles('#cFile',work+'/menu.jpg');await W(p,900);ok(/No readable text/.test(await T(p,'#cSay')),'no text');
await ev(p,()=>{__cfg={lag:1500}});await p.setInputFiles('#cFile',work+'/menu.jpg');await W(p,300);await p.click('#cBack');await W(p,2000);ok(await ev(p,()=>!S.photo&&!!S.stream)&&!await T(p,'#cSay'),'leaving early drops the late answer');
await p.close()};
const rest=async()=>{
// Live: đứng yên thì dịch một lần, đổi cảnh thì xóa và dịch lại
let p=await mk();await p.click('#tS');await p.click('#cOpen');await W(p,600);const l0=await ev(p,()=>S.auto);await p.click('#cAuto');ok(!l0&&await ev(p,()=>S.auto&&JSON.parse(localStorage.getItem('nvd.cfg')).live===true),'Live switch is remembered');const log=[];let s1=false,over=false;
for(let i=0;i<100&&!(over&&log.at(-1)&&log.at(-1).n>1);i++){await W(p,250);const x=await ev(p,()=>({n:__g.length,ink:(()=>{const c=$('cOver');if(!c.width)return false;if(c.style.opacity==='0')return false;return c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v=>v)})()}));log.push(x);if(x.ink&&!over){over=true;await shot(p,'8-live')}}
const calls=log.at(-1).n;ok(over,'live draws over the camera');ok(calls===2,'live sends only on a new still scene: '+calls+' for 2 scenes');ok(log.some((x,i)=>i&&log[i-1].ink&&!x.ink),'overlay cleared when the scene changes');ok((await ev(p,()=>__g.at(-1).model))==='gemini-3.5-flash-lite','live uses the light model');
await ev(p,()=>{__cfg={status:{'gemini-3.5-flash-lite':429,'gemini-flash-lite-latest':429}};L2.picSeen=null;L2.picAt=0;const n=__g.length;window.__n0=n});for(let i=0;i<32&&!/used up/.test(await T(p,'#notice'));i++)await W(p,250);await W(p,1500);ok(/used up/.test(await T(p,'#notice'))&&await ev(p,()=>S.auto&&__g.length-__n0)<=2,'live pauses on quota and stays on '+await ev(p,()=>__g.length-__n0));await ev(p,()=>{__cfg={}});
await p.click('#tT');ok(await ev(p,()=>!S.stream),'camera closed when leaving the tab');
// Nghe liên tục: báo cho dịch vụ nền
await p.click('#tL');await p.click('#bVi');await W(p,900);ok(await ev(p,()=>L.on&&__n.some(x=>x[0]==='listen'&&x[1]===true)),'service starts with live listen');await W(p,2200);ok(await ev(p,()=>__n.some(x=>x[0]==='awake'&&x[1]===true)),'screen kept on');await ev(p,()=>nativeStop());ok(await ev(p,()=>!L.on&&__n.filter(x=>x[0]==='listen').at(-1)[1]===false),'service stops');
await p.uncheck('#cLock');await ev(p,()=>{__n.length=0});await p.click('#bVi');await W(p,700);ok(await ev(p,()=>L.on&&!__n.some(x=>x[0]==='listen')),'no service when the option is off');await ev(p,()=>lStop());
// thẻ hành động
const card=(a)=>ev(p,a=>{cAct(a);const g=C.all.at(-1).p;return [...g.querySelectorAll('a')].map(x=>[x.textContent,x.getAttribute('href')])},a);await p.click('#tC');
let k=await card({kind:'message',to:'0912345678',text:'Tôi về lúc 7 giờ'});ok(/^sms:0912345678\?body=/.test(k[0][1]),'sms link '+k[0][1].slice(0,40));
k=await card({kind:'open_app',app:'YouTube'});ok(k[0][1]==='ttapp:com.google.android.youtube'&&/play|market/i.test(JSON.stringify(k)),'opens YouTube');k=await card({kind:'open_app',app:'YouTube',search:'jazz'});ok(k[0][1]==='https://www.youtube.com/results?search_query=jazz','searches YouTube');
k=await card({kind:'open_app',app:'Shopee'});ok(k[0][1]==='ttapp:com.shopee.vn','finds any installed app');k=await card({kind:'open_app',app:'Abcxyz'});ok(/^market:/.test(k[0][1]),'unknown app goes to Google Play');
k=await card({kind:'directions',place:'Hồ Gươm'});ok(/google\.com\/maps\/dir/.test(k[0][1])&&/^geo:/.test(k[1][1])||/^geo:/.test(JSON.stringify(k)),'directions '+JSON.stringify(k).slice(0,120));k=await card({kind:'call',to:'0912345678',app:'facetime'});ok(k[0][1]==='tel:0912345678','call');await shot(p,'9-chat');
await p.close();
p=await mk(true,{viewport:{width:360,height:640}});await p.click('#tS');await W(p,300);ok(await ev(p,()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('.tabs button')].every(b=>b.scrollWidth<=b.clientWidth+1)),'fits a small phone');await shot(p,'10-small');await p.click('#cOpen');await W(p,900);await p.click('#cShot');await W(p,900);await shot(p,'11-small-photo');
p=await mk(true,{colorScheme:'dark'});await p.click('#tS');await p.setInputFiles('#cFile',work+'/menu.jpg');await W(p,900);await shot(p,'12-dark');
};
await Promise.all([photo(),rest()]);
console.log('page errors:',errs);console.log(pass,'pass',bad,'fail');await b.close();srv.close();process.exit(bad||errs.length?1:0)})().catch(e=>{console.error(e);process.exit(2)});
