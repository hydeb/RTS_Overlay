// CI only. Run on a local copy of the entry in a disposable browser profile.
(async () => {
  'use strict';
  const get = id => document.getElementById(id);
  const ensure = condition => { if (!condition) throw new Error('Recovery check failed'); };
  const row = name => Array.from(get('library').querySelectorAll('strong')).find(n => n.textContent === name);
  const guide = {name:'Local sample', build_order:[{age:1, villager_count:3, time:'0:00',
    notes:['Keep <em>text</em>'], resources:{wood:1,food:2,gold:0,stone:0}}]};
  const extra = {...guide, name:'Restored sample'};
  const backup = JSON.stringify([{...guide, build_order:[{...guide.build_order[0], notes:['Changed']}]}, extra]);
  async function upload(id, contents, ready) {
    const input = get(id);
    const files = new DataTransfer();
    files.items.add(new File([contents], 'sample.json', {type:'application/json'}));
    input.files = files.files;
    input.dispatchEvent(new Event('change', {bubbles:true}));
    const deadline = Date.now() + 5000;
    while (!ready()) {
      ensure(Date.now() < deadline);
      await new Promise(resolve => setTimeout(resolve, 50));
    }
  }
  function verify() {
    ensure(row(guide.name) && row(extra.name) && !get('backup').disabled);
    row(guide.name).closest('button').click();
    ensure(get('notes').textContent.includes('Keep <em>text</em> live edit') && !get('notes').querySelector('em'));
    ensure(performance.getEntriesByType('resource').every(r => r.name.startsWith('file:')));
  }
  ensure(location.protocol === 'file:' && get('title').textContent === 'Scout Rush');
  if (location.hash === '#verify') {
    verify();
    return 'reloaded';
  }
  ensure(!row(guide.name) && !row(extra.name));
  await upload('file', JSON.stringify(guide), () => !!row(guide.name));
  ensure(get('title').textContent === guide.name);
  const temporary = () => get('message').textContent.includes('session only');
  const session = temporary();
  get('plus').click();
  get('compact').click();
  get('panelEdit').click();
  const notes = get('body').querySelector('textarea');
  notes.value += ' live edit';
  notes.dispatchEvent(new Event('input'));
  get('body').querySelector('button.primary').click();
  ensure(!get('dialog').open && get('elapsed').textContent === '00:01' &&
    get('notes').textContent.includes('live edit') && get('restore').offsetWidth > 0);
  get('restore').click();
  const prior = get('message').textContent;
  await upload('backupFile', JSON.stringify([extra, {}]), () => get('message').textContent !== prior);
  ensure(!get('dialog').open && !row(extra.name) && row(guide.name));
  const preview = async () => {
    await upload('backupFile', backup, () => get('dialog').open);
    ensure(get('body').textContent.includes('1 new. 1 matching names skipped') && !row(extra.name));
  };
  await preview();
  get('close').click();
  ensure(!get('dialog').open && !row(extra.name));
  await preview();
  get('body').querySelector('button.primary').click();
  ensure(!get('dialog').open);
  verify();
  if (session || temporary()) {
    ensure(temporary());
    return 'session';
  }
  location.hash = 'verify';
  location.reload();
})().then(result => { if (result) reportRecovery(result); }, () => reportRecovery('fail'));
