// Thử thẻ Camera trên trang web (không có vỏ ứng dụng) như trên iPhone, với Google và camera giả lập, cả hai tiếng.
// Dùng: node page.cjs <gốc kho> <thư mục có cam.y4m, menu.jpg, boxes.json (mkvid.py)>
const {chromium,devices}=require('playwright');const fs=require('fs'),http=require('http'),path=require('path');
const [site,work]=process.argv.slice(2),boxes=JSON.parse(fs.readFileSync(work+'/boxes.json'));
let pass=0,bad=0;const ok=(c,n)=>{c?pass++:bad++;console.log((c?'ok   ':'FAIL ')+n)};
const srv=http.createServer((q,r)=>{const f=path.join(site,q.url==='/'?'index.html':q.url.split('?')[0]);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':{html:'text/html',js:'text/javascript',json:'application/json',png:'image/png'}[f.split('.').pop()]});r.end(fs.readFileSync(f))}).listen(8157);
const VI={"TODAY'S MENU":'THỰC ĐƠN HÔM NAY','Grilled salmon  $18':'Cá hồi nướng  $18','Beef noodle soup  $12':'Phở bò  $12','Fried rice with egg  $9':'Cơm chiên trứng  $9','Contains nuts and milk.':'Có chứa các loại hạt và sữa.','Ask staff about allergies.':'Hãy hỏi nhân viên nếu bạn bị dị ứng.',WARNING:'CẢNH BÁO','Wet floor':'Sàn ướt','Do not run':'Không được chạy'};
const init=({boxes,VI})=>{
  window.__n=[];window.__g=[];window.__cfg={};
  if(!localStorage.getItem('nvd.cfg'))localStorage.setItem('nvd.cfg',JSON.stringify({}));
  window.__s=[];window.SpeechSynthesisUtterance=class{constructor(t){this.text=t}};const vs=[{lang:'vi-VN'},{lang:'en-US'}];Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>vs,speak:u=>{__s.push([u.text,u.lang])},cancel(){},speaking:false,pending:false}});if(sessionStorage.noCam)Object.defineProperty(navigator,'mediaDevices',{value:sessionStorage.noCam==='deny'?{getUserMedia:async()=>{throw new DOMException('x','NotAllowedError')},enumerateDevices:async()=>[]}:undefined});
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
const TX={vi:{say:/Giữ yên máy/,look:/Đang dịch ảnh/,q:/Bạn: /,noVoice:/Trợ năng/,deny:/Bạn tải lại trang/,none:/Safari/,quota:/hết lượt/,read:'Đọc to',file:/^anh-/},en:{say:/Hold the phone still/,look:/Translating the photo/,q:/You: /,noVoice:/Accessibility/,deny:/Reload the page/,none:/Safari/,quota:/used up/,read:'Read aloud',file:/^photo-/}};
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-video-capture='+work+'/cam.y4m']}),errs=[];
const run=async lang=>{const X=TX[lang],{defaultBrowserType,...d}=devices['iPhone 13'];
const mk=async(o={},cam)=>{const c=await b.newContext({...d,permissions:['microphone','camera'],...o}),p=await c.newPage();p.on('pageerror',e=>errs.push(lang+' '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon/.test(m.text()))errs.push(lang+' '+m.text())});
  await p.addInitScript(c=>{localStorage.setItem('nvd.key','AIza'+'Sy1_-'.repeat(7));if(c)sessionStorage.noCam=c},cam);await p.addInitScript(init,{boxes,VI});await p.goto('http://localhost:'+srv.address().port+(lang==='en'?'/en/index.html':'/'));await p.waitForTimeout(500);return p};
