// iPhone: gọi vỏ Swift qua webkit.messageHandlers, với đúng các tên mà vỏ Android dùng. paste và copy trả lời sau nên là Promise.
if(window.webkit&&webkit.messageHandlers&&webkit.messageHandlers.app){
  const app=webkit.messageHandlers.app,go=k=>(...a)=>{const p=app.postMessage([k,...a]);p.catch(()=>{});return p};
  window.AndroidApp=Object.fromEntries(['paste','copy','share','awake','black','speak','hush','save','ocr','translate','packs','pack','ear','earRead'].map(k=>[k,go(k)]))}
