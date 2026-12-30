// SPDX-License-Identifier: GPL-3.0-only
(() => {
  'use strict';
  // Retain references when the practice panel moves to a second document.
  const ui = Object.fromEntries(Array.from(document.querySelectorAll('[id]'), el => [el.id, el]));
  const { settings, defaults, choices, ranges, Clock, stamp, timed, stepAt } = Session;
  const { parse, seconds, estimate, MAX_BYTES } = Orders;
  const icons = {
    search:'M17 17l5 5M19 11a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
    clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',
    settings:'M3 7h6m4 0h8M3 17h10m4 0h4M9 4v6h4V4ZM13 14v6h4v-6Z',
    plus:'M12 4v16M4 12h16', close:'M5 5l14 14M5 19 19 5', left:'M15 5l-7 7 7 7',
    upload:'M12 16V3m-6 6 6-6 6 6M4 15v6h16v-6',
    download:'M12 3v13m-6-6 6 6 6-6M4 15v6h16v-6',
    pip:'M10 19H3V4h18v6m-9 2h10v8H12z',edit:'m4 16 12-12 4 4L8 20l-5 1zM13 7l4 4',
    print:'M6 9V3h12v6M6 17H2V9h20v8h-4M6 14h12v7H6Z',
    reset:'M4 4v6h6M4 10a8.5 8.5 0 1 1 1 7',
    play:'M6 4v16l13-8Z',pause:'M8 5v14m8-14v14',
    star:'m12 2 3 6.4 7 1-5 5 1.2 7-6.2-3.3-6.2 3.3L7 14.4l-5-5 7-1Z',
    horse:'M4 21h16l-2-10-4-6L9 2v4l-7 7 3 3 6-3-1 3-6 5ZM10 9h.3',
    bow:'M3 4q18-1 17 17L3 4ZM3 21 20 4m-6 0h6v6',
    castle:'M3 21V4h3v3h3V4h6v3h3V4h3v17h-6v-5a3 3 0 0 0-6 0v5Z',
    book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
    villagers:'M16 21v-3a6 6 0 0 0-12 0v3zm-2-15a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17 4q5 3 0 6m1 3q4 1 4 7',
    food:'M12 8C2 1-1 14 7 21l5-1 5 1C25 14 22 1 12 8ZM12 8Q11 1 6 2M13 5l5-3',
    wood:'M12 2 5 11h3l-5 7h18l-5-7h3ZM12 18v4',
    gold:'M3 12 7 5h10l4 7-9 9Zm0 0h18M12 5l-3 7 3 9 3-9Z',
    stone:'M2 17 7 6l9-2 6 12-6 4H6ZM7 6l6 5 3-7M13 11l3 9',
    builder:'m3 19 11-11 3 3L6 22zM9 6l4-4 9 9-4 4Z',
  };
  function el(tag, text, cls) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }
  function icon(key) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', icons[key]);
    svg.append(path);
    return svg;
  }
  document.querySelectorAll('[data-icon]').forEach(node => node.prepend(icon(node.dataset.icon)));
  function button(text, action, cls) {
    const node = el('button',text,cls);
    node.onclick = action;
    return node;
  }
  function label(name, input) {
    const node = el('label',name);
    node.append(input);
    return node;
  }
  function input(value, type = 'text') {
    const field = el('input');
    field.type = type;
    field.value = value;
    return field;
  }
  function attempt(action) {
    try { action(); } catch (error) { ui.error.textContent = error.message; }
  }
  function modal(title) {
    ui.heading.textContent = title;
    ui.editClock.hidden = true;
    ui.error.textContent = '';
    ui.body.replaceChildren();
    ui.dialog.scrollTop = 0;
    if (!ui.dialog.open) ui.dialog.showModal();
  }
  ui.close.onclick = () => ui.dialog.close();

  const prefix = 'rts.offline.v03.';
  const stringify = JSON.stringify;
  function notice(text) { ui.message.textContent = text; }
  function read(key, fallback, validate, limit = 4096) {
    try {
      const raw = localStorage.getItem(prefix + key);
      if (raw === null) return fallback;
      if (raw.length > limit) throw Error();
      return validate(JSON.parse(raw));
    } catch {
      notice('Some local data could not be loaded. Export changes before closing.');
      return fallback;
    }
  }
  function store(key, data) {
    try { localStorage.setItem(prefix + key, stringify(data)); }
    catch { notice('Storage unavailable or full. Export your changes before closing.'); }
  }
  function list(value, length) {
    if (!Array.isArray(value) || value.length > length) throw Error();
    return value;
  }
  let prefs = read('settings',defaults,settings);
  const builtins = Guides.map(g => parse(stringify(g)));
  let lastSaved, libraryLocked = false;
  function restoreLocal() {
    try {
      lastSaved = localStorage.getItem(prefix + 'library');
      if (lastSaved === null || lastSaved === '[]') return [];
      if (lastSaved.length > 2000000) throw Error();
      const guides = Orders.parseLibrary(lastSaved);
      // New starter names may collide with older personal guides. Disambiguate
      // the bundled copy for this session and leave saved names untouched.
      const names = new Set(guides.map(g => g.name));
      for (const b of builtins) {
        const base = b.name;
        let n = 1;
        while (names.has(b.name)) b.name = base + ' (starter ' + n++ + ')';
        names.add(b.name);
      }
      return guides;
    } catch {
      libraryLocked = true;
      notice('Your library could not be loaded. Changes are for this session only. Back up before closing.');
      return [];
    }
  }
  let custom = restoreLocal();
  function commitLibrary(updated, message) {
    const raw = stringify(updated);
    if (updated.length > 50 || raw.length > 2000000)
      throw Error('Library full. Back up and remove unused builds first.');
    // Preserve session edits even in private browsing. Never overwrite an unreadable
    // collection or another tab's observed edits. localStorage has no atomic CAS.
    custom = updated;
    try {
      const key = prefix + 'library';
      if (libraryLocked || localStorage.getItem(key) !== lastSaved) throw Error();
      localStorage.setItem(key,raw);
      lastSaved = raw;
      notice(message);
    } catch {
      notice('Storage changed or is unavailable. Changes are for this session only. Back up before closing.');
    }
  }
  let stars = read('favorites',[], rows => list(rows,100).filter(x => typeof x === 'string'), 30000);
  let history = read('runs',[], rows => list(rows,100).filter(row =>
    row && typeof row.name === 'string' && typeof row.profile === 'string' &&
    Number.isFinite(row.time) && Number.isSafeInteger(row.date) && row.date > 0 &&
    row.date < 8640000000000000),100000);
  const clock = new Clock(prefs.speed);
  const all = () => [...builtins,...custom];
  const civ = g => [g.civilization].flat().join(', ');
  const tags = g => [civ(g),g.map,g.team,g.role,g.difficulty].filter(Boolean).join('  ·  ');
  let active = builtins[0], step = 0, times = [], filter = 'all', finished = false;
  let interval, child, lastReminder = 0;
  const splits = new Map();
  function timingSummary() {
    const values = Array.from(splits.values());
    if (!values.length) return {};
    const total = values.reduce((sum,x) => sum + Math.abs(x),0);
    return {samples:values.length, meanError:Math.round(total/values.length)};
  }
  function comparisonText(run) {
    return Number.isInteger(run.samples) && run.samples > 0 && run.samples <= 512 &&
      Number.isSafeInteger(run.meanError) && run.meanError >= 0
      ? run.samples + ' manual ' + (run.samples === 1 ? 'target' : 'targets') +
        ' · Average time off target ' + stamp(run.meanError) : '';
  }
  const steps = () => active.build_order;
  const fav = g => stars.includes(g.name);
  function library() {
    const q = ui.query.value.trim().toLowerCase();
    const matches = all().filter(g => (filter === 'all' || (filter === 'mine' ? custom.includes(g) : fav(g))) &&
      [g.name,tags(g),g.description].join(' ').toLowerCase().includes(q));
    ui.backup.disabled = custom.length === 0;
    ui.library.replaceChildren();
    for (const g of matches) {
      const row = el('div',undefined,'entry');
      const choose = button('', () => select(g));
      choose.setAttribute('aria-pressed', g === active);
      const info = el('span');
      info.append(el('strong', g.name), el('small', [civ(g),g.team,g.role].filter(Boolean).join(' · ')));
      const mark = el('span',undefined,'seal');
      mark.append(icon(['horse','bow','castle','horse','bow'][builtins.indexOf(g)] || 'book'));
      choose.append(mark,info);
      const star = button('', () => {
        stars = fav(g) ? stars.filter(name => name !== g.name) : [...stars,g.name];
        store('favorites',stars);
        library();
      },'star');
      star.append(icon('star'));
      star.setAttribute('aria-label','Favorite ' + g.name);
      star.setAttribute('aria-pressed',fav(g));
      row.append(choose,star);
      ui.library.append(row);
    }
    if (!matches.length) ui.library.append(el('p','No matching builds. Try another filter.','hint'));
  }
  ui.query.oninput = library;
  ui.browse.onclick = () => {
    ui.query.focus();
    ui.query.scrollIntoView({block:'center'});
  };
  const filters = document.querySelectorAll('[data-filter]');
  filters.forEach(b => b.onclick = () => {
    filter = b.dataset.filter;
    filters.forEach(other => other.setAttribute('aria-pressed',other === b));
    library();
  });

  function displayNotes(line) {
    // Replace recognized upstream icon tags with readable labels, never URLs.
    return line.replace(/@(?:[\w-]+\/)+([\w-]+?)(?:DE)?(?:_alpha)?(?:\.webp)?@/gi,
      (_, name) => {
        const cleaned = name.replace(/^Aoe2de_|_aoe2(?:de)?$|Icon$/gi,'').replace(/^MaleVill$/i,'Villager')
          .replace(/^Towncenter$/i,'Town Center').replaceAll('_',' ').replace(/([a-z])([A-Z])/g,'$1 $2');
        return '[' + cleaned + ']';
      });
  }
  const symbols = [
    ['villagers','Villager','MaleVillDE'],['food','Food','Aoe2de_food'],
    ['wood','Wood','Aoe2de_wood'],['gold','Gold','Aoe2de_gold'],['stone','Stone','Aoe2de_stone'],
    ['builder','Hammer','Aoe2de_hammer'],
  ];
  function instruction(tag,line) {
    const node = el(tag);
    for (const token of line.split(/(@resource\/[A-Za-z_]+\.webp@)/g)) {
      const known = symbols.find(([, ,name]) => token === '@resource/' + name + '.webp@');
      if (known) node.append(icon(known[0]));
      if (token) node.append(el('span',displayNotes(token)));
    }
    return node;
  }
  // Original row numbers live only in the editor. A new row has no origin.
  function followStep(origins,index) {
    const exact = origins.indexOf(index);
    if (exact !== -1) return exact;
    // On deletion prefer the next surviving original step, then the previous.
    let next = -1, previous = -1;
    origins.forEach((old,i) => {
      if (old < 0) return;
      if (old > index && (next < 0 || old < origins[next])) next = i;
      if (old < index && (previous < 0 || old > origins[previous])) previous = i;
    });
    return next >= 0 ? next : previous >= 0 ? previous : Math.min(index,origins.length-1);
  }
  function select(g,origins) {
    if (origins) tick(); // Auto-step may have advanced while the editor was open.
    const oldTimes = times;
    const wasAuto = ui.auto.checked;
    active = g;
    times = steps().map(s => seconds(s.time));
    ui.title.textContent = ui.miniTitle.textContent = g.name;
    ui.tags.textContent = tags(g);
    ui.summary.textContent = g.description || [g.author, g.version].filter(Boolean).join(' · ');
    ui.remove.hidden = !custom.includes(g);
    ui.auto.disabled = !timed(times);
    if (origins) {
      step = followStep(origins,step);
      const entries = new Map(splits);
      splits.clear();
      origins.forEach((old,index) => {
        if (entries.has(old) && times[index] !== null)
          splits.set(index,entries.get(old) + oldTimes[old] - times[index]);
      });
      // A retimed or incomplete schedule must never jump the user to a different step.
      ui.auto.checked = wasAuto && !ui.auto.disabled && stepAt(times,Math.floor(clock.read())) === step;
    }
    ui.auto.parentNode.title = ui.auto.disabled ? 'Add ordered times to every step to enable' : 'Follow the practice clock';
    ui.sequence.replaceChildren();
    steps().forEach((s,i) => {
      const item = el('li');
      const jump = button('', () => move(i));
      jump.append(el('span',String(i+1),'number'),el('time',s.time || '—'),
        el('span',displayNotes(s.notes.join(' · ')) || 'No instructions'),el('small',s.villager_count < 0 ? '' : s.villager_count + ' vill.'));
      item.append(jump);
      ui.sequence.append(item);
    });
    library();
    if (origins) {
      render();
      const warning = wasAuto && !ui.auto.checked ? 'Auto-step off. ' : '';
      ui.editStatus.textContent = warning + (ui.message.textContent.includes('session only')
        ? 'Session only. Back up before closing.' : 'Build updated.');
      return;
    }
    reset();
    if (window.matchMedia?.('(max-width:850px)').matches) ui.title.scrollIntoView({block:'start'});
  }
  function render() {
    const s = steps()[step], n = steps().length;
    reader.update(finished ? null : s);
    ui.stage.textContent = finished ? 'Practice complete' : 'Step ' + (step+1) + ' of ' + n + (s.time ? '   /   ' + s.time : '');
    ui.age.textContent = ['','Dark Age','Feudal Age','Castle Age','Imperial Age'][s.age] || '';
    const delta = splits.get(step);
    ui.comparison.textContent = !prefs.timer ? '' : finished ? comparisonText(timingSummary()) :
      delta === undefined ? '' : 'Step entry · ' + (delta === 0 ? 'On target' :
        stamp(Math.abs(delta)) + (delta < 0 ? ' early' : ' late'));
    ui.notes.replaceChildren();
    if (finished) ui.notes.append(el('strong',active.name + '  ·  ' + stamp(clock.read())));
    else {
      s.notes.forEach((note,i) => ui.notes.append(instruction(i ? 'p' : 'strong',note)));
      if (!s.notes.length) ui.notes.append(el('strong','Check villager allocation.'));
    }
    ui.resources.replaceChildren();
    for (const [key,value] of Object.entries({villagers:s.villager_count,...s.resources})) {
      const stat = el('div',undefined,key);
      stat.append(icon(key),el('b',value < 0 ? '–' : value),el('small',key === 'builder' ? 'Builders' : key));
      ui.resources.append(stat);
    }
    const next = steps()[step+1];
    ui.upcoming.replaceChildren();
    if (next && !finished && prefs.preview) {
      ui.upcoming.append(el('b','Up next'),el('span',displayNotes(next.notes[0] || 'Check allocation')));
    }
    ui.next.textContent = finished ? 'Practice again' : next ? 'Next step  →' : 'Finish';
    ui.previous.disabled = step === 0 || finished;
    ui.play.disabled = ui.plus.disabled = ui.minus.disabled = finished;
    ui.auto.disabled = finished || !timed(times);
    ui.progress.max = n;
    ui.progress.value = finished ? n : step;
    Array.from(ui.sequence.children).forEach((item,i) => {
      item.classList.toggle('past',finished || i < step);
      item.firstChild.setAttribute('aria-current',!finished && i === step ? 'step' : 'false');
    });
  }
  function move(i) {
    if (i < 0 || i >= steps().length) return;
    if (finished) reset();
    ui.auto.checked = false;
    ui.editStatus.textContent = '';
    if (i !== step) {
      for (const index of splits.keys()) if (index >= i) splits.delete(index);
      const now = clock.read();
      if (i > step && prefs.timer && times[i] !== null && now > 0)
        splits.set(i,Math.floor(now) - times[i]);
    }
    step = i;
    render();
  }
  function tick() {
    const t = Math.floor(clock.read());
    showRally(t);
    const reading = stamp(t);
    if (ui.elapsed.textContent !== reading) ui.elapsed.textContent = reading;
    if (ui.dialog.open && !ui.editClock.hidden) {
      const status = (clock.running ? 'Running ' : 'Paused ') + reading;
      if (ui.editClock.textContent !== status) ui.editClock.textContent = status;
    }
    if (ui.auto.checked && !finished) {
      const current = stepAt(times,t);
      if (current !== step) { step = current; render(); }
    }
    if (prefs.remind && t >= lastReminder + prefs.remind) {
      lastReminder = t;
      ui.reminder.textContent = 'Check your queue and housing.';
    } else if (!prefs.remind || t < lastReminder || t >= lastReminder + 5) {
      ui.reminder.textContent = '';
      if (t < lastReminder) lastReminder = t;
    }
  }
  function sync() {
    clearInterval(interval);
    if (clock.running) interval = setInterval(tick,200);
    ui.play.replaceChildren(icon(clock.running ? 'pause' : 'play'));
    ui.play.title = clock.running ? 'Pause timer' : 'Start timer';
    ui.play.setAttribute('aria-label',ui.play.title);
    tick();
  }
  function reset() {
    ui.editStatus.textContent = '';
    clock.reset();
    splits.clear();
    lastReminder = 0;
    ui.reminder.textContent = '';
    ui.auto.checked = finished = false;
    step = 0;
    sync();
    render();
  }
  ui.play.onclick = () => { clock.running ? clock.pause() : clock.resume(); sync(); };
  ui.minus.onclick = () => { clock.set(clock.read()-1); tick(); };
  ui.plus.onclick = () => { clock.set(clock.read()+1); tick(); };
  ui.reset.onclick = reset;
  ui.auto.onchange = () => {
    if (ui.auto.checked) splits.clear();
    tick();
    render();
  };
  ui.previous.onclick = () => move(step-1);
  ui.next.onclick = () => {
    if (finished) return reset();
    if (step+1 < steps().length) return move(step+1);
    clock.pause();
    finished = true;
    ui.auto.checked = false;
    sync();
    render();
    history.unshift({profile:prefs.profile,name:active.name,time:Math.floor(clock.read()),date:Date.now(),...timingSummary()});
    history = history.slice(0,100);
    store('runs',history);
  };

  function download(data,name) {
    const a = el('a');
    const url = URL.createObjectURL(new Blob([stringify(data)],{type:'application/json'}));
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url),30000);
  }
  ui.export.onclick = () => download(active,'build-order.json');
  ui.print.onclick = () => window.print();
  function save(g, original, origins) {
    if (all().some(other => other !== original && other.name === g.name))
      throw Error('This name is already in use. Choose another name to keep both guides.');
    const updated = original ? custom.map(old => old === original ? g : old) : [...custom,g];
    commitLibrary(updated, 'Saved locally. Back up your library before moving folders.');
    if (original && fav(original)) {
      stars = stars.map(name => name === original.name ? g.name : name);
      store('favorites',stars);
    }

    ui.query.value = '';
    filters[0].click();
    select(g,origins);
  }
  ui.remove.onclick = () => {
    if (!custom.includes(active) || !confirm('Delete this custom build from this browser?')) return;
    commitLibrary(custom.filter(g => g !== active),'Custom build removed.');
    stars = stars.filter(name => name !== active.name);
    store('favorites',stars);
    select(builtins[0]);
  };
  async function fileText(file,max) {
    if (!file || file.size > max) throw Error('Choose a single JSON file up to ' + (max/1024) + ' KiB.');
    const bytes = await file.arrayBuffer();
    return new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  }
  async function load(file) {
    try {
      const g = parse(await fileText(file,MAX_BYTES));
      if (all().some(other => other.name === g.name)) return editor(g,null);
      save(g);
    } catch (error) { notice(error.message); }
  }
  ui.backup.onclick = () => download(custom,'rts-library.json');
  ui.backup.title = 'Save all custom builds as a single JSON file';
  ui.restoreLibrary.onclick = () => ui.backupFile.click();
  ui.backupFile.onchange = async () => {
    const file = ui.backupFile.files[0];
    ui.backupFile.value = '';
    if (!file) return;
    try {
      const incoming = Orders.parseLibrary(await fileText(file,Orders.MAX_LIBRARY_BYTES));
      const existing = new Set(all().map(g => g.name));
      const additions = incoming.filter(g => !existing.has(g.name));
      if (!additions.length) return notice('No new builds. All names are already in use.');
      const updated = [...custom,...additions];
      if (updated.length > 50 || stringify(updated).length > 2000000)
        throw Error('These builds will not fit. No changes made.');
      modal('Restore custom builds');
      ui.body.append(el('p', additions.length + ' new. ' + (incoming.length - additions.length) +
        ' matching names skipped. Your current builds will be kept.'));
      const names = el('ul');
      for (const g of additions) names.append(el('li',g.name));
      const snapshot = custom;
      ui.body.append(names,button('Add to library',() => attempt(() => {
        if (snapshot !== custom) throw Error('Your library changed. Reopen the backup to review again.');
        commitLibrary(updated,'Restored ' + additions.length + ' custom builds.');
        ui.query.value = '';
        filters[2].click();
        ui.dialog.close();
      }),'primary'));
    } catch (err) { notice(err.message); }
  };
  ui.import.onclick = () => ui.file.click();
  ui.file.onchange = () => { if (ui.file.files.length) load(ui.file.files[0]); ui.file.value = ''; };
  document.ondragover = e => e.preventDefault();
  document.ondrop = e => {
    e.preventDefault();
    if (ui.dialog.open) return;
    if (e.dataTransfer.files.length === 1) load(e.dataTransfer.files[0]);
    else notice('Drop one JSON file at a time.');
  };
  function reviewedOrigins(before,after,origins) {
    if (!origins) return;
    // JSON contains no internal IDs. Match identical rows in occurrence order,
    // then associate changed rows by position where that slot remains free.
    const matches = new Map();
    before.forEach((row,j) => {
      const key = stringify(row);
      if (!matches.has(key)) matches.set(key,[]);
      matches.get(key).push(j);
    });
    const indices = after.map(row => matches.get(stringify(row))?.shift());
    const used = new Set(indices);
    return indices.map((old,j) => old !== undefined ? origins[old] :
      (!used.has(j) && j < origins.length ? origins[j] : -1));
  }
  function editor(g,original,origins,focusIndex=0) {
    modal(origins ? (original ? 'Edit build' : 'Edit a copy') : 'New build order');
    const draft = JSON.parse(stringify(g));
    if (!original && all().some(x => x.name === draft.name)) {
      const base = draft.name.slice(0,148);
      let n = 1;
      do {
        draft.name = base + (n === 1 ? ' (copy)' : ' (copy ' + n + ')');
        n++;
      } while (all().some(x => x.name === draft.name));
    }
    let i = focusIndex;
    const fields = el('div',undefined,'grid');
    for (const key of ['name','civilization','map','difficulty','team','role','version','description','author','source','video']) {
      const field = input(key === 'civilization' ? civ(draft) : draft[key]);
      field.maxLength = {name:160,civilization:6500,description:2048,author:160,source:2048,video:2048}[key] || 80;
      field.oninput = () => {
        draft[key] = key === 'civilization' && field.value.includes(',') ? field.value.split(',').map(v => v.trim()) : field.value;
      };
      fields.append(label(key === 'civilization' ? 'Civilizations (comma separated)' : key,field));
    }
    const card = el('section',undefined,'card');
    const rows = draft.build_order;
    function showStep() {
      const row = rows[i];
      const options = el('div',undefined,'row');
      const back = button('Previous',() => { i--; showStep(); });
      const forward = button('Next',() => { i++; showStep(); });
      back.disabled = !i;
      forward.disabled = i === rows.length - 1;
      options.append(back,el('strong','Step ' + (i+1) + ' / ' + rows.length),forward);
      const stats = el('div',undefined,'stats');
      for (const key of ['time','age','villager_count','food','wood','gold','stone','builder']) {
        const container = Object.hasOwn(row,key) ? row : row.resources;
        const field = input(container[key],key === 'time' ? 'text' : 'number');
        field.placeholder = 'm:ss';
        field.oninput = () => { container[key] = key === 'time' ? field.value : field.valueAsNumber; };
        stats.append(label(key === 'villager_count' ? 'Villagers' : key,field));
      }
      const notes = el('textarea');
      notes.rows = 4;
      notes.maxLength = 32800;
      notes.value = row.notes.join('\n');
      notes.oninput = () => { row.notes = notes.value.split('\n'); };
      const picker = el('div',undefined,'actions picker');
      for (const [key,name,tag] of symbols) {
        const pick = button(name,() => {
          const token = '@resource/' + tag + '.webp@';
          if (notes.value.length - (notes.selectionEnd - notes.selectionStart) + token.length > notes.maxLength)
            return;
          notes.setRangeText(token,notes.selectionStart,notes.selectionEnd,'end');
          notes.oninput();
          notes.focus();
        },'small');
        pick.prepend(icon(key));
        picker.append(pick);
      }
      const commands = el('div',undefined,'actions');
      const add = button('Add step',() => {
        const copy = JSON.parse(stringify(row));
        copy.time = '';
        copy.notes = [''];
        rows.splice(++i,0,copy);
        origins?.splice(i,0,-1);
        showStep();
      });
      add.disabled = rows.length >= 512;
      const remove = button('Remove step',() => {
        rows.splice(i,1);
        origins?.splice(i,1);
        i = Math.min(i,rows.length-1);
        showStep();
      });
      remove.disabled = rows.length === 1;
      const up = button('Move up',() => {
        [rows[i-1],rows[i]] = [rows[i],rows[i-1]];
        if (origins) [origins[i-1],origins[i]] = [origins[i],origins[i-1]];
        i--;
        showStep();
      });
      up.disabled = i === 0;
      commands.append(add,remove,up);
      const instructions = label('Instructions (one per line)',notes);
      if (origins) card.replaceChildren(options,instructions,picker,stats,commands);
      else card.replaceChildren(options,stats,instructions,picker,commands);
    }
    showStep();
    const actions = el('div',undefined,'actions');
    actions.append(button('Save build',() => attempt(() => {
      save(parse(stringify(draft)),original,origins);
      ui.dialog.close();
    }),'primary'),button('Estimate times',() => attempt(() => {
      const computed = estimate(draft);
      computed.build_order.forEach((row,j) => { rows[j].time = row.time; });
      ui.error.textContent = 'Draft times updated using a single town center.';
      showStep();
    })),button('Edit JSON',() => {
      modal('Edit JSON');
      const raw = el('textarea');
      raw.rows = 18;
      raw.maxLength = MAX_BYTES;
      raw.value = stringify(draft);
      raw.setAttribute('aria-label','Guide JSON');
      ui.body.append(raw,button('Review build',() => attempt(() => {
        const reviewed = parse(raw.value);
        const mapped = reviewedOrigins(rows,reviewed.build_order,origins);
        editor(reviewed,original,mapped,mapped ? followStep(mapped,step) : 0);
      })));
    }));
    if (origins) {
      ui.editClock.hidden = !prefs.timer;
      tick();
      const details = el('details');
      details.append(el('summary','Build details · ' + draft.name),fields);
      actions.classList.add('editActions');
      ui.body.append(actions,card,details);
    } else ui.body.append(fields,card,actions);
  }
  ui.new.onclick = () => editor(parse(stringify({name:'New strategy',build_order:[
    {villager_count:3,age:1,resources:{food:3,wood:0,gold:0,stone:0},notes:[''],time:'0:00'},
  ]})),null);
  ui.edit.onclick = () => editor(active,custom.includes(active) ? active : null,
    steps().map((_,j) => j),step);
  // Keep a single dialog and draft, including inside Document Picture-in-Picture.
  function returnEditor() {
    if (ui.dialog.ownerDocument && ui.dialog.ownerDocument !== document) {
      const reopen = ui.dialog.open;
      if (reopen) ui.dialog.close();
      document.body.append(ui.dialog);
      document.body.inert = false;
      if (reopen) ui.dialog.showModal();
    }
  }
  ui.dialog.onclose = () => { if (!ui.dialog.open) returnEditor(); };
  ui.panelEdit.onclick = () => inPanel(ui.edit.onclick);
  function inPanel(action) {
    if (ui.dialog.open) return;
    if (child && !child.closed) {
      child.document.body.append(ui.dialog);
      document.body.inert = true;
    }
    action();
  }
  function menu(values,selected) {
    const select = el('select');
    for (const value of values) {
      const option = el('option',value);
      option.value = value;
      select.append(option);
    }
    select.value = selected;
    return select;
  }
  const {validate,find,search,calls} = Coordination;
  let plan = read('team',null,p => p === null ? null : validate(p),Coordination.MAX_BYTES);
  let pinned = read('command',0,n => {
    if (n !== 0 && !find(n,plan)) throw Error();
    return n;
  });
  function rallyLabel(p) {
    return [p.rally,p.target && 'Target P'+p.target,p.fallback && 'Fallback · '+p.fallback].filter(Boolean).join(' · ');
  }
  function showRally(t) {
    const when = plan?.time ? seconds(plan.time) : null;
    const text = when === null ? '' : when > t ? 'Rally in '+stamp(when-t) :
      when === t ? 'Rally now' : 'Rally +'+stamp(t-when);
    if (ui.rallyClock.textContent !== text) ui.rallyClock.textContent = text;
  }
  function refreshTeam() {
    const cmd = find(pinned,plan);
    ui.pinRow.hidden = !cmd;
    ui.pinText.textContent = cmd ? 'Ally chat · '+cmd.code+' · '+cmd.title+' '+cmd.hint : '';
    ui.rallyRow.hidden = !plan;
    ui.rallyText.textContent = plan ? rallyLabel(plan) || plan.slots.length+' players · Team plan' : '';
    showRally(Math.floor(clock.read()));
  }
  function pin(code) {
    pinned = code;
    store('command',code);
    refreshTeam();
  }
  ui.unpin.onclick = () => pin(0);
  function showCommands() {
    modal('AI command center');
    const query = input('','search');
    query.placeholder = 'Cavalry, flare, P6 or 48';
    query.maxLength = 60;
    const group = menu(['All',...new Set(Coordination.commands.map(c => c.group))],'All');
    const filters = el('div',undefined,'grid commandFilters');
    filters.append(label('Search commands',query),label('Category',group));
    const results = el('div',undefined,'commandList');
    const count = el('small');
    count.setAttribute('role','status');
    const planned = calls(plan);
    function draw() {
      const matches = search(plan,group.value,query.value);
      results.replaceChildren();
      count.textContent = matches.length ? matches.length+' available' : 'No matches. Allied targets are hidden.';
      for (const c of matches) {
        const row = el('div',undefined,'commandRow');
        const info = el('div',c.title);
        info.append(el('small',[c.group,c.hint].filter(Boolean).join(' · ')));
        const action = button(c.code === pinned ? 'Unpin' : 'Pin',() => {
          pin(c.code === pinned ? 0 : c.code);
          ui.dialog.close();
        },'small');
        action.setAttribute('aria-label',action.textContent+' command '+c.code);
        row.append(el('b',c.code),info,action);
        results.append(row);
      }
      results.scrollTop = 0;
    }
    query.oninput = group.onchange = draw;
    ui.body.append(el('p','Select your AI ally in AoE II DE chat and type the number yourself. Pin keeps a reminder on the overlay. AI responses vary.','intro'));
    if (planned.length) {
      const shortcuts = el('div',undefined,'actions calls');
      for (const call of planned) {
        const cmd = find(call.code,plan);
        shortcuts.append(button(call.who+' · '+call.code+' '+cmd.title,() => {
          group.value = 'All';
          query.value = String(cmd.code);
          draw();
        },'small'));
      }
      ui.body.append(el('div','From your team plan','eyebrow'),shortcuts);
    }
    ui.body.append(filters,count,results,button('Team plan',showTeam,'small'));
    draw();
    query.focus?.();
  }
  function choicesMenu(entries,selected) {
    const field = el('select');
    for (const [value,text] of entries) {
      const option = el('option',text);
      option.value = String(value);
      field.append(option);
    }
    field.value = String(selected);
    return field;
  }
  function showTeam() {
    modal('Team plan');
    const seats = Array.from({length:8},(_,i) => [i+1,'P'+(i+1)]);
    const requests = [[0,'No request'],...Coordination.commands.filter(c => !c.target)
      .map(c => [c.code,c.code+' · '+c.title])];
    const options = el('datalist');
    options.id = 'civilizations';
    for (const name of TeamPlan.civilizations) options.append(el('option',name));
    const size = menu([2,3,4],plan?.slots.length || 2);
    const target = choicesMenu([[0,'No target'],...seats],plan?.target || 0);
    const roster = el('div');
    function field(value,max,example) {
      const f = input(value || '');
      f.maxLength = max;
      f.placeholder = example;
      return f;
    }
    const rally = field(plan?.rally,120,'North crossing');
    const time = field(plan?.time,6,'18:30');
    const fallback = field(plan?.fallback,120,'Retreat to the left tower');
    const notes = el('textarea');
    notes.rows = 4;
    notes.maxLength = 2048;
    notes.value = plan?.notes || '';
    notes.placeholder = 'Agree on a ready signal and who calls the retreat.';
    const players = ['Britons','Franks','Ethiopians','Magyars'].map((name,i) => {
      const p = plan?.slots[i];
      const number = choicesMenu(seats,p?.number || i+1);
      const controller = menu(['Human','AI'],p?.controller || 'Human');
      const alias = field(p?.alias,32,'Optional name');
      const civilization = field(p?.civilization || name,80,'Civilization');
      civilization.setAttribute('list',options.id);
      const role = menu(['Flank','Pocket'],p?.role || (i % 2 ? 'Pocket' : 'Flank'));
      const assignment = field(p?.assignment,120,i % 2 ? 'Screen with scouts' : 'Bring archers');
      const command = choicesMenu(requests,p?.command || 0);
      const card = el('div',undefined,'card lineup');
      const title = 'Player '+(i+1)+' ';
      const call = label(title+'AI request',command);
      controller.onchange = () => { call.hidden = controller.value !== 'AI'; };
      controller.onchange();
      card.append(label(title+'slot',number),label(title+'type',controller),label(title+'name',alias),
        label(title+'role',role),label(title+'civilization',civilization),label(title+'assignment',assignment),call);
      return {card,read:() => ({
        number:Number(number.value),alias:alias.value.trim(),controller:controller.value,
        civilization:civilization.value.trim(),role:role.value,assignment:assignment.value.trim(),
        command:call.hidden ? 0 : Number(command.value),
      })};
    });
    const activePlayers = () => players.slice(0,Number(size.value));
    size.onchange = () => roster.replaceChildren(...activePlayers().map(p => p.card));
    size.onchange();
    function draft() {
      return validate({format:'rts-team/1',slots:activePlayers().map(p => p.read()),target:Number(target.value),
        rally:rally.value.trim(),time:time.value.trim(),fallback:fallback.value.trim(),notes:notes.value});
    }
    function save(next) {
      plan = next;
      if (pinned && !find(pinned,plan)) pin(0);
      notice(plan ? 'Team plan saved locally.' : 'Team plan cleared.');
      store('team',plan);
      refreshTeam();
      ui.dialog.close();
    }
    const actions = el('div',undefined,'actions');
    const preview = el('div');
    const file = input('','file');
    file.accept = '.json,application/json';
    let request = 0;
    file.onchange = async () => {
      const seq = ++request;
      preview.replaceChildren();
      ui.error.textContent = '';
      const current = () => seq === request && ui.dialog.open && ui.body.contains(file);
      try {
        const incoming = Coordination.parse(await fileText(file.files[0],Coordination.MAX_BYTES));
        if (!current()) return;
        const review = el('div',undefined,'card review');
        review.append(el('strong','Review incoming plan'),el('p',[incoming.time,rallyLabel(incoming)].filter(Boolean).join(' · ')));
        for (const p of incoming.slots) {
          review.append(el('p',['P'+p.number,p.controller,p.alias,p.role,p.civilization,p.assignment,
            p.command && p.command+' '+find(p.command).title].filter(Boolean).join(' · ')));
        }
        const confirmActions = el('div',undefined,'actions');
        confirmActions.append(button('Use imported plan',() => save(incoming),'primary'),
          button('Cancel import',() => preview.replaceChildren()));
        review.append(el('p',incoming.notes),el('small','Using this plan replaces this draft and the saved team plan.'),confirmActions);
        preview.append(review);
        review.scrollIntoView({block:'nearest'});
      } catch (error) { if (current()) ui.error.textContent = error.message; }
      finally { if (seq === request) file.value = ''; }
    };
    const details = el('div',undefined,'grid objectives');
    details.append(label('Players on your team',size),label('Enemy target',target),
      label('Rally point',rally),label('Rally time (mm:ss)',time),label('Fallback',fallback));
    actions.append(button('Save plan',() => attempt(() => save(draft())),'primary'),
      button('Suggest plan',() => attempt(() => {
        const team = draft().slots;
        notes.value = TeamPlan.suggest(team).map((line,i) => 'P'+team[i].number+' · '+line).join('\n\n');
      })),button('Export team JSON',() => attempt(() => download(draft(),'rts-team.json'))));
    if (plan) actions.append(button('Clear plan',() => {
      if (confirm('Remove the saved team plan and close this draft?')) save(null);
    }));
    ui.body.append(el('p','Match slots to the lobby. AI requests appear in the command center for you to send manually. Rally time follows your practice clock.','intro'),
      details,options,roster,label('Team notes',notes),actions,
      el('p','Suggest plan replaces the notes. Exports include all roster names and notes. Share the file yourself.','hint'),
      label('Import team JSON (16 KiB)',file),preview);
  }
  function briefing() {
    if (!plan) return showTeam();
    modal('Team briefing');
    const line = [plan.time && 'Rally '+plan.time,rallyLabel(plan)].filter(Boolean).join(' · ');
    const message = el('textarea');
    message.readOnly = true;
    message.rows = 4;
    message.setAttribute('aria-label','Team call');
    const lines = plan.slots.map(p => {
      const cmd = find(p.command,plan);
      return ['P'+p.number,p.alias,p.controller,p.role,p.civilization,p.assignment,
        cmd && cmd.code+' '+cmd.title].filter(Boolean).join(' · ');
    });
    message.value = [line,...lines].filter(Boolean).join('\n');
    const actions = el('div',undefined,'actions');
    actions.append(button('AI commands',showCommands,'primary'),button('Edit plan',showTeam),
      button('Select text',() => message.select()));
    const notes = el('p',plan.notes,'briefNotes');
    ui.body.append(el('p','Copy the team call for friends. Send AI requests separately as numbers.','intro'),
      message,actions,notes);
  }
  ui.commands.onclick = showCommands;
  ui.team.onclick = showTeam;
  ui.panelCommands.onclick = () => inPanel(showCommands);
  ui.panelTeam.onclick = ui.rallyRow.onclick = () => inPanel(briefing);
  refreshTeam();
  ui.history.onclick = () => {
    modal(prefs.profile + ' · Practice');
    const runs = history.filter(row => row.profile === prefs.profile);
    ui.body.append(el('p',runs.length + ' completions in recent history. Finish a build to log a run.'));
    for (const run of runs) {
      const row = el('div',undefined,'run');
      row.append(el('strong',run.name),el('span',new Date(run.date).toLocaleDateString()),el('time',stamp(run.time)));
      const summary = comparisonText(run);
      if (summary) row.append(el('small',summary));
      ui.body.append(row);
    }
    if (runs.length) ui.body.append(button('Clear profile history',() => {
      if (!confirm('Delete all recent runs for this profile?')) return;
      history = history.filter(row => row.profile !== prefs.profile);
      store('runs',history);
      ui.dialog.close();
    }));
  };
  function apply() {
    clock.rate(prefs.speed);
    document.body.dataset.theme = prefs.theme;
    document.body.dataset.accent = prefs.accent;
    document.body.dataset.side = prefs.position;
    ui.panel.classList.toggle('dense',prefs.dense);
    for (const key of ['font','icon','width','height']) ui.panel.style.setProperty('--'+key,prefs[key]+'px');
    ui.panel.style.setProperty('--opacity',String(prefs.opacity/100));
    ui.timer.hidden = !prefs.timer;
    ui.auto.parentNode.hidden = !prefs.timer;
    if (child && !child.closed) {
      child.document.body.dataset.theme = prefs.theme;
      child.document.body.dataset.accent = prefs.accent;
    }
    if (!prefs.timer) { ui.auto.checked = false; clock.pause(); }
    sync();
    render();
  }
  function configure(config) {
    modal('Settings');
    const grid = el('div',undefined,'grid');
    const draft = {...config};
    const names = {
      profile:'Practice profile',theme:'Theme',accent:'Accent',position:'Compact side',width:'Width (px)',
      height:'Height (px)',opacity:'Panel opacity (%)',font:'Step text (px)',icon:'Icon size (px)',
      speed:'Clock speed',remind:'Queue reminder',timer:'Show timer',preview:'Show next step',dense:'Compact spacing',
    };
    for (const [key,name] of Object.entries(names)) {
      const value = draft[key];
      let field;
      if (choices[key]) {
        field = el('select');
        for (const choice of choices[key]) {
          const desc = key === 'remind' ? (choice ? choice + ' seconds' : 'Off') : key === 'speed' ? choice+'×' : choice;
          const option = el('option',desc);
          option.value = choice;
          field.append(option);
        }
        field.value = value;
      } else if (ranges[key]) {
        field = input(value,'number');
        [field.min,field.max] = ranges[key];
        field.title = field.min + ' to ' + field.max;
      } else if (key === 'profile') {
        field = input(value);
        field.maxLength = 32;
      } else {
        field = input('','checkbox');
        field.checked = value;
      }
      field.oninput = () => {
        draft[key] = typeof value === 'number' ? Number(field.value) : typeof value === 'boolean' ? field.checked : field.value;
      };
      grid.append(label(name,field));
    }
    const file = input('','file');
    file.accept = '.json';
    file.hidden = true;
    file.onchange = async () => {
      try { configure(settings(JSON.parse(await fileText(file.files[0],4096)))); }
      catch { ui.error.textContent = 'Invalid settings. Choose a settings export up to 4 KiB.'; }
    };
    const actions = el('div',undefined,'actions');
    actions.append(button('Apply',() => attempt(() => {
      const next = settings(draft);
      if (prefs.remind !== next.remind) {
        lastReminder = Math.floor(clock.read());
        ui.reminder.textContent = '';
      }
      prefs = next;
      store('settings',prefs);
      apply();
      ui.dialog.close();
    }),'primary'),button('Defaults',() => configure(defaults)),button('Export settings',() => download(prefs,'overlay-settings.json')),
    button('Import settings',() => file.click()),file);
    ui.body.append(grid,actions,el('p','The timer runs independently of the game. The default 1.608× follows upstream. Shortcuts work with the guide focused. Use ← and → for steps, T for the timer and Esc to exit compact mode.','hint'));
  }
  ui.settings.onclick = () => configure(prefs);

  function keys(e) {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || ui.dialog.open ||
      e.target.closest('input,textarea,select,[contenteditable]')) return;
    const action = {ArrowRight:ui.next,ArrowLeft:ui.previous,t:prefs.timer && ui.play,Escape:ui.restore}[e.key];
    if (action && typeof action.click === 'function') { e.preventDefault(); action.click(); }
  }
  document.addEventListener('keydown',keys);
  function restore() {
    returnEditor();
    document.body.classList.remove('compact');
    ui.detached.hidden = true;
    ui.slot.prepend(ui.panel);
    child = null;
  }
  ui.restore.onclick = () => { if (child) child.close(); restore(); };
  function compact() {
    document.body.classList.add('compact');
    ui.panel.scrollIntoView();
  }
  ui.compact.onclick = () => {
    if (child && !child.closed) child.close();
    restore();
    compact();
  };
  ui.overlay.onclick = async () => {
    if (child && !child.closed) { child.focus(); return; }
    if (!window.documentPictureInPicture) return compact();
    try {
      const win = await window.documentPictureInPicture.requestWindow({width:prefs.width,height:prefs.height});
      child = win;
      const doc = win.document;
      const css = doc.createElement('link');
      css.rel = 'stylesheet';
      css.href = document.querySelector('link[rel=stylesheet]').href;
      css.onerror = () => { win.close(); restore(); compact(); };
      doc.head.append(css);
      doc.body.className = 'compact pip';
      doc.body.dataset.theme = prefs.theme;
      doc.body.dataset.accent = prefs.accent;
      doc.addEventListener('keydown',keys);
      doc.body.append(ui.panel);
      ui.detached.hidden = false;
      win.addEventListener('pagehide',() => { if (child === win) restore(); },{once:true});
    } catch { if (child) child.close(); restore(); compact(); }
  };
  const reader = HudReader.mount(ui,el);
  select(active);
  apply();
})();
