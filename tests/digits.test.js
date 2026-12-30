const test = require('node:test');
const assert = require('node:assert/strict');
const {learn,read,sample,bounds} = require('../offline/digits.js');
require('../offline/reader.js');

function image(text,scale=2,brightness=225) {
  const rows={
    0:['111','101','101','101','111'],
    1:['010','110','010','010','111'],
    2:['111','001','111','100','111'],
    3:['111','001','111','001','111'],
    8:['111','101','111','101','111'],
  };
  const width=4*scale*text.length,height=scale*5;
  const data=new Uint8ClampedArray(width*height*4);
  for (let y=0;y<height;y++) for (let x=0;x<width;x++) {
    const pos=Math.floor(x/scale);
    if (rows[text[Math.floor(pos/4)]][Math.floor(y/scale)][pos%4]==='1') {
      const i=(y*width+x)*4;
      data.fill(brightness,i,i+3);
      data[i+3]=255;
    }
  }
  return {width,height,data};
}
const templates=learn(image('10823'),160,'10823');
test('learns individual glyphs and recognizes new values and scaled text',()=>{
  assert.equal(read(image('283',4),templates,160,500),283);
  assert.equal(read(image('0'),templates,160,500),0);
  assert.equal(read(image('10000'),templates,160,99999),10000);
});
test('invalid bounds, faint, oversized, ambiguous and merged samples fail closed',()=>{
  assert.deepEqual(bounds({x:60,y:25},{x:10,y:3}),{x:10,y:3,width:50,height:22});
  assert.equal(bounds({x:0,y:0},{x:513,y:80}),null);
  assert.equal(read(image('88',2,102),templates,160,100),null);
  assert.equal(read(image('880'),templates,160,500),null);
  assert.equal(read(image('028'),templates,160,500),null);
  assert.equal(read(image('111111'),templates,160,99999),null);
  assert.equal(read(image('2'),[...templates,...learn(image('2'),160,'3')],160,500),null);
  assert.deepEqual(learn(image('8'),160,'88'),[]);
});
test('live readings need two matches and clear on uncertainty',()=>{
  const b={limit:500,threshold:160};
  for (const [text,expected] of [['12',null],['12',12],['13',null],['13',13],['800',null],['13',null]]) {
    sample(b,image(text),templates,true);
    assert.equal(b.value,expected);
  }
});
test('worker comparisons never use stockpiles',()=>{
  const boxes=new Map([['food',{value:425}],['villagers',{value:18}]]);
  const step={villager_count:18,resources:{food:10}};
  assert.equal(HudReader.advice(boxes,step),'');
  boxes.set('foodWorkers',{value:6});
  boxes.set('idle',{value:1});
  assert.match(HudReader.advice(boxes,step),/idle villagers.*On food · 6 of 10/);
});

function harness(choose) {
  const previous = globalThis.navigator;
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{mediaDevices:{getDisplayMedia:choose}}});
  globalThis.window={};
  const element=()=>({append(){},replaceChildren(){},classList:{remove(){}},value:''});
  const ui=new Proxy({},{get:(target,k)=>target[k]??=element()});
  HudReader.mount(ui,element);
  return {ui, close() {
    delete globalThis.window;
    Object.defineProperty(globalThis,'navigator',{configurable:true,value:previous});
  }};
}
test('rejects unknown, tab, screen and audio sources, handles chooser denial',async t=>{
  let permission,stops=0;
  const {ui,close}=harness(async options=>{
    assert.equal(options.audio,false);
    if (permission==='deny') throw Error();
    const track={getSettings:()=>({displaySurface:permission}),stop:()=>stops++};
    return {getTracks:()=>permission==='audio'?[track,track]:[track],getVideoTracks:()=>[track]};
  });
  t.after(close);
  for (permission of [undefined,'browser','monitor','audio']) {
    await ui.hudStart.onclick();
    assert.match(ui.hudNotice.textContent,/Could not confirm/);
  }
  assert.equal(stops,5);
  permission='deny';
  await ui.hudStart.onclick();
  assert.match(ui.hudNotice.textContent,/cancelled/);
  assert.equal(ui.hudBar.hidden,true);
});
test('Stop invalidates a pending request and releases its late stream',async t=>{
  let resolve,stopped=false;
  const {ui,close}=harness(()=>new Promise(r=>resolve=r));
  t.after(close);
  const pending=ui.hudStart.onclick();
  ui.hudStop.onclick();
  resolve({getTracks:()=>[{stop(){stopped=true;}}]});
  await pending;
  assert.equal(stopped,true);
  assert.equal(ui.hudSetup.hidden,true);
  assert.equal(ui.hudFrame.width,0);
});
