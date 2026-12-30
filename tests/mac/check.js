// Optional, local diagnostic. Operate only on this page's copy of the guide.
(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  const panel = get('panel');
  let failed = false;
  function line(label, result, kind = '') {
    const row = document.createElement('li');
    const status = document.createElement('b');
    row.textContent = label;
    status.textContent = result;
    status.className = kind;
    row.append(status);
    get('findings').append(row);
  }
  function test(name, ok) {
    line(name, ok ? 'Passed' : 'Check failed', ok ? '' : 'fail');
    if (!ok) failed = true;
  }
  function storage() {
    const key = 'rts.test.' + crypto.randomUUID();
    if (localStorage.getItem(key) !== null) return false;
    try {
      localStorage.setItem(key, '1');
      return localStorage.getItem(key) === '1';
    } finally {
      localStorage.removeItem(key);
    }
  }
  async function run() {
    get('verdict').textContent = 'Keep this tab in front for a few seconds while the timer runs.';
    test('Guide files and starter builds', typeof get('next').onclick === 'function' &&
      get('library').childElementCount >= 8 && get('resources').childElementCount === 6);
    if (failed) throw Error();
    get('next').click();
    const moved = get('stage').textContent.startsWith('Step 2 of');
    get('previous').click();
    test('Step controls', moved && get('stage').textContent.startsWith('Step 1 of'));
    get('compact').click();
    test('Compact layout', get('restore').offsetWidth > 0 && panel.clientWidth > 0 &&
      panel.scrollWidth <= panel.clientWidth + 1);
    get('restore').click();
    window.scrollTo(0,0);
    const initial = get('elapsed').textContent;
    get('play').click();
    await delay(1900);
    get('play').click();
    const paused = get('elapsed').textContent;
    await delay(1200);
    test('Clock and pause', initial !== paused && paused === get('elapsed').textContent &&
      get('play').getAttribute('aria-label') === 'Start timer');
    get('reset').click();
    let writable = false;
    try { writable = storage(); } catch { /* File storage can be restricted. */ }
    line('Temporary storage check', writable ? 'Writable' : 'Keep file backups', writable ? '' : 'warn');
    get('checkTitle').textContent = failed ? 'Review the results' : 'Core checks passed';
    get('verdict').textContent = failed ? 'Reload in a current Chrome window with this tab in front.' :
      'The guide works in this tab. Keep backups of custom builds, especially when moving folders.';
    get('floating').hidden = failed;
  }
  get('tryPanel').onclick = async () => {
    const button = get('tryPanel');
    const outcome = get('outcome');
    button.disabled = true;
    try {
      // Keep the click's user activation for the browser-owned PiP prompt.
      await get('overlay').onclick();
      const win = window.documentPictureInPicture?.window;
      if (win && panel.ownerDocument === win.document) {
        button.hidden = true;
        outcome.textContent = 'Window opened. Check visibility over the game, then close the panel or use Expand.';
        win.addEventListener('pagehide', () => {
          setTimeout(() => {
            outcome.textContent = panel.parentNode === get('slot') ? 'Window opened and controls returned.' :
              'Controls did not return. Reload this check.';
            button.hidden = false;
          }, 150);
        }, {once:true});
      } else {
        get('restore').click();
        window.scrollTo(0,0);
        outcome.textContent = 'Floating mode was unavailable. Use Compact beside the game or try Chrome.';
      }
    } catch {
      outcome.textContent = 'Window check failed. Try Compact in the guide.';
    } finally {
      button.disabled = false;
    }
  };
  document.addEventListener('keydown', e => {
    if (['ArrowLeft','ArrowRight','t','Escape'].includes(e.key)) e.stopImmediatePropagation();
  }, true);
  run().catch(() => {
    get('checkTitle').textContent = 'Check incomplete';
    get('verdict').textContent = 'Extract all the files together, then open Mac-Check.html in an updated Chrome browser.';
  });
})();
