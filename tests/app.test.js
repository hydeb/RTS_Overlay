// Exercise the same classic scripts with small DOM/storage doubles.
// This tests state transitions without purporting to test a browser engine.
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const read = name => fs.readFileSync(__dirname + '/../offline/' + name, 'utf8');

class Element {
  constructor(tag, id) {
    this.tag = tag;
    this.id = id;
    this.children = [];
    this.value = '';
    this.text = '';
    this.dataset = {};
    this.attributes = {};
    this.style = {setProperty() {}};
    const classes = new Set();
    this.classList = {
      add: x => classes.add(x), remove: x => classes.delete(x),
      toggle: (x,on) => on ? classes.add(x) : classes.delete(x),
      contains: x => classes.has(x),
    };
  }
  set textContent(v) { this.text = String(v); this.children = []; }
  get textContent() { return this.text + this.children.map(x => x.textContent).join(''); }
  get firstChild() { return this.children[0]; }
  setAttribute(k,v) { this.attributes[k] = String(v); }
  append(...items) { items.forEach(x => { x.parentNode = this; this.children.push(x); }); }
  prepend(x) { this.children.unshift(x); }
  replaceChildren(...items) { this.textContent = ''; this.append(...items); }
  click() { if (!this.disabled) return this.onclick?.(); }
  showModal() { this.open = true; }
  close() { this.open = false; }
  scrollIntoView() {}
  find(tag, text) {
    if (this.tag === tag && this.textContent === text) return this;
    for (const x of this.children) {
      const match = x.find(tag,text);
      if (match) return match;
    }
  }
}
function open(storage = new Map()) {
  const html = read('index.html');
  const ids = Object.fromEntries([...html.matchAll(/<(\w+)[^>]+?id="([^"]+)"/g)]
    .map(([,tag,id]) => [id,new Element(tag,id)]));
  new Element('label').append(ids.auto);
  const filters = ['all','stars','mine'].map(filter => {
    const b = new Element('button');
    b.dataset.filter = filter;
    return b;
  });
  const document = {
    body:new Element('body'), addEventListener() {},
    querySelectorAll:q => ({'[id]':Object.values(ids),'[data-filter]':filters,'[data-icon]':[]})[q],
    createElement:tag => new Element(tag),
    createElementNS:(_,tag) => new Element(tag),
  };
  const context = vm.createContext({
    document,window:{},TextEncoder,TextDecoder,performance,
    localStorage:{ getItem:k => storage.get(k) ?? null, setItem:(k,v) => storage.set(k,v) },
    clearInterval() {}, setInterval() {}, confirm:() => true,
  });
  for (const [,path] of html.matchAll(/<script defer src="([^"]+)"/g))
    vm.runInContext(read(path),context,{filename:path});
  async function drop(file) {
    document.ondrop({preventDefault(){},dataTransfer:{files:[file]}});
    await new Promise(setImmediate);
  }
  return {ui:ids,filters,drop,document};
}
test('initial guide, movement, completion, profile history, compact and reset', async () => {
  const {ui,document} = open();
  assert.equal(ui.title.textContent,'Scout Rush');
  assert.equal(ui.library.children.length,6);
  ui.next.click();
  assert.match(ui.stage.textContent,/Step 2 of/);
  ui.previous.click();
  ui.plus.click();
  assert.equal(ui.elapsed.textContent,'00:01');
  await ui.overlay.click();
  assert.ok(document.body.classList.contains('compact'));
  ui.restore.click();
  assert.ok(!document.body.classList.contains('compact'));
  ui.sequence.children.at(-1).firstChild.click();
  ui.next.click();
  assert.equal(ui.stage.textContent,'Practice complete');
  ui.history.click();
  assert.match(ui.body.textContent,/Scout Rush/);
  ui.reset.click();
  assert.equal(ui.elapsed.textContent,'00:00');
});
test('guard before read, invalid UTF-8 and malformed JSON leave active guide unchanged',async () => {
  const {ui,drop} = open();
  let reads = 0;
  await drop({size:262145,arrayBuffer:() => reads++});
  assert.equal(reads,0);
  assert.match(ui.message.textContent,/256 KiB/);
  for (const bytes of [Uint8Array.of(255),Buffer.from('{')]) {
    await drop({size:1,arrayBuffer:() => bytes});
    assert.equal(ui.title.textContent,'Scout Rush');
    assert.ok(ui.message.textContent);
  }
});
test('import, inert markup, duplicate handling, search and saved library reload',async () => {
  const storage = new Map();
  const {ui,drop} = open(storage);
  const file = new Blob([JSON.stringify({name:'Spears <em>plan</em>',build_order:[
    {age:1,villager_count:3,resources:{wood:3,food:0,stone:0,gold:0},notes:['<em>Keep</em> @town_center/LoomDE.webp@ @other/House_aoe2DE.webp@ @resource/MaleVillDE.webp@']},
  ]})]);
  await drop(file);
  assert.equal(ui.notes.textContent,'<em>Keep</em> [Loom] [House] [Villager]');
  assert.equal(ui.auto.disabled,true);
  await drop(file);
  assert.equal(ui.dialog.open,true);
  assert.equal(ui.library.children.length,7);
  const reloaded = open(storage);
  reloaded.filters[2].click();
  assert.equal(reloaded.ui.library.children.length,1);
  assert.match(reloaded.ui.library.textContent,/Spears <em>plan/);
  reloaded.ui.query.value = 'nothing matches';
  reloaded.ui.query.oninput();
  assert.match(reloaded.ui.library.textContent,/No matching/);
});
test('corrupt or unavailable storage leaves starter builds and editor usable', () => {
  for (const storage of [new Map([['rts.offline.v1.library','{']]),
    {get(){throw Error();},set(){throw Error();}}]) {
    const {ui} = open(storage);
    assert.match(ui.message.textContent,/could not be loaded/);
    ui.new.click();
    ui.body.find('button','Add step').click();
    ui.body.find('button','Save build').click();
    assert.equal(ui.title.textContent,'New strategy');
    assert.equal(ui.sequence.children.length,2);
    ui.settings.click();
    ui.body.find('button','Apply').click();
    assert.equal(ui.dialog.open,false);
  }
});
