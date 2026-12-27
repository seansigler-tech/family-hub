// Full-screen moments: loading, family login, first-time setup, "who are you?" picker.
import { S, backend, put, saveSettings, setMe, sortedMembers, COLORS, AVATARS, notify, stopSync } from './state.js';
import { esc, uid } from './util.js';
import { $, $$, avatar, toast, ACT, V } from './ui.js';

export const loadingScreen = (msg = 'Loading…') => `<div class="splash"><div class="logo">🏡</div><h1>Family Hub</h1><p class="muted">${esc(msg)}</p></div>`;

export const loginScreen = (err = '') => `<div class="splash"><div class="logo">🏡</div><h1>Family Hub</h1>
  <p class="muted">Type the family password. You only do this once on each phone.</p>
  <form class="form center-form" data-form="login">
    <input type="password" id="famPass" name="pw" placeholder="Family password" autocomplete="current-password" required>
    <button class="btn full">Open Family Hub</button>
    <p class="err" id="loginErr">${esc(err)}</p></form></div>`;

export const errorScreen = () => `<div class="splash"><div class="logo">📡</div><h1>Can’t reach the family hub</h1>
  <p class="muted">Check the internet and try again. If this is a brand-new phone, it needs internet the first time.</p>
  <button class="btn" data-act="reload">Try again</button></div>`;
ACT.reload = () => location.reload();

export async function doLogin(form) {
  const err = $('#loginErr'); err.textContent = '';
  const btn = $('button', form); btn.disabled = true; btn.textContent = 'Checking…';
  try { await backend.signIn(form.pw.value); location.reload(); }
  catch (e) { err.textContent = e.message; btn.disabled = false; btn.textContent = 'Open Family Hub'; }
}

// ---- first-time setup ----
let setupRows = [{ name: '', parent: true }, { name: '', parent: true }, { name: '', parent: false }, { name: '', parent: false }];
export function setupScreen() {
  return `<div class="splash left"><div class="logo">👋</div><h1>Welcome!</h1>
  <p class="muted">Who is in your family? Type first names only. You can change this any time in Settings.</p>
  <form class="form" data-form="setup">
    ${setupRows.map((r, i) => `<div class="setup-row"><span class="av" style="background:${COLORS[i % COLORS.length]}">${AVATARS[i]}</span>
      <input name="n${i}" placeholder="${i < 2 ? 'Parent name' : 'Kid name'}" maxlength="20" value="${esc(r.name)}" autocomplete="off">
      <label class="cb sm"><input type="checkbox" name="p${i}" ${r.parent ? 'checked' : ''}> Parent</label></div>`).join('')}
    <button type="button" class="btn ghost" data-act="setupAdd">+ Add another person</button>
    <div class="lbl">How should chores pay?</div>
    <div class="seg" id="unitseg"><button type="button" class="on" data-act="setupUnit" data-u="points">⭐ Points</button><button type="button" data-act="setupUnit" data-u="$">💵 Dollars</button></div>
    <button class="btn full">Start!</button><p class="err" id="setupErr"></p></form></div>`;
}
ACT.setupAdd = (el) => { readSetup(el.closest('form')); setupRows.push({ name: '', parent: false }); notify(); };
ACT.setupUnit = (el) => { $$('#unitseg button').forEach((b) => b.classList.toggle('on', b === el)); };
function readSetup(f) { setupRows = setupRows.map((r, i) => ({ name: f['n' + i].value, parent: f['p' + i].checked })); }
export function doSetup(f) {
  readSetup(f);
  const rows = setupRows.map((r, i) => ({ ...r, i })).filter((r) => r.name.trim());
  if (!rows.length) { $('#setupErr').textContent = 'Add at least one name.'; return; }
  if (!rows.some((r) => r.parent)) { $('#setupErr').textContent = 'Pick at least one parent.'; return; }
  rows.forEach((r, k) => put('members', { id: 'm_' + uid(), name: r.name.trim(), parent: r.parent, color: COLORS[r.i % COLORS.length], avatar: AVATARS[r.i % AVATARS.length], order: k, createdAt: Date.now() + k }));
  saveSettings({ unit: $('#unitseg .on').dataset.u, setupDone: true });
}

// ---- who are you? ----
export function pickerScreen(canClose) {
  return `<div class="splash"><h1>Who's this?</h1><p class="muted">Tap your picture.</p>
    <div class="picker">${sortedMembers().map((m) => `<button class="pick" data-act="pickMe" data-id="${m.id}">${avatar(m, 'xl')}<b>${esc(m.name)}</b></button>`).join('')}</div>
    ${canClose ? '<button class="btn ghost" data-act="pickClose">Cancel</button>' : ''}</div>`;
}
let forcePicker = false;
export const pickerOpen = () => forcePicker;
export function showPicker() { forcePicker = true; notify(); }
ACT.pickMe = (el) => { forcePicker = false; V.choreWho = null; V.calWho = ''; V.boardTab = 'family'; V.dmWith = null; V.tab = 'home'; setMe(el.dataset.id); };
ACT.pickClose = () => { forcePicker = false; notify(); };
export const snapshotSetup = () => { const f = $('[data-form="setup"]'); if (f) readSetup(f); };
