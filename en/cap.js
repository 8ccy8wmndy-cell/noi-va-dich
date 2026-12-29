// Thu âm: đổi từ tần số của máy (thường 48 kHz) xuống 16 kHz bằng cách lấy trung bình theo diện tích.
registerProcessor('cap',class extends AudioWorkletProcessor{
  constructor(){super();this.b=new Int16Array(640);this.n=0;this.s=0;this.step=sampleRate/16000;this.left=this.step;this.acc=0}
  put(v){v=Math.max(-1,Math.min(1,v));this.s+=v*v;this.b[this.n++]=v<0?v*32768:v*32767;
    if(this.n===640){this.port.postMessage({pcm:this.b.slice().buffer,rms:Math.sqrt(this.s/640)});this.n=0;this.s=0}}
  process(i){const c=i[0][0];if(c)for(let k=0;k<c.length;k++){let w=1;
    while(w>=this.left){this.acc+=c[k]*this.left;w-=this.left;this.put(this.acc/this.step);this.acc=0;this.left=this.step}
    this.acc+=c[k]*w;this.left-=w}
    return true}
});
