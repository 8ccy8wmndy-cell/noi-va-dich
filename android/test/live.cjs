// Thử dịch trực tiếp (web/live.js) với camera giả lia được, bộ đọc chữ và bộ dịch giả của vỏ Android.
// Bộ đọc chữ giả tìm dấu hồng trong đúng tấm ảnh trang gửi, nên sai lệch vị trí nào cũng lộ ra.
// Dùng: node live.cjs <thư mục trang> <thư mục để ảnh chụp>
const {chromium,devices}=require('playwright');const fs=require('fs'),http=require('http'),path=require('path');const [site,work]=process.argv.slice(2);
let pass=0,bad=0;const ok=(c,n)=>{c?pass++:bad++;console.log((c?'ok   ':'FAIL ')+n)};
const srv=http.createServer((q,r)=>{const f=path.join(site,q.url==='/'?'index.html':q.url.split('?')[0]);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':{html:'text/html',js:'text/javascript',json:'application/json',png:'image/png'}[f.split('.').pop()]});r.end(fs.readFileSync(f))}).listen(8156);
const init=o=>{
  const cv=document.createElement('canvas');cv.width=1080;cv.height=1920;const g=cv.getContext('2d');
  const EN=window.EN=[['TODAY’S MENU',54,0],['Grilled salmon  $18',36,110],['Beef noodle soup  $12',36,190],['Fried rice with egg  $9',36,270],['Please ask our staff about nuts and',30,390],['milk before you order your food.',30,434],['Open daily 9 am to 10 pm',36,540]];
  const VI=window.VI={'TODAY’S MENU':'THỰC ĐƠN HÔM NAY','Grilled salmon  $18':'Cá hồi nướng  $18','Beef noodle soup  $12':'Phở bò  $12','Fried rice with egg  $9':'Cơm chiên trứng  $9','Please ask our staff about nuts and milk before you order your food.':'Vui lòng hỏi nhân viên về các loại hạt và sữa trước khi gọi món.','Open daily 9 am to 10 pm':'Mở cửa hằng ngày 9 giờ sáng đến 10 giờ tối'};
  window.cam={x:240,y:560,a:0,vx:0,vy:0,text:o.text||EN,blank:false};window.cost={ocr:0};
  const noise=document.createElement('canvas');noise.width=1700;noise.height=2600;{const n=noise.getContext('2d');let s=7;const R=()=>(s=s*16807%2147483647)/2147483647;n.fillStyle='#7a6552';n.fillRect(0,0,1700,2600);for(let i=0;i<500;i++){n.fillStyle=`hsl(${20+R()*30} 25% ${25+R()*35}%)`;n.fillRect(R()*1700,R()*2600,30+R()*160,20+R()*90)}}
  let last=performance.now();const draw=()=>{const t=performance.now(),dt=(t-last)/1000;last=t;cam.x+=cam.vx*dt;cam.y+=cam.vy*dt;g.setTransform(1,0,0,1,0,0);g.drawImage(noise,cam.x-540,cam.y-900);g.setTransform(1,0,0,1,cam.x,cam.y);g.rotate(cam.a);
    if(!cam.blank){g.fillStyle='#faf0dc';g.fillRect(-60,-70,720,720);g.fillStyle='#ff00c8';g.fillRect(-60,-70,28,28);g.fillRect(632,-70,28,28);g.fillStyle='#3c1e14';g.textBaseline='top';for(const [s,h,y] of cam.text){g.font='700 '+h+'px sans-serif';g.fillText(s,0,y)}}
    g.setTransform(1,0,0,1,0,0);g.fillStyle=`rgb(${t/10%255|0},0,0)`;g.fillRect(0,0,2,2);requestAnimationFrame(draw)};draw();
  navigator.mediaDevices.getUserMedia=async()=>cv.captureStream(30);
  // tìm hai dấu hồng trong một hình
  window.marks=(im,W,H)=>{const c=document.createElement('canvas');c.width=W;c.height=H;const q=c.getContext('2d',{willReadFrequently:true});q.drawImage(im,0,0,W,H);const d=q.getImageData(0,0,W,H).data;let L=[0,0,0],xs=[];for(let i=0;i<d.length;i+=4)if(d[i]>200&&d[i+1]<90&&d[i+2]>130){const p=i/4;xs.push([p%W,p/W|0])}if(xs.length<20)return null;const m=(Math.min(...xs.map(v=>v[0]))+Math.max(...xs.map(v=>v[0])))/2,f=k=>{const s=xs.filter(v=>(v[0]>m)===k);return s.length?[s.reduce((a,v)=>a+v[0],0)/s.length,s.reduce((a,v)=>a+v[1],0)/s.length]:null},a=f(false),b=f(true);if(!a||!b||b[0]-a[0]<20)return null;const z=Math.hypot(b[0]-a[0],b[1]-a[1])/692,an=Math.atan2(b[1]-a[1],b[0]-a[0]);return {z,a:an,at:(x,y)=>[a[0]+z*((x+46)*Math.cos(an)-(y+56)*Math.sin(an)),a[1]+z*((x+46)*Math.sin(an)+(y+56)*Math.cos(an))]}};
  const mx=document.createElement('canvas').getContext('2d');const wide=(s,h)=>{mx.font='700 '+h+'px sans-serif';return mx.measureText(s).width};
  window.packs=new Set(o.packs||['en','vi']);window.__g=[];window.__cfg={};window.calls=[];
  const back=(id,v,t)=>setTimeout(()=>nativeReply(id,v),t);
  window.AndroidApp=new Proxy({
    async ocr(id,b64,sc){cost.ocr++;calls.push(sc);const im=await createImageBitmap(await (await F('data:image/jpeg;base64,'+b64)).blob()),m=marks(im,im.width,im.height),J=()=>(Math.random()-.5)*2;
      const mine=/[一-龥]/.test(cam.text[0][0])?'chinese':'latin';
      if(!m||sc!==mine)return back(id,{blocks:sc===mine||!m?[]:[[{t:'~|l',q:[10,10,40,10,40,30,10,30]}]],sure:.35},o.slow||130);
      const line=([s,h,y])=>{const w=wide(s,h);let t=s;if(o.typo&&Math.random()<.2)t=s.replace(/o/,'0');const v=[[0,0],[w,0],[w,h],[0,h]].map(p=>m.at(p[0],y+p[1]));return {t,q:v.flatMap(p=>[p[0]+J(),p[1]+J()])}};
      const ins=l=>{for(let i=0;i<8;i+=2)if(l.q[i]<-5||l.q[i]>im.width+5||l.q[i+1]<0||l.q[i+1]>im.height)return false;return true};const L=cam.text.map(line);
      back(id,{sure:.9,blocks:(L.length>5?[[L[0]],L.slice(1,4),L.slice(4,6),L.slice(6)]:[L]).map(b=>b.filter(ins)).filter(b=>b.length)},o.slow||130)},
    translate(id,list,from,to,hint){const l=JSON.parse(list);calls.push('tr'+l.length);const f=from||(/[一-龥]/.test(l[0])?'zh':'en'),need=[f,to].filter(c=>!packs.has(c));back(id,{lang:f,need,out:l.map(t=>need.length?null:'máy: '+(VI[t]||VI[t.replace(/0/,'o')]||t))},60)},
    packs(id){back(id,{have:[...packs]},10)},
    pack(id,c){calls.push('pack '+c);if(o.badpack&&!window.fixed)return back(id,{error:'IOException net'},300);setTimeout(()=>packs.add(c),300);back(id,{have:[]},320)}},
   {get:(t,k)=>t[k]||(()=>'')});
  const F=window.fetch;window.fetch=async(u,q)=>{if(!String(u).includes('generateContent'))return F(u,q);const b=JSON.parse(q.body),pr=b.generationConfig.responseSchema.properties;__g.push({kind:Object.keys(pr)[0],b,url:u});await new Promise(r=>setTimeout(r,400));
    if(__cfg.status)return new Response('{"error":{"message":"quota"}}',{status:__cfg.status});
    const out=pr.translations?{translations:JSON.parse(b.contents[0].parts[0].text).map(t=>VI[t]||VI[t.replace(/0/,'o')]||'?'+t)}:{blocks:[{box_2d:[400,200,480,800],text:'Вход',translation:'Lối vào'}]};
    return new Response(JSON.stringify({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(out)}]}}]}))}};
