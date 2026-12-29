const test = require('node:test');
const assert = require('node:assert/strict');
globalThis.Orders = require('../offline/orders.js');
require('../offline/guides.js');
require('../offline/team.js');
const {parse,commands,find,search,calls,MAX_BYTES} = Coordination;

function example() {
  return {format:'rts-team/1',time:'18:30',rally:'Hill',target:6,fallback:'Home',notes:'Hold <b>here</b>',
    slots:[
      {number:7,controller:'Human',role:'Flank',civilization:'Britons',alias:'Blue',assignment:'Archers',command:0},
      {number:3,controller:'AI',role:'Pocket',civilization:'Franks',alias:'',assignment:'Screen',command:73},
    ]};
}
test('catalog searches by number, group, text, flare and player while hiding allies', () => {
  assert.equal(commands.length,31);
  assert.equal(new Set(commands.map(c => c.code)).size,commands.length);
  assert.deepEqual(search(null,'All','3').map(c => c.code),[3]);
  assert.equal(search(null,'Army','CaVaLrY')[0].code,73);
  assert.equal(search(null,'Defense','flare')[0].code,50);
  assert.equal(search(null,'Attack','48').length,0);
  for (let i=1;i<=8;i++) {
    assert.equal(find(60+i).target,i);
    const hit = search(example(),'All','P'+i);
    if ([3,7].includes(i)) {
      assert.equal(hit.length,0);
      assert.equal(find(60+i,example()),undefined);
    } else assert.equal(hit[0].code,60+i);
  }
});
test('a shared team plan preserves lobby numbers and suggests manual AI requests', () => {
  const p = parse(JSON.stringify(example()));
  assert.deepEqual(p,example());
  assert.match(TeamPlan.suggest(p.slots)[0],/Player 3 \(Franks\)/);
  assert.deepEqual(calls(p),[{who:'P3',code:73},{who:'Team',code:66}]);
  p.slots[1].controller = 'Human';
  p.slots[1].command = 0;
  assert.deepEqual(calls(p),[]);
  assert.deepEqual(calls(null),[]);
});
test('reject ambiguous or unsafe interchange before storing a plan', () => {
  const raw = JSON.stringify(example());
  for (const bad of ['[]','null','{','[',raw+' '.repeat(MAX_BYTES),'"'+'界'.repeat(6000)+'"',
    '{"constructor":0}',raw.replace('{','{"t\\u0069me":"1:20",'),'['.repeat(9)+']'.repeat(9)]) {
    assert.throws(() => parse(bad));
  }
  for (const change of [{format:2},{target:7},{target:'4'},{target:9},{time:'1:60'},{time:'2:1'},
    {time:12},{rally:'x\ny'},{notes:'\u202e'},{notes:'\ud800'},{notes:'A'.repeat(2049)},
    {slots:[]},{slots:[null,null]},{settings:{}}]) {
    assert.throws(() => parse(JSON.stringify({...example(),...change})));
  }
  for (const change of [{number:7},{number:9},{number:1.2},{controller:'Bot'},{role:'Scout'},
    {controller:'Human'},{command:68},{command:'73'},{command:900},{civilization:' '},
    {alias:'A'.repeat(33)},{assignment:'A'.repeat(121)},{link:'path'}]) {
    const p = example();
    Object.assign(p.slots[1],change);
    assert.throws(() => parse(JSON.stringify(p)));
  }
});
