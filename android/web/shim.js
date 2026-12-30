// Cầu nối giữa trang và vỏ ứng dụng (Android, hoặc iPhone qua shim-ios.js). Không có vỏ (ví dụ khi thử trong trình duyệt) thì mọi thứ vẫn chạy, chỉ thiếu phần của máy.
const Native=window.AndroidApp||null;
if(Native){
  const def=(k,v)=>Object.defineProperty(navigator,k,{configurable:true,value:v});
  def('clipboard',{readText:async()=>{const t=await Native.paste();if(!t)throw new DOMException('empty','NotAllowedError');return t},writeText:async t=>{if(!await Native.copy(String(t)))throw new DOMException('copy','NotAllowedError')}});
  def('share',async d=>{Native.share(String(d.text||''))});
  def('canShare',undefined);
  def('wakeLock',{request:async()=>{Native.awake(true);const l={onrelease:null,release:async()=>{Native.awake(false);if(l.onrelease)l.onrelease()}};return l}});
}
// Đọc to bằng giọng có sẵn của máy: không tốn hạn mức khóa Google.
const Voice={
  id:0,end:null,
  tag:c=>({'zh-Hans':'zh-CN','zh-Hant':'zh-TW',zh:'zh-CN',en:'en-US',vi:'vi-VN'})[c]||c,
  say(text,lang,done){
    this.stop();text=String(text||'').trim();if(!text)return;const my=++this.id;this.end=done||null;
    if(Native){Native.speak(my,text,this.tag(lang));return}
    if(!window.speechSynthesis)return this.on(my,'none');
    const tag=this.tag(lang),short=tag.split('-')[0],all=speechSynthesis.getVoices(),fit=all.filter(v=>v.lang.replace('_','-').split('-')[0]===short);if(all.length&&!fit.length)return this.on(my,'none');
    const u=this.u=new SpeechSynthesisUtterance(text);u.lang=tag;const v=fit.find(v=>v.lang.replace('_','-')===tag);if(v)u.voice=v;u.onend=()=>this.on(my,'done');u.onerror=()=>this.on(my,'error');speechSynthesis.speak(u)},
  ready(){if(!Native&&window.speechSynthesis)speechSynthesis.speak(new SpeechSynthesisUtterance(' '))}, // Safari chỉ cho đọc sau một lần chạm: xin sẵn lúc nhấn nút
  stop(){const e=this.end;this.end=null;this.id++;if(Native)Native.hush();else if(window.speechSynthesis&&(speechSynthesis.speaking||speechSynthesis.pending))speechSynthesis.cancel();if(e)e('stopped')},
  on(id,what){if(id!==this.id)return;const e=this.end;this.end=null;if(e)e(what)}
};
window.nativeVoice=(id,what)=>Voice.on(id,what);
// Nút Quay lại của máy: đóng cái đang mở trước, hết thứ để đóng thì mới rời ứng dụng.
window.nativeBack=()=>{
  if(!$('dark').hidden)return true;
  const d=[...document.querySelectorAll('dialog[open]')].at(-1);if(d){d.close();return true}
  if(mode==='S'&&S.photo){camLive();return true}
  if(cfg.face&&mode==='T'){$('bFace').click();return true}
  return false};
// Nút Dừng trên thông báo khi đang nghe lúc khóa máy.
window.nativeStop=()=>lStop();