(async()=>{const b=await chromium.launch(),errs=[];
const mk=async(o={},key='KEY',cfg)=>{const {defaultBrowserType,...d}=devices['Pixel 7'];const c=await b.newContext({...d,deviceScaleFactor:o.dsf||2}),p=await c.newPage();p.on('pageerror',e=>errs.push(e.message+(e.stack||'').slice(0,300)));await p.addInitScript(init,o);await p.addInitScript(([k,c])=>{if(k)localStorage.setItem('nvd.key',k);else localStorage.setItem('nvd.keySeen','1');if(c)localStorage.setItem('nvd.cfg',JSON.stringify(c))},[key,cfg]);await p.goto('http://localhost:8156/');await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));await p.click('#tS');await p.click('#cOpen');return p};
const ev=(p,f,a)=>p.evaluate(f,a),W=(p,n)=>p.waitForTimeout(n),shot=(p,n)=>p.screenshot({path:work+'/'+n+'.png'}),till=async(p,f,ms=6000)=>{const t=Date.now();for(;;){const v=await ev(p,f);if(v)return Date.now()-t;if(Date.now()-t>ms)return 0;await W(p,40)}};
const shown=p=>ev(p,()=>L2.items.map(i=>(known(i.src)||i||{}).dst));
// lệch bao nhiêu điểm ảnh màn hình giữa bản dịch và dòng chữ thật đang thấy trong video
const err=(p,ms)=>ev(p,async ms=>{const out=[],t0=performance.now();while(performance.now()-t0<ms){await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const c=crop(),cw=$('cOver').clientWidth,ch=$('cOver').clientHeight,k=document.createElement('canvas');k.width=cw;k.height=ch;k.getContext('2d').drawImage(c.v,c.x,c.y,c.w,c.h,0,0,cw,ch);const m=marks(k,cw,ch),i=L2.items.find(x=>/salmon/.test(x.src)),o=$('cOver');if(!m||!i||o.style.opacity==='0'){out.push(null);continue}
  const s=/translate\((-?[\d.]+)px, (-?[\d.]+)px/.exec(o.style.transform)||[0,0,0],z=cw/i.fw,l=EN[1],g=document.createElement('canvas').getContext('2d');g.font='700 36px sans-serif';const q=m.at(g.measureText(l[0]).width/2,l[2]+18);out.push(Math.hypot(i.x*z+ +s[1]-q[0],i.y*z+ +s[2]-q[1]))}
  const v=out.filter(x=>x!=null).sort((a,b)=>a-b);return {n:out.length,hid:out.length-v.length,mid:+(v[v.length>>1]||999).toFixed(1),p90:+(v[v.length*.9|0]||999).toFixed(1)}},ms);
const main=async()=>{
  const p=await mk();let t=await till(p,()=>L2.items.length>4&&L2.any);ok(t>0&&t<2500,'translation appears without any button, after '+t+' ms');await shot(p,'live-1-phone');
  ok(await ev(p,()=>!$('cBy').hidden),'Google Translate credited for on-phone text');ok(await ev(p,()=>L2.items.length)===6,'paragraph joined, menu lines kept apart: '+await ev(p,()=>L2.items.length));
  t=await till(p,()=>L2.items.length&&L2.items.every(i=>(known(i.src)||{}).by===2));ok(t>0,'Gemini improves the text while held still, '+t+' ms');await shot(p,'live-2-better');ok(await ev(p,()=>$('cBy').hidden),'credit gone when Gemini text shows');
  await W(p,2500);ok(await ev(p,()=>__g.length)===1,'Gemini asked once for the same scene: '+await ev(p,()=>__g.length));ok(await ev(p,()=>__g.every(x=>x.kind==='translations')),'no picture sent when the phone can read the text');
  let e=await err(p,800);ok(e.mid<3&&e.hid===0,'still: '+JSON.stringify(e));
  await ev(p,()=>{cam.vx=90;cam.vy=-60});e=await err(p,1500);await shot(p,'live-3-pan');ok(e.mid<12&&e.hid<e.n*.2,'slow pan: '+JSON.stringify(e));
  await ev(p,()=>{cam.vx=-260;cam.vy=60});e=await err(p,1000);ok(e.mid<30&&e.hid<e.n*.5,'faster pan: '+JSON.stringify(e));
  await ev(p,()=>{cam.vx=cam.vy=0;cam.x=240;cam.y=560;cam.a=.14});await W(p,1500);e=await err(p,500);ok(e.mid<4,'tilted sign: '+JSON.stringify(e));await shot(p,'live-4-tilt');
  await ev(p,()=>{cam.blank=true});t=await till(p,()=>!L2.any||$('cOver').style.opacity==='0');ok(t>0&&t<1500,'overlay goes when the text goes, '+t+' ms');await ev(p,()=>{cam.blank=false;cam.a=0});await W(p,1500);ok(await ev(p,()=>L2.any&&__g.filter(x=>x.kind==='translations').length)<=2,'known lines are not sent again');
  await p.selectOption('#cTo','ja');await W(p,300);ok(/Japanese/.test(await T(p,'#cPack'))&&await p.isVisible('#cPack'),'asks to download a missing language');await shot(p,'live-5-pack');await p.click('#cPack button');await W(p,900);ok(await ev(p,()=>calls.includes('pack ja'))&&!await p.isVisible('#cPack'),'downloads it');
  await p.selectOption('#cTo','vi');await W(p,800);await p.click('#cAuto');await W(p,300);const n=await ev(p,()=>cost.ocr);await W(p,600);ok(await ev(p,()=>cost.ocr)-n<=0&&!await ev(p,()=>$('cOver').getContext('2d').getImageData(0,0,$('cOver').width,$('cOver').height).data.some(v=>v)),'Live off stops and clears');
  await p.click('#cAuto');await W(p,1200);ok(await ev(p,()=>L2.any),'Live on again');await p.click('#tT');const m=await ev(p,()=>cost.ocr);await W(p,700);ok(await ev(p,()=>cost.ocr)===m&&await ev(p,()=>!S.stream&&!L2.raf),'leaving the tab stops everything');await p.close()};
const T=(p,s)=>p.textContent(s);
const others=async()=>{
  let p=await mk({typo:true,slow:300});await W(p,6000);const set=new Set();for(let i=0;i<12;i++){await W(p,150);set.add((await shown(p)).join('|'))}ok(set.size<=2,'no flicker with misread letters: '+set.size+' variants');ok(await ev(p,()=>__g.length)<=3,'misreadings do not flood Gemini: '+await ev(p,()=>__g.length));await p.close();
  p=await mk({text:[['欢迎光临',60,0],['请勿吸烟',60,120],['营业时间九点到五点',50,240]],packs:['en','vi','zh']},'KEY');await ev(p,()=>Object.assign(VI,{'欢迎光临':'Chào mừng quý khách','请勿吸烟':'Vui lòng không hút thuốc','营业时间九点到五点':'Giờ mở cửa 9 giờ đến 5 giờ'}));const t=await till(p,()=>L2.items.length===3&&L2.any,9000);ok(t>0,'finds Chinese by itself after '+t+' ms');await W(p,1500);await shot(p,'live-6-chinese');await p.close();
  p=await mk({},null);const u=await till(p,()=>L2.any);await W(p,1500);ok(u>0&&await ev(p,()=>__g.length)===0,'works on the phone alone without a Google key');await p.close();
  p=await mk({badpack:true,packs:['en']},'KEY');await W(p,300);await ev(p,()=>{__cfg={status:429}});await p.click('#cPack button');await W(p,900);ok(/could not be downloaded/.test(await T(p,'#notice'))&&await p.isEnabled('#cPack button'),'failed download can be tried again');await ev(p,()=>{fixed=1});await p.click('#cPack button');await W(p,1500);ok(await ev(p,()=>L2.any&&L2.items.every(i=>(known(i.src)||{}).by===1)),'phone translation goes on when the Gemini quota is used up');await p.close();
  p=await mk({},'KEY',{camFrom:'ru'});await W(p,4500);ok(await ev(p,()=>cost.ocr===0&&__g.length===1&&__g[0].kind==='blocks'&&L2.items[0].dst==='Lối vào'),'Russian goes to Gemini as one picture '+JSON.stringify(await ev(p,()=>[cost.ocr,__g.length,L2.items.length])));await p.close();
  p=await mk({});await ev(p,()=>{cam.blank=true});await W(p,5500);ok(await ev(p,()=>__g.length)<=2,'empty view does not send many pictures: '+await ev(p,()=>__g.length));await p.click('#cShot');await W(p,900);ok(await ev(p,()=>!!S.photo&&!L2.raf&&__g.at(-1).kind==='blocks'),'photo mode still works');await p.click('#cBack');await W(p,900);ok(await ev(p,()=>!!L2.raf&&S.auto),'back to live after the photo');await p.close()};
await Promise.all([main(),others()]);console.log('page errors:',errs);console.log(pass,'pass',bad,'fail');await b.close();srv.close();process.exit(bad||errs.length?1:0)})().catch(e=>{console.error(e);process.exit(2)});
