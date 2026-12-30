// SPDX-License-Identifier: GPL-3.0-only
(() => {
  'use strict';
  const fields = [
    ['villagers','Villagers',500],['food','Food',99999],['wood','Wood',99999],
    ['gold','Gold',99999],['stone','Stone',99999],['idle','Idle villagers',500],
    ['used','Population',1000],['cap','Pop limit',1000],
    ...['food','wood','gold','stone'].map(k=>[k+'Workers','On '+k,500,k]),
  ];
  const dimensionsOK=(w,h)=>w>=64 && h>=32 && w<=8192 && h<=4320 && w*h<=36000000;
  function advice(boxes,step) {
    const value=k=>boxes.get(k)?.value;
    const tips=[];
    if (value('idle')>0) tips.push('Check idle villagers');
    if (value('used')!=null && value('cap')>0 && value('cap')-value('used')<=2) {
      tips.push('Check housing');
    }
    if (step) for (const [key,label,,resource] of fields) {
      const goal=resource ? step.resources[resource] : key==='villagers' ? step.villager_count : -1;
      const count=value(key);
      if (count!=null && goal>=0 && count!==goal) tips.push(label+' · '+count+' of '+goal+' planned');
    }
    return tips.join('  /  ');
  }
  function mount(ui,el) {
    const {hudField:field,hudFrame:frame,hudCrop:crop,hudLight:light}=ui;
    const boxes=new Map();
    for (const [key,name] of fields) {
      const option=el('option',name);
      option.value=key;
      field.append(option);
    }
    let epoch=0,source=null,stream=null,video=null,interval,mode='',step=null;
    let width,height,start,end,frozen,alphabet,learned=[],lastFrame,seen;
    function notice(text) { ui.hudNotice.textContent=text; }
    function help(text) { ui.hudHelp.textContent=text; }
    function selected() { return boxes.get(field.value); }
    function display() {
      if (!mode) return;
      ui.hudMode.textContent=mode;
      ui.hudValues.replaceChildren();
      for (const [key,label] of fields) {
        const box=boxes.get(key);
        if (!box) continue;
        const item=el('span',label);
        item.append(el('b',box.value ?? '—'));
        ui.hudValues.append(item);
      }
      ui.hudAdvice.textContent=boxes.size ? advice(boxes,step) : 'Open HUD reader to select counters.';
    }
    function resetSample() {
      frozen=null;
      ui.hudTraining.hidden=true;
      ui.hudDigits.value='';
      ui.hudFreeze.disabled=!selected();
      ui.hudRemove.disabled=light.disabled=!selected();
      crop.width=150;
      help('');
    }
    function stop(message='Reader off. The guide still works manually.') {
      epoch++;
      clearInterval(interval);
      if (stream) for (const track of stream.getTracks()) track.stop();
      if (video) video.srcObject=null;
      if (source && source!==video) source.width=0;
      video=source=stream=start=end=lastFrame=null;
      boxes.clear();
      learned=[];
      mode='';
      frame.width=0;
      frame.classList.remove('zoom');
      ui.hudZoom.textContent='Zoom in';
      ui.hudStop.hidden=ui.hudBar.hidden=ui.hudSetup.hidden=true;
      ui.hudValues.replaceChildren();
      ui.hudMode.textContent=ui.hudAdvice.textContent=ui.hudRead.textContent='';
      resetSample();
      field.value='villagers';
      light.value='160';
      notice(message);
    }
    function outline() {
      if (!source || ui.reader.hidden) return;
      const ctx=frame.getContext('2d');
      ctx.drawImage(source,0,0,width,height,0,0,width,height);
      const draw=(b,color)=>{
        if (!b) return;
        ctx.strokeStyle=color;
        ctx.lineWidth=2;
        ctx.strokeRect(b.x,b.y,b.width,b.height);
      };
      for (const [k,b] of boxes) draw(b,k===field.value?'#ffc35a':'#5ff1c0');
      if (start && end) draw(HudDigits.bounds(start,end),'#fff');
    }
    function paintCrop(image) {
      const tmp=el('canvas');
      tmp.width=image.width;
      tmp.height=image.height;
      tmp.getContext('2d').putImageData(image,0,0);
      const scale=Math.min(crop.width/tmp.width,crop.height/tmp.height);
      const ctx=crop.getContext('2d');
      ctx.clearRect(0,0,crop.width,crop.height);
      ctx.imageSmoothingEnabled=false;
      ctx.drawImage(tmp,0,0,tmp.width*scale,tmp.height*scale);
    }
    function pixels(b) {
      const c=el('canvas');
      c.width=b.width;
      c.height=b.height;
      const ctx=c.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(source,b.x,b.y,b.width,b.height,0,0,b.width,b.height);
      return ctx.getImageData(0,0,b.width,b.height);
    }
    function fresh() {
      if (!video) return true;
      const track=stream.getVideoTracks()[0];
      if (track.readyState!=='live' || track.getSettings().displaySurface!=='window' ||
          video.videoWidth!==width || video.videoHeight!==sourceHeight) {
        stop('Source ended or changed size. Select the window and calibrate again.');
        return false;
      }
      const stamp=video.getVideoPlaybackQuality?.().totalVideoFrames ?? video.currentTime;
      if (track.muted || video.readyState<2 || stamp===lastFrame) {
        if (track.muted || performance.now()-seen>2600) {
          for (const b of boxes.values()) b.value=b.previous=null;
          mode='Window · waiting for frames';
          ui.hudRead.textContent='No fresh frame';
          display();
        }
        return false;
      }
      mode='Window · estimated';
      lastFrame=stamp;
      seen=performance.now();
      return true;
    }
    function sample() {
      try {
        if (!source || !fresh()) return;
        outline();
        const templates=alphabet.concat(learned);
        for (const [k,b] of boxes) {
          const image=pixels(b);
          HudDigits.sample(b,image,templates,!!video);
          if (field.value===k && !frozen && !ui.reader.hidden) paintCrop(image);
        }
        ui.hudRead.textContent=selected() ? 'Reading · '+(selected().value ?? '—') : 'Draw a box to begin';
        display();
      } catch { stop('Unable to read this source. Try a PNG or use the manual guide.'); }
    }
    let sourceHeight;
    function begin(input,w,h,name) {
      if (!dimensionsOK(w,h)) throw Error();
      source=input;
      sourceHeight=h;
      mode=name;
      width=frame.width=w;
      height=frame.height=Math.ceil(h/4);
      alphabet ??= HudDigits.alphabet();
      ui.hudSetup.hidden=ui.hudBar.hidden=ui.hudStop.hidden=false;
      notice(name+' · '+w+' × '+h+'. Only the upper quarter is shown.');
      seen=performance.now();
      sample();
      if (video) interval=setInterval(sample,750);
    }
    function box(key,rect) {
      const limit=fields.find(f=>f[0]===key)[2];
      boxes.set(key,{...rect,limit,threshold:Number(light.value)});
    }
    function changeField() {
      start=end=null;
      light.value=String(selected()?.threshold ?? 160);
      resetSample();
      ui.hudRead.textContent=selected() ? 'Reading · '+(selected().value ?? '—') : 'Draw a box to begin';
      outline();
      display();
      if (selected() && !video) paintCrop(pixels(selected()));
    }
    const point=e=>{
      const r=frame.getBoundingClientRect();
      const axis=(v,size)=>Math.max(0,Math.min(size,Math.round(v*size)));
      return {x:axis((e.clientX-r.left)/r.width,width),y:axis((e.clientY-r.top)/r.height,height)};
    };
    frame.onpointerdown=e=>{
      if (!source || !e.isPrimary || e.button!==0) return;
      frame.setPointerCapture(e.pointerId);
      start=point(e);
    };
    frame.onpointermove=e=>{
      if (start && e.isPrimary) { end=point(e); outline(); }
    };
    frame.onpointercancel=()=>{ start=end=null; outline(); };
    frame.onpointerup=e=>{
      if (!start || !e.isPrimary) return;
      const rect=HudDigits.bounds(start,point(e));
      start=end=null;
      if (!rect) { outline(); help('Choose a rectangle 3–512 pixels wide and 6–128 pixels high.'); return; }
      box(field.value,rect);
      changeField();
      sample();
    };
    field.onchange=changeField;
    ui.hudRemove.onclick=()=>{ boxes.delete(field.value); changeField(); };
    ui.hudZoom.onclick=()=>{
      const zoom=frame.classList.toggle('zoom');
      ui.hudZoom.textContent=zoom?'Fit width':'Zoom in';
    };
    light.oninput=()=>{
      if (selected()) {
        selected().threshold=Number(light.value);
        selected().value=selected().previous=null;
        resetSample();
        display();
        sample();
      }
    };
    ui.hudFreeze.onclick=()=>{
      if (!selected()) return;
      frozen=pixels(selected());
      paintCrop(frozen);
      ui.hudTraining.hidden=false;
      ui.hudFreeze.disabled=true;
      ui.hudDigits.focus();
    };
    ui.hudCancel.onclick=()=>{ resetSample(); sample(); };
    ui.hudTeach.onclick=()=>{
      if (!selected() || !frozen) return;
      const text=ui.hudDigits.value;
      const examples=HudDigits.learn(frozen,selected().threshold,text);
      if (!examples.length || Number(text)>selected().limit) {
        help('Check the digits and box. Adjust brightness so each digit stands apart, then freeze again.');
        return;
      }
      learned=learned.concat(examples).slice(-60);
      for (const b of boxes.values()) b.value=b.previous=null;
      resetSample();
      display();
      sample();
      help('Learned for this source only. Verify the next readings.');
    };
    ui.hudDemo.onclick=()=>{
      stop();
      const c=el('canvas');
      c.width=960;
      c.height=480;
      const ctx=c.getContext('2d');
      ctx.fillStyle='#12202b';
      ctx.fillRect(0,0,960,120);
      const counters=[['villagers','Villagers','18'],['food','Food','425'],['wood','Wood','120'],
        ['gold','Gold','63'],['stone','Stone','200'],['idle','Idle','2']];
      counters.forEach(([key,name,num],i)=>{
        const x=24+i*156;
        ctx.fillStyle='#9fc9ba';
        ctx.font='16px Arial';
        ctx.fillText(name,x,34);
        ctx.fillStyle='#fff';
        ctx.font='700 28px Arial';
        for (const [j,digit] of Array.from(num).entries()) ctx.fillText(digit,x+j*20,84);
        box(key,{x:x-6,y:48,width:108,height:48});
      });
      begin(c,960,480,'Sample · simulated');
      changeField();
    };
    ui.hudOpen.onclick=()=>ui.hudFile.click();
    ui.hudFile.onchange=async()=>{
      const file=ui.hudFile.files[0];
      ui.hudFile.value='';
      if (!file) return;
      stop('Opening PNG…');
      const ticket=epoch;
      let bitmap;
      try {
        if (file.size>16*1024*1024 || file.size<33) throw Error();
        const header=new DataView(await file.slice(0,24).arrayBuffer());
        const w=header.getUint32(16),h=header.getUint32(20);
        if (ticket!==epoch) return;
        if (header.getUint32(0)!==0x89504e47 || header.getUint32(4)!==0x0d0a1a0a ||
            header.getUint32(8)!==13 || header.getUint32(12)!==0x49484452 || !dimensionsOK(w,h)) throw Error();
        bitmap=await createImageBitmap(file);
        if (ticket!==epoch) return;
        if (bitmap.width!==w || bitmap.height!==h) throw Error();
        const c=el('canvas');
        c.width=w;
        c.height=Math.ceil(h/4);
        c.getContext('2d').drawImage(bitmap,0,0);
        begin(c,w,h,'PNG · snapshot');
      } catch {
        if (ticket===epoch) stop('Choose a valid PNG up to 16 MiB and 8192 × 4320.');
      } finally { bitmap?.close(); }
    };
    ui.hudStart.onclick=async()=>{
      stop('Choose the game window in the browser prompt.');
      const ticket=epoch;
      ui.hudStop.hidden=false;
      try {
        const requested=await navigator.mediaDevices.getDisplayMedia({
          video:{displaySurface:'window',frameRate:{ideal:3,max:5}},audio:false,
          monitorTypeSurfaces:'exclude',selfBrowserSurface:'exclude',surfaceSwitching:'exclude',
        });
        if (ticket!==epoch) { requested.getTracks().forEach(t=>t.stop()); return; }
        stream=requested;
        const [track]=stream.getVideoTracks();
        if (stream.getTracks().length!==1 || !track || track.getSettings().displaySurface!=='window') {
          stop('Could not confirm a single window. Screens and tabs are excluded. Try Open PNG.');
          return;
        }
        track.onended=()=>{ if (ticket===epoch) stop('Window sharing ended.'); };
        video=el('video');
        video.muted=video.playsInline=true;
        video.srcObject=stream;
        await video.play();
        if (ticket===epoch) begin(video,video.videoWidth,video.videoHeight,'Window · estimated');
      } catch {
        if (ticket===epoch) stop('Window unavailable or cancelled. Try Chrome, Open PNG or the manual guide.');
      }
    };
    ui.hud.onclick=()=>{
      ui.reader.hidden=false;
      ui.reader.scrollIntoView({block:'start'});
      if (!mode) notice('Off · Choose a source or try the built-in sample.');
      else { outline(); sample(); }
    };
    ui.hudDone.onclick=()=>{
      ui.reader.hidden=true;
      start=end=null;
      resetSample();
      frame.width=frame.width;
      ui.hud.scrollIntoView({block:'center'});
    };
    ui.hudOff.onclick=ui.hudStop.onclick=()=>stop();
    window.addEventListener?.('pagehide',()=>stop());
    return {update(s) { step=s; display(); }};
  }
  globalThis.HudReader=Object.freeze({mount,advice});
})();
