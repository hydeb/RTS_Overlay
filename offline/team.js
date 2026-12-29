// SPDX-License-Identifier: GPL-3.0-only
// Human-readable reference only. No chat or game connection.
(() => {
  'use strict';
  const MAX_BYTES = 16 * 1024;
  const commands = [
    [43,'Intel','Ask about strategy'],
    [42,'Intel','Ask about the current age'],
    [44,'Intel','Ask for a resource report'],
    [46,'Intel','Ask the ally to flare its army'],
    [48,'Defense','Request help under attack'],
    [45,'Defense','Call a retreat'],
    [50,'Defense','Fortify a position','Flare the position first.'],
    [55,'Defense','Wall the home base'],
    [51,'Attack','Fight alongside my army'],
    [36,'Attack','Wait for my attack signal'],
    [31,'Attack','Request an attack now'],
    [47,'Attack','Push toward a position','Flare the position first.'],
    ...Array.from({length:8},(_,i) => [61+i,'Attack','Target player ' + (i+1),'Check the enemy slot.',i+1]),
    [56,'Army','Train counters'],
    [57,'Army','Stop training counters'],
    [72,'Army','Focus on infantry'],
    [73,'Army','Focus on cavalry'],
    [74,'Army','Focus on ranged units'],
    [75,'Army','Focus on ships'],
    [3,'Economy','Request food'],
    [4,'Economy','Request wood'],
    [5,'Economy','Request gold'],
    [6,'Economy','Request stone'],
    [52,'Economy','Build a market','Flare the site first.'],
  ].map(([code,group,title,hint='',target=0]) => Object.freeze({code,group,title,hint,target}));

  function allowed(plan, cmd) {
    return !cmd.target || !plan?.slots.some(p => p.number === cmd.target);
  }
  function find(code, plan) {
    return commands.find(c => c.code === code && allowed(plan,c));
  }
  function search(plan, group, term) {
    const query = term.trim().toLowerCase();
    return commands.filter(c => allowed(plan,c) && (group === 'All' || c.group === group) &&
      (/^\d+$/.test(query) ? c.code === Number(query) :
        [c.group,c.title,c.hint,c.target ? 'P'+c.target : ''].join(' ').toLowerCase().includes(query)));
  }
  function fields(value, names) {
    if (!value || typeof value !== 'object' || Array.isArray(value) ||
        Object.keys(value).length !== names.length || names.some(k => !Object.hasOwn(value,k))) {
      throw Error('Choose an RTS team plan with the expected fields.');
    }
  }
  function single(value, max, label) {
    Orders.string(value,max,label);
    if (/[\t\r\n\u2028\u2029]/.test(value)) throw Error(label + ' must fit on one line.');
  }
  function seat(n) { return Number.isInteger(n) && n >= 1 && n <= 8; }
  function validate(plan) {
    fields(plan,['format','slots','rally','time','target','fallback','notes']);
    if (plan.format !== 'rts-team/1') throw Error('Unsupported team plan version.');
    const {slots,target,time} = plan;
    if (!Array.isArray(slots) || slots.length < 2 || slots.length > 4) throw Error('Choose 2–4 players.');
    const team = new Set();
    for (const p of slots) {
      fields(p,['number','alias','controller','civilization','role','assignment','command']);
      if (!seat(p.number) || team.has(p.number)) throw Error('Use distinct player numbers from 1 to 8.');
      team.add(p.number);
      single(p.alias,32,'Name');
      single(p.civilization,80,'Civilization');
      single(p.assignment,120,'Assignment');
      if (!p.civilization.trim() || !['Flank','Pocket'].includes(p.role) ||
          !['Human','AI'].includes(p.controller)) throw Error('Check civilization, role and player type.');
      if (p.command !== 0 && (p.controller !== 'AI' || !find(p.command) || find(p.command).target)) {
        throw Error('Choose an available AI request. Set enemy targets separately.');
      }
    }
    if (target !== 0 && (!seat(target) || team.has(target))) throw Error('Choose an enemy outside your team.');
    if (typeof time !== 'string' || (time && !/^\d{1,3}:[0-5]\d$/.test(time))) {
      throw Error('Use a rally time like 18:30 or leave it empty.');
    }
    single(plan.rally,120,'Rally point');
    single(plan.fallback,120,'Fallback');
    Orders.string(plan.notes,2048,'Team notes');
    return plan;
  }
  function parse(raw) {
    if (typeof raw !== 'string' || raw.length > MAX_BYTES || new TextEncoder().encode(raw).length > MAX_BYTES) {
      throw Error('Team plans must fit in 16 KiB.');
    }
    try { Orders.preflight(raw); }
    catch (e) { throw Error(e instanceof SyntaxError ? 'Check team JSON.' : e.message); }
    let plan;
    try { plan = JSON.parse(raw); } catch { throw Error('Check team JSON.'); }
    return validate(plan);
  }
  function calls(plan) {
    if (!plan) return [];
    const calls = plan.slots.filter(p => p.command).map(p => ({who:'P'+p.number,code:p.command}));
    if (plan.target && plan.slots.some(p => p.controller === 'AI')) {
      calls.push({who:'Team',code:60+plan.target});
    }
    return calls;
  }
  globalThis.Coordination = Object.freeze({MAX_BYTES,commands:Object.freeze(commands),find,search,parse,validate,calls});
})();
