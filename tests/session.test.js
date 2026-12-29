const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Clock, settings, stamp, timed, stepAt } = require('../offline/session.js');
const Orders = require('../offline/orders.js');
require('../offline/guides.js');

test('pause, resume, rate changes and correction retain fractional seconds', () => {
  let now = 0;
  const c = new Clock(1.5, () => now);
  c.resume();
  now = 1000;
  c.rate(2);
  now = 2000;
  c.pause();
  now = 6000;
  assert.equal(c.read(),3.5);
  c.resume();
  now += 30000;
  assert.equal(stamp(c.read()),'01:03');
  c.set(-1);
  assert.equal(c.read(),0);
  c.reset();
  assert.equal(c.running,false);
});
test('timed mode handles ties, delayed updates, missing and reversed targets', () => {
  assert.equal(timed([0,null]),false);
  assert.equal(timed([0,10,9]),false);
  assert.equal(timed([0,10,10]),true);
  assert.equal(stepAt([0,10,10,250],10),2);
  assert.equal(stepAt([5,10],0),0);
  assert.equal(stepAt([5,10],300),1);
});
test('preferences allow only known values', () => {
  for (const x of [{theme:'other'}, {width:0}, {dense:'yes'}, {speed:100}, {font:Infinity}, {profile:' '}])
    assert.throws(() => settings(x));
  assert.equal(settings({extra:'unused'}).extra,undefined);
  assert.equal(settings({profile:'Player 2'}).profile,'Player 2');
});
test('starter guides have unique names and balanced allocations and round-trip', () => {
  assert.equal(new Set(Guides.map(g => g.name)).size,8);
  for (const g of Guides) {
    const a = Orders.parse(JSON.stringify(g));
    assert.deepEqual(Orders.parse(JSON.stringify(a)),a);
    assert.ok(timed(a.build_order.map(s => Orders.seconds(s.time))));
    for (const s of a.build_order)
      assert.equal(Object.values(s.resources).reduce((v,n) => v+n,0),s.villager_count);
  }
});
