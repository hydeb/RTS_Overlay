// Point at docs/api/builds/aoe2 from CraftySalamander/rtsbuilds.
// Read only regular files and never execute a downloaded project.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Orders = require('../offline/orders.js');
const root = process.argv[2];
if (!root) throw Error('Expected a directory containing AoE2 JSON files');
const collection = [];
let count = 0, steps = 0;
for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
  if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
  const file = path.join(root,entry.name);
  assert.ok(fs.statSync(file).size <= Orders.MAX_BYTES);
  const raw = new TextDecoder('utf-8',{fatal:true}).decode(fs.readFileSync(file));
  const normalized = Orders.parse(raw);
  const source = JSON.parse(raw);
  assert.deepEqual(Orders.parse(JSON.stringify(normalized)), normalized);
  for (const key of Object.keys(source)) {
    if (key !== 'build_order') assert.deepEqual(normalized[key], source[key],key);
  }
  assert.equal(source.build_order.length, normalized.build_order.length);
  source.build_order.forEach((original,i) => {
    const result = normalized.build_order[i];
    assert.deepEqual(result.notes,original.notes);
    assert.equal(result.age,original.age);
    assert.equal(result.villager_count,original.villager_count);
    assert.equal(Orders.seconds(result.time),Orders.seconds(original.time));
    for (const [key,n] of Object.entries(original.resources)) assert.equal(result.resources[key],n);
  });
  collection.push(normalized);
  count++;
  steps += normalized.build_order.length;
}
assert.ok(count > 0);
for (let i = 0; i < collection.length; i += 50) {
  const batch = collection.slice(i,i+50);
  assert.deepEqual(Orders.parseLibrary(JSON.stringify(batch)),batch);
}
console.log({count,steps});
