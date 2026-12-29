'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const Orders = require('../offline/orders.js');

const step = (villager_count = 3, age = 1, notes = ['Build houses']) => ({
  age, villager_count, resources: { wood: 0, food: 3, gold: 0, stone: 0 }, notes,
});
const guide = (steps = [step()]) => ({
  name: 'Build order name', civilization: 'Generic', author: 'Author', source: 'Source',
  build_order: steps,
});
const parse = obj => Orders.parse(JSON.stringify(obj));

test('upstream template, defaults, BOM and canonical round trip', () => {
  const input = guide();
  delete input.civilization;
  const output = Orders.parse('\uFEFF' + JSON.stringify(input));
  assert.equal(output.civilization, 'Generic');
  assert.equal(output.build_order[0].resources.builder, 0);
  assert.equal(output.build_order[0].time, '');
  assert.equal(output.author, 'Author');
  assert.equal(output.source, 'Source');
  assert.deepEqual(parse(output), output);
});

test('civilization lists, metadata, legacy blanks and icon tokens survive', () => {
  const input = guide([step(-1, -1, ['@town_center/LoomDE.webp@', '🌾'])]);
  input.civilization = ['Franks', 'Britons'];
  input.build_order[0].resources.builder = -1;
  input.build_order[0].resources.stone = -1;
  input.map = 'Arabia';
  input.version = 2;
  const output = parse(input);
  assert.deepEqual(output.civilization, input.civilization);
  assert.deepEqual(output.build_order[0], { ...input.build_order[0], time: '' });
  assert.equal(output.map, 'Arabia');
  assert.equal(output.version, '2');
});

test('only known keys are copied, strings remain literal data', () => {
  const note = '<b>Text</b> @../symbol@';
  const input = guide([step(4, 1, [note])]);
  input.unsupported = { ignored: true };
  input.build_order[0].resources.unknown = 10;
  input.build_order[0].extra = 'extra';
  const output = parse(input);
  assert.equal(output.build_order[0].notes[0], note);
  assert.equal(output.unsupported, undefined);
  assert.equal(output.build_order[0].extra, undefined);
  assert.equal(output.build_order[0].resources.unknown, undefined);
});

test('reject malformed JSON, excessive depth, reserved keys and ambiguous duplicate keys', () => {
  const raw = JSON.stringify(guide());
  for (const key of ['__proto__', 'constructor', 'prototype', 'toString', 'toJSON']) {
    assert.throws(() => Orders.parse('{"x":{"' + key + '":1},' + raw.slice(1)), /Reserved/);
  }
  assert.throws(() => Orders.parse('{"na\\u006de":"other",' + raw.slice(1)), /Duplicate/);
  assert.throws(() => Orders.parse('{"x":' + '['.repeat(50000)), /nesting/);
  assert.throws(() => parse({ ...guide(), other: Array(50).fill(1).reduce((o, _, i) =>
    ({ ...o, ['k' + i]: 1 }), {}) }), /fields/);
  for (const bad of [null, 1, '{', '{"name": "incomplete', '[}', '', 'undefined']) {
    assert.throws(() => Orders.parse(bad));
  }
  const escaped = 'a "quoted" [name] { } \\ " :';
  assert.equal(parse({ ...guide(), name: escaped }).name, escaped);
});

test('invalid records, omitted fields, malformed metadata and out-of-range steps fail closed', () => {
  for (const bad of [null, [], {}, 1, false, 'text']) {
    assert.throws(() => parse(bad));
    assert.throws(() => parse(guide([bad])));
    assert.throws(() => parse(guide([{ ...step(), resources: bad }])));
  }
  for (const patch of [
    { name: ' ' }, { name: 'abc\u202e' }, { name: '\ud800' }, { name: 'x'.repeat(161) },
    { source: {} }, { author: false }, { civilization: [] }, { civilization: [1] },
    { build_order: [] }, { build_order: new Array(513).fill(step()) },
  ]) assert.throws(() => parse({ ...guide(), ...patch }));
  for (const patch of [
    { age: 5 }, { age: -2 }, { villager_count: '3' }, { villager_count: 1001 },
    { notes: [null] }, { notes: 'string' }, { notes: ['a'.repeat(1025)] },
    { notes: Array(33).fill('') }, { time: '1:60' }, { time: null }, { time: 'now' },
  ]) assert.throws(() => parse(guide([{ ...step(), ...patch }])));
  for (const bad of [null, true, undefined, 2.5, -2, 1001]) {
    const input = step();
    input.resources.wood = bad;
    assert.throws(() => parse(guide([input])));
  }
});

test('limits apply to raw UTF-8 bytes and normalized exports, including multibyte text', () => {
  assert.equal(Orders.MAX_BYTES, 262144);
  const raw = JSON.stringify(guide());
  assert.equal(Orders.parse(raw.padEnd(Orders.MAX_BYTES)).name, guide().name);
  assert.throws(() => Orders.parse(raw.padEnd(Orders.MAX_BYTES + 1)), /256/);
  assert.throws(() => Orders.parse('é'.repeat(140000)), /256/);
  const almostFull = guide(Array(250).fill(step(3, 1, ['x'.repeat(950)])));
  assert.ok(JSON.stringify(almostFull).length < Orders.MAX_BYTES);
  assert.throws(() => parse(almostFull), /256/);
});

test('minutes and seconds normalize, including zero and single-digit seconds', () => {
  assert.equal(Orders.seconds('0:00'), 0);
  assert.equal(Orders.seconds('100:59'), 6059);
  for (const bad of [null, '', 0, [], '0:60', '0:-1', '1:00x', '1.5:00', '10000:00']) {
    assert.equal(Orders.seconds(bad), null);
  }
  assert.equal(parse(guide([{ ...step(), time: '03:9' }])).build_order[0].time, '3:09');
});

