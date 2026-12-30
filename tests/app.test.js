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
  contains(node) { return node === this || this.children.some(x => x.contains(node)); }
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
function open(storage = new Map(), timer = performance) {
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
    document,window:{},TextEncoder,TextDecoder,performance:timer,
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
  assert.equal(ui.library.children.length,8);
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
  assert.equal(ui.library.children.length,9);
  const reloaded = open(storage);
  reloaded.filters[2].click();
  assert.equal(reloaded.ui.library.children.length,1);
  assert.match(reloaded.ui.library.textContent,/Spears <em>plan/);
  reloaded.ui.query.value = 'nothing matches';
  reloaded.ui.query.oninput();
  assert.match(reloaded.ui.library.textContent,/No matching/);
});
test('corrupt or unavailable storage leaves starter builds and editor usable', () => {
  for (const storage of [new Map([['rts.offline.v03.library','{']]),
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
test('a malformed library survives subsequent session-only saves', () => {
  const storage = new Map([['rts.offline.v03.library','{']]);
  const {ui} = open(storage);
  ui.new.click();
  ui.body.find('button','Save build').click();
  assert.equal(storage.get('rts.offline.v03.library'),'{');
  assert.equal(ui.title.textContent,'New strategy');
  assert.match(ui.message.textContent,/session only/i);
});
test('an edit from a stale tab never overwrites a newer saved collection', () => {
  const storage = new Map();
  const tab = open(storage);
  storage.set('rts.offline.v03.library','[]');
  tab.ui.new.click();
  tab.ui.body.find('button','Save build').click();
  assert.equal(storage.get('rts.offline.v03.library'),'[]');
  assert.match(tab.ui.message.textContent,/session only/i);
});
test('manual entry comparison remains fixed as the timer advances and settings change', () => {
  const {ui} = open();
  ui.plus.click();
  ui.next.click();
  const atEntry = ui.comparison.textContent;
  assert.match(atEntry,/01:14 early/);
  ui.plus.click();
  ui.settings.click();
  ui.body.find('button','Apply').click();
  assert.equal(ui.comparison.textContent,atEntry);
});
test('library restore is validated, previewed, merged without replacement and persistent', async () => {
  const storage = new Map();
  const {ui} = open(storage);
  const restore = async rows => {
    ui.backupFile.files = [new Blob([JSON.stringify(rows)])];
    await ui.backupFile.onchange();
  };
  const g = {name:'A',build_order:[{age:1,villager_count:3,resources:{wood:3,food:0,stone:0,gold:0},notes:['One']}]};
  await restore([g,{name:'Invalid'}]);
  assert.equal(storage.size,0);
  await restore([g,{...g,name:'Scout Rush'}]);
  assert.match(ui.body.textContent,/1 matching names skipped/);
  assert.equal(storage.size,0);
  ui.body.find('button','Add to library').click();
  await restore([{...g,author:'different'},{...g,name:'B'}]);
  ui.body.find('button','Add to library').click();
  const rows = JSON.parse(storage.get('rts.offline.v03.library'));
  assert.equal(rows[0].author,'');
  assert.equal(rows.length,2);
  assert.equal(ui.backup.disabled,false);
});
test('a new starter name cannot hide or replace a saved custom build', () => {
  const key = 'rts.offline.v03.library';
  const saved = JSON.stringify([{name:'Relic Escort',build_order:[
    {age:1,villager_count:3,resources:{wood:3,food:0,stone:0,gold:0},notes:['Existing']},
  ]}]);
  const storage = new Map([[key,saved]]);
  const {ui,filters} = open(storage);
  filters[2].click();
  ui.library.children[0].firstChild.click();
  assert.equal(ui.notes.textContent,'Existing');
  assert.equal(storage.get(key),saved);
});
test('history averages manual entries only, drops retraced steps and resets on auto-step', () => {
  const storage = new Map();
  const {ui} = open(storage);
  ui.plus.click();
  ui.next.click();
  ui.next.click();
  ui.previous.click();
  ui.sequence.children.at(-1).firstChild.click();
  ui.next.click();
  assert.match(ui.comparison.textContent,/1 manual target · Average/);
  const entry = JSON.parse(storage.get('rts.offline.v03.runs'))[0];
  assert.equal(entry.samples,1);
  assert.ok(entry.meanError > 1);
  ui.reset.click();
  ui.plus.click();
  ui.next.click();
  ui.auto.checked = true;
  ui.auto.onchange();
  assert.equal(ui.comparison.textContent,'');
  ui.reset.click();
  ui.sequence.children.at(-1).firstChild.click();
  ui.next.click();
  assert.equal(ui.comparison.textContent,'');
});

function descendants(node,tag) {
  return (node.tag === tag ? [node] : []).concat(...node.children.map(n => descendants(n,tag)));
}
function setValue(node,value) { node.value = value; node.oninput(); }
function command(ui,text) { ui.body.find('button',text).click(); }

test('live starter copy and custom edit keep running time, step, split and paused state', () => {
  let now = 0;
  const storage = new Map();
  const {ui} = open(storage,{now:() => now});
  ui.play.click();
  now = 10000;
  ui.next.click();
  const split = ui.comparison.textContent;
  ui.edit.click();
  assert.match(ui.body.textContent,/Step 2 \//);
  setValue(descendants(ui.body,'textarea')[0],'Watch the woodline');
  now = 20000;
  command(ui,'Save build');
  assert.equal(ui.elapsed.textContent,'00:32');
  assert.equal(ui.play.title,'Pause timer');
  assert.match(ui.stage.textContent,/Step 2 of/);
  assert.equal(ui.comparison.textContent,split);
  assert.equal(ui.notes.textContent,'Watch the woodline');
  assert.equal(ui.title.textContent,'Scout Rush (copy)');
  now = 30000;
  ui.play.click();
  ui.edit.click();
  now = 90000;
  command(ui,'Previous');
  command(ui,'Add step');
  command(ui,'Save build');
  assert.match(ui.stage.textContent,/Step 3 of/);
  assert.equal(ui.notes.textContent,'Watch the woodline');
  assert.equal(ui.comparison.textContent,split);
  assert.equal(ui.elapsed.textContent,'00:48');
  assert.equal(ui.play.title,'Start timer');
  const saved = JSON.parse(storage.get('rts.offline.v03.library'));
  assert.equal(saved.length,1);
  assert.deepEqual(Object.keys(saved[0].build_order[2]).sort(),['age','notes','resources','time','villager_count']);
  ui.library.children[0].firstChild.click();
  assert.equal(ui.title.textContent,'Scout Rush');
  assert.equal(ui.elapsed.textContent,'00:00');
  assert.match(ui.stage.textContent,/Step 1 of/);
});

test('compact editor follows moved steps and selects next or previous on deletion', () => {
  const {ui,document} = open();
  ui.plus.click();
  ui.next.click();
  ui.next.click();
  ui.compact.click();
  const notes = ui.notes.textContent;
  ui.panelEdit.click();
  command(ui,'Move up');
  command(ui,'Save build');
  assert.match(ui.stage.textContent,/Step 2 of/);
  assert.equal(ui.notes.textContent,notes);
  ui.panelEdit.click();
  command(ui,'Remove step');
  command(ui,'Save build');
  assert.match(ui.notes.textContent,/six villagers/);
  assert.equal(ui.elapsed.textContent,'00:01');
  assert.ok(document.body.classList.contains('compact'));
  ui.sequence.children.at(-1).firstChild.click();
  ui.panelEdit.click();
  command(ui,'Remove step');
  command(ui,'Save build');
  assert.equal(ui.next.textContent,'Finish');
  assert.equal(ui.elapsed.textContent,'00:01');
});

test('edit follows auto-step while time advances, switching to manual on a conflicting schedule', () => {
  let now=0;
  const {ui} = open(new Map(),{now:()=>now});
  ui.auto.checked=true;
  ui.auto.onchange();
  ui.play.click();
  ui.edit.click();
  now=50000;
  command(ui,'Save build');
  assert.match(ui.stage.textContent,/Step 2 of/);
  assert.equal(ui.auto.checked,true);
  ui.edit.click();
  setValue(descendants(descendants(ui.body,'section')[0],'input')[0],'3:00');
  command(ui,'Save build');
  assert.equal(ui.auto.checked,false);
  assert.match(ui.stage.textContent,/Step 2 of/);
  assert.equal(ui.elapsed.textContent,'01:20');
  assert.equal(ui.play.title,'Pause timer');
});

test('invalid edits, cancel and JSON review leave the active run intact', () => {
  const {ui} = open();
  ui.plus.click(); ui.next.click();
  ui.edit.click();
  command(ui,'Edit JSON');
  const raw=descendants(ui.body,'textarea')[0], guide=JSON.parse(raw.value);
  raw.value='{';
  command(ui,'Review build');
  assert.ok(ui.error.textContent);
  ui.close.click();
  assert.match(ui.stage.textContent,/Step 2 of/);
  assert.equal(ui.elapsed.textContent,'00:01');
  ui.edit.click();
  command(ui,'Edit JSON');
  guide.build_order.unshift({...guide.build_order[0],notes:['Inserted']});
  descendants(ui.body,'textarea')[0].value=JSON.stringify(guide);
  command(ui,'Review build');
  command(ui,'Save build');
  assert.match(ui.stage.textContent,/Step 3 of/);
  assert.equal(ui.elapsed.textContent,'00:01');
  ui.new.click(); command(ui,'Save build');
  assert.match(ui.stage.textContent,/Step 1 of/);
  assert.equal(ui.elapsed.textContent,'00:00');
});

function teamField(ui,name) {
  const lookup = e => e.tag === 'label' && e.text === name ? e.children[0] :
    e.children.map(lookup).find(Boolean);
  return lookup(ui.body);
}
test('running guide survives team edits, manual pin, briefing and a change of allies', () => {
  const storage = new Map([['rts.offline.v1.team','untouched']]);
  let now = 0;
  const {ui} = open(storage,{now:() => now});
  ui.next.click();
  ui.play.click();
  ui.panelTeam.click();
  teamField(ui,'Rally time (mm:ss)').value = '00:05';
  teamField(ui,'Rally point').value = 'West';
  const controller = teamField(ui,'Player 2 type');
  controller.value = 'AI';
  controller.onchange();
  teamField(ui,'Player 2 AI request').value = '73';
  teamField(ui,'Enemy target').value = '6';
  ui.body.find('button','Save plan').click();
  assert.equal(ui.rallyClock.textContent,'Rally in 00:05');
  assert.equal(storage.get('rts.offline.v1.team'),'untouched');
  ui.panelCommands.click();
  ui.body.find('button','Team · 66 Target player 6').click();
  ui.body.find('button','Pin').click();
  now = 3000;
  ui.play.click();
  assert.match(ui.pinText.textContent,/66/);
  assert.equal(ui.elapsed.textContent,'00:04');
  assert.equal(ui.rallyClock.textContent,'Rally in 00:01');
  ui.plus.click();
  assert.equal(ui.rallyClock.textContent,'Rally now');
  ui.plus.click();
  assert.equal(ui.rallyClock.textContent,'Rally +00:01');
  ui.rallyRow.click();
  assert.match(ui.body.textContent,/Copy the team call/);
  ui.body.find('button','Edit plan').click();
  teamField(ui,'Player 2 slot').value = '6';
  ui.body.find('button','Save plan').click();
  assert.match(ui.error.textContent,/enemy/);
  assert.match(ui.pinText.textContent,/66/);
  teamField(ui,'Enemy target').value = '0';
  ui.body.find('button','Save plan').click();
  assert.equal(ui.pinRow.hidden,true);
  assert.equal(ui.elapsed.textContent,'00:06');
  assert.match(ui.stage.textContent,/Step 2/);
  assert.equal(open(storage).ui.rallyText.textContent,'West');
});
test('review is explicit, stale reads cannot replace another draft and invalid UTF-8 fails closed', async () => {
  const storage = new Map();
  const {ui} = open(storage);
  ui.team.click();
  teamField(ui,'Rally point').value = 'Hill';
  ui.body.find('button','Save plan').click();
  const key = 'rts.offline.v03.team';
  const saved = storage.get(key);
  const other = JSON.stringify({...JSON.parse(saved),rally:'River'});
  ui.team.click();
  const file = teamField(ui,'Import team JSON (16 KiB)');
  function upload(arrayBuffer) {
    file.files = [{size:other.length,arrayBuffer}];
    return file.onchange();
  }
  let resolve;
  const pending = upload(() => new Promise(r => { resolve = r; }));
  await upload(async () => new TextEncoder().encode(other));
  resolve(new TextEncoder().encode(saved));
  await pending;
  assert.match(ui.body.textContent,/River/);
  assert.equal(storage.get(key),saved);
  ui.body.find('button','Cancel import').click();
  assert.doesNotMatch(ui.body.textContent,/River/);
  await upload(async () => Uint8Array.of(255));
  assert.ok(ui.error.textContent);
  assert.equal(storage.get(key),saved);
  const late = upload(() => new Promise(r => { resolve = r; }));
  ui.close.click();
  ui.team.click();
  resolve(new TextEncoder().encode(other));
  await late;
  assert.doesNotMatch(ui.body.textContent,/River/);
  assert.equal(teamField(ui,'Rally point').value,'Hill');
  assert.equal(storage.get(key),saved);
});
