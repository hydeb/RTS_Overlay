// SPDX-License-Identifier: GPL-3.0-only
// AoE2 format and timing adapted from CraftySalamander/RTS_Overlay,
// docs/aoe2_overlay.js at 65daf98060bfbef0fdffb28868c7e425e2ed4888.
(function () {
  'use strict';

  const MAX_BYTES = 256 * 1024;
  const MAX_LIBRARY_BYTES = 6000000;
  const encoder = new TextEncoder();
  const metadata = {
    author: 160, source: 2048, video: 2048, description: 2048, map: 80,
    difficulty: 80, team: 80, role: 80, version: 80,
  };

  function requireValid(ok, message) {
    if (!ok) throw new Error(message);
  }

  function checkSize(raw) {
    requireValid(typeof raw === 'string' && raw.length <= MAX_BYTES &&
      encoder.encode(raw).length <= MAX_BYTES, 'A guide must fit in 256 KiB of UTF-8 JSON.');
  }

  function endQuote(raw, i) {
    while (++i < raw.length && raw[i] !== '"') {
      if (raw[i] === '\\') i++;
    }
    return i;
  }

  // Bound nesting before decoding. JSON.parse handles grammar, escapes and
  // numbers. Avoid recursive revivers and ambiguous, duplicate property names.
  function preflight(raw) {
    const stack = [];
    for (let i = 0; i < raw.length; i++) {
      const c = raw[i];
      if (c === '{' || c === '[') {
        requireValid(stack.length < 8, 'JSON nesting exceeds 8 levels.');
        stack.push(c === '{' ? new Set() : null);
      } else if (c === '}' || c === ']') {
        stack.pop();
      } else if (c === '"') {
        const start = i;
        i = endQuote(raw, i);
        const keys = stack[stack.length - 1];
        if (!keys) continue;
        let next = i + 1;
        while (next < raw.length && /\s/.test(raw[next])) next++;
        if (raw[next] !== ':') continue;
        const key = JSON.parse(raw.slice(start, i + 1));
        requireValid(!keys.has(key), 'Duplicate JSON field.');
        requireValid(keys.size < 48, 'Too many fields in one object.');
        requireValid(key !== 'prototype' && key !== 'toJSON' &&
          !Object.hasOwn(Object.prototype, key), 'Reserved JSON field.');
        keys.add(key);
      }
    }
  }

  function record(value, label) {
    requireValid(value !== null && typeof value === 'object' && !Array.isArray(value),
      label + ' must be an object.');
  }

  function string(value, max, label) {
    requireValid(typeof value === 'string' && value.length <= max &&
      !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u.test(value),
      label + ' must be text up to ' + max + ' characters without unsafe controls.');
    return value;
  }

  function title(value, max, label) {
    const text = string(value, max, label).trim();
    requireValid(text.length > 0, label + ' cannot be blank.');
    return text;
  }

  function count(value, label, max = 1000) {
    requireValid(Number.isSafeInteger(value) && value >= -1 && value <= max,
      label + ' must be an integer from -1 to ' + max + '.');
    return value;
  }

  function seconds(time) {
    if (typeof time !== 'string' || !/^\d{1,4}:[0-5]?\d$/.test(time)) return null;
    const [m, s] = time.split(':');
    return 60 * Number(m) + Number(s);
  }

  function stamp(value) {
    return Math.floor(value / 60) + ':' + String(value % 60).padStart(2, '0');
  }

  function step(input, index) {
    const label = 'Step ' + (index + 1) + ' ';
    record(input, label.trim());
    record(input.resources, label + 'resources');
    const resources = {};
    for (const key of ['wood', 'food', 'gold', 'stone', 'builder']) {
      let value = input.resources[key];
      if (key === 'builder' && value === undefined) value = 0;
      resources[key] = count(value, label + key);
    }
    requireValid(Array.isArray(input.notes) && input.notes.length <= 32,
      label + 'needs an array of up to 32 note lines.');
    const notes = input.notes.map(note => string(note, 1024, label + 'note'));
    const time = input.time === undefined ? '' : string(input.time, 7, label + 'time').trim();
    requireValid(!time || seconds(time) !== null, label + 'time must use minutes:seconds.');
    return {
      age: count(input.age, label + 'age', 4),
      villager_count: count(input.villager_count, label + 'villagers'),
      resources, notes, time: time ? stamp(seconds(time)) : '',
    };
  }

  function parse(raw) {
    checkSize(raw);
    let input;
    try {
      preflight(raw);
      input = JSON.parse(raw.replace(/^\uFEFF/, ''));
    } catch (error) {
      // Don't echo parser diagnostics containing fragments of private input.
      if (error instanceof SyntaxError) throw new Error('Invalid JSON. Check quotes, brackets and commas.');
      throw error;
    }
    record(input, 'Guide');
    const steps = input.build_order;
    requireValid(Array.isArray(steps) && steps.length >= 1 && steps.length <= 512,
      'build_order must contain 1 to 512 steps.');
    const name = title(input.name, 160, 'Name');
    const civ = input.civilization === undefined ? 'Generic' : input.civilization;
    const civName = value => title(value, 80, 'Civilization');
    if (Array.isArray(civ)) {
      requireValid(civ.length >= 1 && civ.length <= 80, 'Choose 1 to 80 civilizations.');
    }
    const result = { name, civilization: Array.isArray(civ) ? civ.map(civName) : civName(civ) };
    for (const [key, limit] of Object.entries(metadata)) {
      let value = input[key];
      if (key === 'version' && Number.isFinite(value)) value = String(value);
      result[key] = value === undefined ? '' : string(value, limit, key);
    }
    // Only copy known keys. Never merge imported objects into app state.
    result.build_order = steps.map(step);
    checkSize(JSON.stringify(result));
    return result;
  }

  // Frame one object at a time so the single-guide parser sees the original
  // bytes and duplicate keys, without decoding a potentially huge array first.
  function parseLibrary(raw) {
    const invalid = 'Expected a JSON array of 1 to 50 guides.';
    requireValid(typeof raw === 'string' && raw.length <= MAX_LIBRARY_BYTES &&
      encoder.encode(raw).length <= MAX_LIBRARY_BYTES, 'A library must fit in 6,000,000 UTF-8 bytes.');
    const result = [];
    const names = new Set();
    let i = raw[0] === '\uFEFF' ? 1 : 0;
    const whitespace = /[ \n\r\t]*/y;
    function skipWhitespace() {
      whitespace.lastIndex = i;
      whitespace.test(raw);
      i = whitespace.lastIndex;
    }
    skipWhitespace();
    requireValid(raw[i++] === '[', invalid);
    do {
      skipWhitespace();
      requireValid(raw[i] === '{' && result.length < 50, invalid);
      const start = i;
      let depth = 0;
      do {
        if (raw[i] === '"') i = endQuote(raw, i);
        else if (raw[i] === '{') depth++;
        else if (raw[i] === '}') depth--;
        i++;
      } while (depth && i < raw.length);
      const guide = parse(raw.slice(start, i));
      requireValid(!names.has(guide.name), 'Duplicate guide name in library.');
      names.add(guide.name);
      result.push(guide);
      skipWhitespace();
      if (raw[i] === ']') break;
      requireValid(raw[i++] === ',', invalid);
    } while (true);
    i++;
    skipWhitespace();
    requireValid(i === raw.length, invalid);
    requireValid(JSON.stringify(result).length <= 2000000,
      'A normalized library must fit in 2,000,000 UTF-16 units.');
    return result;
  }

  function techDuration(tech, duration, civ, speed) {
    if (civ === 'Goths' && tech === 'Loom') return 0;
    if (civ === 'Byzantines' && tech.startsWith('Town')) return 0;
    if (tech === 'Wheelbarrow' || tech === 'Handcart') {
      if (civ === 'Vikings') return 0;
      if (civ === 'Vietnamese') return duration / 2;
    }
    return duration / (civ === 'Portuguese' ? 1.25 : speed);
  }

  // A single continuously working town center. This is a planning estimate
  // based solely on the guide, independent of the game and system clock.
  function estimate(order) {
    const result = parse(JSON.stringify(order));
    const selection = result.civilization;
    const civ = Array.isArray(selection) ? (selection.length === 1 ? selection[0] : '') : selection;
    let villagers = civ === 'Chinese' ? 6 : civ === 'Mayans' ? 4 : 3;
    let age = 1;
    let elapsed = 0;
    const pending = new Map([
      ['Loom', 25], ['Wheelbarrow', 75], ['Handcart', 55], ['TownWatch', 25], ['TownPatrol', 40],
    ]);
    for (const item of result.build_order) {
      const speed = civ === 'Persians' ? 1 + 0.05 * age : 1;
      const target = item.villager_count < 0
        ? Object.values(item.resources).reduce((sum, n) => sum + Math.max(n, 0), 0)
        : item.villager_count;
      elapsed += Math.max(0, target - villagers) * 25 / speed;
      villagers = Math.max(villagers, target);

      for (const [tech, duration] of pending) {
        if (item.notes.some(note => note.includes('@town_center/' + tech + 'DE.webp@'))) {
          elapsed += techDuration(tech, duration, civ, speed);
          pending.delete(tech);
        }
      }
      // Credit free villagers only toward future production. Never subtract
      // time already elapsed or allow the estimate to regress on sparse data.
      while (item.age > age) {
        const rate = civ === 'Malay' ? 1.66 : civ === 'Persians' ? 1 + 0.05 * age : 1;
        elapsed += [0, 130, 160, 190][age] / rate;
        if (civ === 'Bengalis') villagers += 2;
        age++;
      }
      item.time = stamp(Math.round(elapsed));
    }
    const steps = result.build_order;
    const last = steps[steps.length - 1];
    if (steps.length > 1 && last.time === steps[steps.length - 2].time) {
      last.time = stamp(seconds(last.time) + 1);
    }
    checkSize(JSON.stringify(result));
    return result;
  }

  const api = Object.freeze({ parse, parseLibrary, seconds, estimate, MAX_BYTES, MAX_LIBRARY_BYTES, preflight, string });
  if (typeof module === 'object' && module.exports) module.exports = api;
  else globalThis.Orders = api;
})();