test('estimating does not mutate source, counts technology once and disambiguates final step', () => {
  const notes = ['@town_center/LoomDE.webp@'];
  const input = guide([step(), step(4, 1, notes), step(4, 2, notes), step(4, 2)]);
  const output = Orders.estimate(input);
  assert.equal(input.build_order[0].time, undefined);
  assert.deepEqual(output.build_order.map(s => s.time), ['0:00', '0:50', '3:00', '3:01']);
  assert.deepEqual(parse(output), output);
});

test('estimates use only explicit civilization bonuses and fall back to resource totals', () => {
  const time = (civilization, item) => Orders.estimate({
    ...guide([item]), civilization,
  }).build_order[0].time;
  assert.equal(time('Chinese', step(6)), '0:00');
  assert.equal(time(['Mayans'], step(5)), '0:25');
  assert.equal(time(['Mayans', 'Chinese'], step(5)), '0:50');
  assert.equal(time('Malay', step(3, 2)), '1:18');
  assert.equal(time('Vikings', step(3, 1, ['@town_center/WheelbarrowDE.webp@'])), '0:00');
  const blank = step(-1);
  blank.resources.builder = 2;
  blank.resources.stone = -1;
  assert.equal(time('Generic', blank), '0:50');
  const sparse = guide([step(3, 2), step(3, 2), step(6, 2)]);
  const result = Orders.estimate({ ...sparse, civilization: 'Bengalis' });
  assert.deepEqual(result.build_order.map(s => s.time), ['2:10', '2:10', '2:35']);
});

test('library backups use the single-guide schema, preserve order and normalize names', () => {
  const first = { ...guide(), name: '  Scout  ', unknown: 'omitted' };
  const second = { ...guide([step(3, 1, ['}",{', '[\\"]', '🌾'])]), name: 'scout' };
  const raw = '\uFEFF' + JSON.stringify([first, second], null, 2);
  const output = Orders.parseLibrary(raw);
  assert.deepEqual(output, [parse(first), parse(second)]);
  assert.deepEqual(Orders.parseLibrary(JSON.stringify(output)), output);
  assert.throws(() => Orders.parseLibrary(JSON.stringify([first, { ...second, name: 'Scout' }])),
    /Duplicate guide name/);
  assert.throws(() => Orders.parse(raw));
});

test('invalid members, duplicate fields and reserved fields reject the entire backup', () => {
  const valid = JSON.stringify(guide());
  for (const raw of [undefined, null, 1, [], '', '{}', '[]', valid, '[' + valid + ',]',
    '[' + valid + ',null]', '[' + valid + ',[]]', '[' + valid, '[' + valid + ']x']) {
    assert.throws(() => Orders.parseLibrary(raw));
  }
  const later = JSON.stringify({ ...guide(), name: 'Other' });
  const backup = suffix => '[' + valid + ',' + suffix + ']';
  assert.throws(() => Orders.parseLibrary(backup(later.replace('"age":1', '"age":5'))), /age/);
  assert.throws(() => Orders.parseLibrary(backup(later.replace('"age":1', '"age":1,"ag\\u0065":1'))),
    /Duplicate JSON field/);
  assert.throws(() => Orders.parseLibrary(backup('{"ignored":{"__proto__":1},' + later.slice(1))),
    /Reserved/);
  const nested = n => '{"ignored":' + '['.repeat(n) + ']'.repeat(n) + ',' + later.slice(1);
  assert.equal(Orders.parseLibrary(backup(nested(7))).length, 2);
  assert.throws(() => Orders.parseLibrary(backup(nested(8))), /nesting/);
});

test('library count, total byte budget and per-guide input and output sizes are independent', () => {
  const many = Array.from({ length: 50 }, (_, i) => ({ ...guide(), name: String(i) }));
  assert.equal(Orders.parseLibrary(JSON.stringify(many)).length, 50);
  assert.throws(() => Orders.parseLibrary(JSON.stringify([...many, guide()])), /50/);
  assert.equal(Orders.MAX_LIBRARY_BYTES, 6000000);
  const full = JSON.stringify([guide()]).padEnd(Orders.MAX_LIBRARY_BYTES);
  assert.equal(Orders.parseLibrary(full).length, 1);
  assert.throws(() => Orders.parseLibrary(full + ' '), /6,000,000/);
  assert.throws(() => Orders.parseLibrary('界'.repeat(2000001)), /6,000,000/);
  const oversized = { ...guide(), ignored: '界'.repeat(90000) };
  assert.throws(() => Orders.parseLibrary(JSON.stringify([oversized])), /256/);
  const almostFull = guide(Array(250).fill(step(3, 1, ['x'.repeat(950)])));
  assert.throws(() => Orders.parseLibrary(JSON.stringify([almostFull])), /256/);
});

test('normalized library budget counts compact UTF-16 units, including brackets and separators', () => {
  const items = Array.from({ length: 10 }, (_, i) => ({
    ...guide(Array.from({ length: 200 }, () => step(3, 1, ['']))), name: String(i),
  }));
  const remaining = 2000000 - JSON.stringify(items.map(parse)).length;
  const note = 'é' + 'x'.repeat(Math.floor(remaining / 2000) - 1);
  for (const item of items) {
    for (const row of item.build_order) row.notes[0] = note;
  }
  items[0].description = 'é'.repeat(remaining % 2000);
  const result = Orders.parseLibrary(JSON.stringify(items));
  assert.equal(JSON.stringify(result).length, 2000000);
  items[0].description += 'x';
  assert.throws(() => Orders.parseLibrary(JSON.stringify(items)), /2,000,000/);
});
