// Family Hub - main entry: starts the backend, picks the screen, draws it.
import { S, backend, boot, startSync, me, isParent, pendingApprovals, myTodoCount, unreadDmCount, notify } from './state.js';
import { $, $$, ACT, V, go, closeSheet } from './ui.js';
import { renderHome } from './view-home.js';
import { renderCalendar } from './view-calendar.js';
import { renderChores } from './view-chores.js';
import { renderLists, addItem } from './view-lists.js';
import { renderBoard, addPost, addDm } from './view-board.js';
import { renderSettings } from './view-settings.js';
import { loadingScreen, loginScreen, errorScreen, setupScreen, doSetup, pickerScreen, pickerOpen, doLogin, snapshotSetup } from './screens.js';

let phase = 'loading'; // loading | login | sync
const app = $('#app');
const drafts = {};

const TABS = [['home', '🏠', 'Home'], ['calendar', '📅', 'Calendar'], ['chores', '⭐', 'Chores'], ['lists', '🛒', 'Lists'], ['board', '💬', 'Board']];
const VIEWS = { home: renderHome, calendar: renderCalendar, chores: renderChores, lists: renderLists, board: renderBoard, settings: renderSettings };

function render() {
  snapshotSetup();
  // remember what someone is typing so a sync update doesn't wipe it
  const ae = document.activeElement;
  const keep = ae && ae.id && app.contains(ae) ? { id: ae.id, s: ae.selectionStart, e: ae.selectionEnd } : null;

  let html;
  if (phase === 'loading') html = loadingScreen();
  else if (phase === 'login') html = loginScreen();
  else if (!S.loaded.members && !S.loaded.timeout) html = loadingScreen('Getting the family…');
  else if (!S.loaded.members) html = errorScreen();
  else if (!S.members.length) html = setupScreen();
  else if (!me() || pickerOpen()) html = pickerScreen(!!me());
  else html = shell();

  if (html === app._last) return;
  app._last = html;
  app.innerHTML = html;
  for (const id in drafts) { const el = document.getElementById(id); if (el && drafts[id] && el.value !== drafts[id]) el.value = drafts[id]; }
  if (keep) { const el = document.getElementById(keep.id); if (el) { el.focus(); try { el.setSelectionRange(keep.s, keep.e); } catch {} } }
}

function shell() {
  const m = me();
  const badge = { chores: isParent() ? pendingApprovals().length : 0, lists: myTodoCount(), board: unreadDmCount() };
  const banner = S.status === 'local' ? '<div class="banner">🟡 Practice mode · saved only on this phone</div>'
    : S.status === 'offline' ? '<div class="banner warn">🟠 Offline · your changes will sync later</div>'
    : S.status === 'denied' ? '<div class="banner bad">🔴 The database said no · see the setup guide</div>'
    : backend.messagesDenied ? '<div class="banner warn">🟠 Direct messages need a one-time database rules update · see the setup guide</div>' : '';
  const view = VIEWS[V.tab] || renderHome;
  return `${banner}
  <header class="top"><div class="brand">🏡 Family Hub</div>
    <button class="me" data-act="switchMe" aria-label="Switch person"><span class="av" style="background:${m.color}">${m.avatar}</span><span>${m.name}</span></button>
    <button class="iconbtn" data-act="goSettings" aria-label="Settings">⚙️</button></header>
  <main class="view tab-${V.tab}">${view()}</main>
  <nav class="tabs">${TABS.map(([k, e, l]) => `<button class="tab ${V.tab === k ? 'on' : ''}" data-act="tab" data-k="${k}"><span class="ti">${e}${badge[k] ? `<i class="badge">${badge[k]}</i>` : ''}</span><span>${l}</span></button>`).join('')}</nav>`;
}
ACT.tab = (el) => go(el.dataset.k);
ACT.goSettings = () => go('settings');

// ---- events ----
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (el && ACT[el.dataset.act]) ACT[el.dataset.act](el, e);
});
document.addEventListener('submit', (e) => {
  const f = e.target.closest('[data-form]'); if (!f) return;
  e.preventDefault();
  const k = f.dataset.form;
  if (k === 'login') doLogin(f);
  if (k === 'setup') doSetup(f);
  if (k === 'addItem') { addItem(f); delete drafts.newitem; }
  if (k === 'post') { addPost(f); delete drafts.newpost; }
  if (k === 'dm') { addDm(f); delete drafts.newdm; }
});
document.addEventListener('input', (e) => { if (['newitem', 'newpost', 'newdm'].includes(e.target.id)) drafts[e.target.id] = e.target.value; });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

// ---- start ----
(async () => {
  render();
  // Register early so the offline copy is saved even on the password screen.
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  try {
    const { needsLogin } = await boot(() => render());
    if (needsLogin) { phase = 'login'; render(); return; }
    phase = 'sync'; startSync(); render();
  } catch (err) {
    console.error(err);
    app.innerHTML = `<div class="splash"><div class="logo">😕</div><h1>Something went wrong</h1><p class="muted">${String(err.message || err)}</p><button class="btn" data-act="reload">Try again</button></div>`;
  }
})();
// refresh "today" things when the app comes back to the front
document.addEventListener('visibilitychange', () => { if (!document.hidden) { app._last = ''; notify(); } });
