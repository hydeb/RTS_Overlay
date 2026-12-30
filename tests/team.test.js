const { test } = require('node:test');
const assert = require('node:assert/strict');
const Orders = require('../offline/orders.js');
require('../offline/guides.js');
const { civilizations, suggest } = globalThis.TeamPlan;
const flank = civilization => Object.freeze({ civilization, role: 'Flank' });
const pocket = civilization => Object.freeze({ civilization, role: 'Pocket' });

test('practice choices are sorted, unique and cover each named starter civilization', () => {
  assert.deepEqual(civilizations, [...new Set(civilizations)].sort());
  for (const guide of Guides) {
    if (guide.civilization !== 'Generic') assert.ok(civilizations.includes(guide.civilization));
  }
});

test('a flank and pocket coordinate counters, without changing the roster', () => {
  const roster = Object.freeze([flank(' britons '), pocket('FRANKS')]);
  const advice = suggest(roster);
  assert.deepEqual(suggest(roster), advice);
  assert.equal(advice.length, 2);
  assert.match(advice[0], /^Flank .*Player 2 \(Franks\).*spearmen.*scouts/);
  assert.match(advice[1], /^Pocket .*Player 1 \(Britons\).*skirmishers.*archers/);
  assert.match(suggest([roster[0], pocket('Mayans')])[0], /add spearmen against cavalry/);
  assert.match(suggest([roster[0], pocket('Teutons')])[1], /spearmen beside allied archers/);
});

test('a shared pocket covers two flanks and duplicate picks stay distinguishable', () => {
  const advice = suggest([flank('Ethiopians'), pocket('Magyars'), flank('Ethiopians')]);
  assert.equal(advice.length, 3);
  assert.match(advice[0], /Player 2/);
  assert.match(advice[1], /Player 1 .* and Player 3 .*archers/);
  assert.match(advice[2], /Player 2/);
});

test('four players get reciprocal pairs in roster order', () => {
  const advice = suggest([flank('Britons'), flank('Mayans'), pocket('Franks'), pocket('Vikings')]);
  assert.deepEqual(advice.map(line => line.match(/Player \d/g)),
    [['Player 3'], ['Player 4'], ['Player 1'], ['Player 2']]);
  assert.match(advice[0], /allied scouts/);
  assert.match(advice[1], /allied spearmen/);
});

test('same-role teams and custom names get actionable advice without reflecting arbitrary text', () => {
  for (const name of ['Custom', '', 'constructor', '<b>Forged</b>']) {
    const advice = suggest([flank(name), flank('Franks')]);
    assert.match(advice[0], /counter to spearmen/);
    assert.match(advice[1], /Player 1\. Probe/);
    if (name) assert.ok(!advice.join(' ').includes(name));
  }
  for (const invalid of [null, [], [flank('Britons')], Array(5).fill(pocket('Franks')),
    Array(2), [flank(null), pocket('Franks')], [flank('Britons'), { role:'Unknown', civilization:'' }]]) {
    assert.throws(() => suggest(invalid), /Choose/);
  }
});

test('map drills round-trip with increasing targets and balanced allocations', () => {
  for (const [map, team, role] of [['Black Forest','3v3','Flank'], ['Arena','4v4','Pocket']]) {
    const guide = Guides.find(g => g.map === map && g.team === team && g.role === role);
    assert.ok(guide);
    const order = Orders.parse(JSON.stringify(guide));
    assert.deepEqual(Orders.parse(JSON.stringify(order)), order);
    let previous = -1;
    for (const step of order.build_order) {
      const target = Orders.seconds(step.time);
      assert.ok(Number.isInteger(target) && target > previous);
      previous = target;
      const counts = Object.values(step.resources);
      assert.ok(counts.every(n => n >= 0));
      assert.equal(counts.reduce((sum, n) => sum + n, 0), step.villager_count);
    }
  }
});
