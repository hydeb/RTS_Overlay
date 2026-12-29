// Independent guide clock. Only running timers consume periodic CPU.
(function () {
  'use strict';

  const defaults = Object.freeze({
    theme: 'Forest', accent: 'Amber', position: 'Right', width: 450, height: 400,
    opacity: 100, font: 18, icon: 22, speed: 1.608, timer: true, preview: true,
    dense: false, remind: 0, profile: 'Player',
  });
  const choices = {
    theme: ['Forest', 'Midnight', 'Contrast'], accent: ['Amber', 'Mint', 'Sky'],
    position: ['Left', 'Right'], speed: [1, 1.5, 1.608, 1.7, 2], remind: [0, 25, 30, 60, 120],
  };
  const ranges = { width: [300,800], height: [230,900], opacity: [65,100], font: [15,28], icon: [16,32] };
  function settings(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw Error('Invalid settings.');
    const result = { ...defaults };
    for (const key of Object.keys(defaults)) {
      if (!Object.hasOwn(input, key)) continue;
      const value = input[key];
      const valid = choices[key] ? choices[key].includes(value)
        : ranges[key] ? Number.isInteger(value) && value >= ranges[key][0] && value <= ranges[key][1]
        : key === 'profile' ? typeof value === 'string' && /^[\p{L}\p{N} ._-]{1,32}$/u.test(value) && value.trim()
        : typeof value === 'boolean';
      if (!valid) throw Error('Check the setting for ' + key + '.');
      result[key] = value;
    }
    return result;
  }

  class Clock {
    constructor(speed, now = () => performance.now()) {
      this.now = now;
      this.speed = speed;
      this.reset();
    }
    reset() { this.base = 0; this.start = null; }
    get running() { return this.start !== null; }
    read() { return this.base + (this.running ? (this.now() - this.start) * this.speed / 1000 : 0); }
    pause() { this.base = this.read(); this.start = null; }
    resume() { if (!this.running) this.start = this.now(); }
    set(seconds) {
      this.base = Math.max(0, seconds);
      if (this.running) this.start = this.now();
    }
    rate(speed) { this.set(this.read()); this.speed = speed; }
  }
  function stamp(t) {
    return [Math.floor(t / 60), Math.floor(t % 60)].map(n => String(n).padStart(2,'0')).join(':');
  }
  function timed(times) {
    return times.every((t,i) => Number.isInteger(t) && (!i || t >= times[i-1]));
  }
  function stepAt(times,t) {
    let i = 0;
    while (i + 1 < times.length && times[i+1] <= t) i++;
    return i;
  }
  const api = { defaults, settings, choices, ranges, Clock, stamp, timed, stepAt };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else globalThis.Session = api;
})();