const W=(p,n)=>p.waitForTimeout(n),ev=(p,f,a)=>p.evaluate(f,a),T=(p,s)=>p.textContent(s),shot=(p,n)=>p.screenshot({path:work+'/w-'+lang+'-'+n+'.png'}),k=(c,n)=>ok(c,lang+' '+n);
const fits=p=>ev(p,()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('.tabs button,#cBar .cb,#cActs .cb')].every(b=>b.scrollWidth<=b.clientWidth+1));
let p=await mk();k(!await p.isVisible('#dKey'),'no key guide with a key');await p.click('#tS');k(await p.isVisible('#cIntro')&&await fits(p),'intro fits');await shot(p,1);
await p.click('#cOpen');let drawn=false;for(let i=0;i<80&&!drawn;i++){await W(p,200);drawn=await ev(p,()=>{const c=$('cOver');return !!(c.width&&!c.hidden&&c.style.opacity!=='0'&&c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v=>v))})}
k(drawn,'hold still draws the translation');k(await ev(p,()=>__g.length>0&&__g.every(g=>/flash-lite|flash-lite-latest/.test(g.model))),'one light-model picture per scene: '+await ev(p,()=>__g.length));await shot(p,2);
await p.click('#cShot');k(X.look.test(await T(p,'#cSay')),'says it is translating');await W(p,1000);k(/Phở bò/.test(await T(p,'#cOut'))||/Lối ra|[ạ-ỹ]/.test(await T(p,'#cOut')),'photo translated');k(await fits(p),'photo tools fit');await shot(p,3);
await p.setInputFiles('#cFile',work+'/menu.jpg');await W(p,900);k(/Phở bò/.test(await T(p,'#cOut')),'picture from the library');await shot(p,4);
await p.click('#cRead2');let s=await ev(p,()=>__s.at(-1));k(/Phở bò/.test(s[0])&&s[1]==='vi-VN','read aloud');await p.click('#cRead2');k(await T(p,'#cRead2 span')===X.read,'stop reading');
await p.fill('#cQ','Món nào không cay?');await p.click('#cAskT button');await W(p,600);k(X.q.test(await T(p,'.qa'))&&/hỏi nhân viên/.test(await T(p,'.qa')),'typed question');
const n0=await ev(p,()=>__s.length);let r=await p.locator('#cMic').boundingBox();await p.mouse.move(r.x+20,r.y+20);await p.mouse.down();await W(p,1500);await p.mouse.up();await W(p,800);s=await ev(p,n=>__s.slice(n),n0);k(s.length===2&&s[0][0]===' '&&/hỏi nhân viên/.test(s[1][0]),'spoken question, answer read aloud');await shot(p,5);
await p.selectOption('#cTo','ja');await W(p,700);await ev(p,()=>{S.photo.lang='ja'});await p.click('#cRead2');await W(p,100);k(X.noVoice.test(await T(p,'#notice')),'missing voice explained: '+(await T(p,'#notice')).slice(0,110));
await ev(p,()=>{__cfg={status:{'gemini-3.8-flash':429,'gemini-3.5-flash-lite':429,'gemini-flash-lite-latest':429}}});await p.setInputFiles('#cFile',work+'/menu.jpg');await W(p,1600);k(X.quota.test(await T(p,'#notice')),'quota message');
await ev(p,()=>{__cfg={}});const [dl]=await Promise.all([p.waitForEvent('download',{timeout:4000}).catch(()=>null),(async()=>{await p.setInputFiles('#cFile',work+'/menu.jpg');await W(p,900);await ev(p,()=>{navigator.share=undefined;navigator.canShare=undefined});await p.click('#bSave')})()]);k(!!dl&&X.file.test(dl.suggestedFilename()),'save '+(dl&&dl.suggestedFilename()));
await p.click('#tT');k(await ev(p,()=>!S.stream&&$('cam').hidden&&!document.querySelector('.dock').hidden),'other tabs close the camera');await p.click('#tS');await W(p,900);k(await ev(p,()=>!!S.stream),'camera reopens on return to the tab');await p.close();
for(const [c,x] of [['deny',X.deny],['gone',X.none]]){p=await mk({},c);await p.click('#tS');await p.click('#cOpen');await W(p,400);k(x.test(await T(p,'#notice')),c+': '+(await T(p,'#notice')).slice(0,90));if(c==='gone'){await p.setInputFiles('#cFile',work+'/menu.jpg');await W(p,900);k(/Phở bò/.test(await T(p,'#cOut')),'photo works without a camera')}await p.close()}
p=await mk({viewport:{width:320,height:568}});await p.click('#tS');k(await fits(p),'fits 320 px');await shot(p,6);await p.setInputFiles('#cFile',work+'/menu.jpg');await W(p,900);k(await fits(p),'photo fits 320 px');await shot(p,7);await p.close();
p=await mk({colorScheme:'dark'});await p.click('#tS');await p.setInputFiles('#cFile',work+'/menu.jpg');await W(p,900);await shot(p,8);await p.close();
p=await mk({viewport:{width:1280,height:800},isMobile:false});await p.click('#tS');await p.click('#cOpen');await W(p,900);await shot(p,9);await p.close()};
await Promise.all(['vi','en'].map(run));
console.log('page errors:',errs);console.log(pass,'pass',bad,'fail');await b.close();srv.close();process.exit(bad||errs.length?1:0)})().catch(e=>{console.error(e);process.exit(2)});
