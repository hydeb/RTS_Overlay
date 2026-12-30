// SPDX-License-Identifier: GPL-3.0-only
// Local OCR for a tight rectangle around one bright, unsigned HUD counter.
(() => {
  'use strict';
  const W = 12, H = 18;
  function glyphs({width:w,height:h,data},threshold) {
    if (w < 2 || h < 6 || w > 512 || h > 128 || data.length !== w*h*4) return [];
    const mask = new Uint8Array(w*h);
    const top = new Uint16Array(w).fill(h), bottom = new Int16Array(w).fill(-1);
    for (let i=0;i<mask.length;i++) {
      const p = i*4;
      if (data[p+3] < 160 || (3*data[p]+6*data[p+1]+data[p+2]) < threshold*10) continue;
      mask[i] = 1;
      const x = i%w, y = Math.floor(i/w);
      if (y < top[x]) top[x] = y;
      bottom[x] = y;
    }
    const parts = [];
    for (let x=0;x<w;) {
      if (bottom[x] < 0) { x++; continue; }
      let y0=h,y1=-1,start=x;
      while (x<w && bottom[x]>=0) {
        y0 = Math.min(y0,top[x]);
        y1 = Math.max(y1,bottom[x++]);
      }
      const width=x-start, height=y1-y0+1;
      if (height<=2 && width<=2) continue;
      if (height<6 || width<2 || width>height*1.15 || parts.length===5) return [];
      const pixels = new Uint8Array(W*H);
      for (let j=0;j<H;j++) {
        const offset=(y0+Math.floor((j+0.5)*height/H))*w+start;
        for (let i=0;i<W;i++) pixels[j*W+i]=mask[offset+Math.floor((i+0.5)*width/W)];
      }
      parts.push({pixels,aspect:width/height,height});
    }
    const tallest = Math.max(0,...parts.map(p=>p.height));
    return parts.some(p=>p.height<tallest*0.68) ? [] : parts;
  }
  function match(g,templates) {
    const scores=new Array(10).fill(Infinity);
    for (const {digit,pixels,aspect} of templates) {
      let diff=0;
      for (let i=0;i<pixels.length;i++) diff+=pixels[i]^g.pixels[i];
      const score=diff/pixels.length + Math.abs(aspect-g.aspect)*0.23;
      scores[digit]=Math.min(score,scores[digit]);
    }
    const best=Math.min(...scores), digit=scores.indexOf(best);
    if (best>0.245) return null;
    scores[digit]=Infinity;
    if (Math.min(...scores)-best<0.023) return null;
    return digit;
  }
  function read(image,templates,threshold,limit) {
    const parts=glyphs(image,threshold);
    if (!parts.length) return null;
    const digits=parts.map(g=>match(g,templates));
    if (digits.includes(null) || (digits[0]===0 && digits.length>1)) return null;
    const value=Number(digits.join(''));
    return value<=limit ? value : null;
  }
  function learn(image,threshold,text) {
    const parts=glyphs(image,threshold);
    if (!/^(0|[1-9][0-9]{0,4})$/.test(text) || parts.length!==text.length) return [];
    return parts.map((p,i)=>({...p,digit:Number(text[i])}));
  }
  function alphabet() {
    const canvas=document.createElement('canvas');
    canvas.width=48;
    canvas.height=48;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    const samples=[];
    for (const family of ['Arial','Georgia','Verdana']) {
      for (const weight of [400,700]) {
        for (const size of [14,20,28]) {
          ctx.font=weight+' '+size+'px '+family;
          for (let digit=0;digit<=9;digit++) {
            ctx.clearRect(0,0,48,48);
            ctx.fillStyle='#fff';
            ctx.fillText(String(digit),6,36);
            samples.push(...learn(ctx.getImageData(0,0,48,48),140,String(digit)));
          }
        }
      }
    }
    return samples;
  }
  function bounds(a,b) {
    const x=Math.min(a.x,b.x),y=Math.min(a.y,b.y);
    const width=Math.abs(a.x-b.x),height=Math.abs(a.y-b.y);
    if (width<3 || height<6 || width>512 || height>128) return null;
    return {x,y,width,height};
  }
  // Suppress changes until two consecutive live samples agree.
  function sample(box,image,templates,live) {
    const value=read(image,templates,box.threshold,box.limit);
    box.value=(!live || value===box.previous) ? value : null;
    box.previous=value;
  }
  const api=Object.freeze({bounds,learn,read,alphabet,sample});
  if (typeof module==='object' && module.exports) module.exports=api;
  else globalThis.HudDigits=api;
})();
