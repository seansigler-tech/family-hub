import { S, backend, put, del, saveSettings, member, me, isParent, sortedMembers, setMe, hashPin, unit, notify, COLORS, AVATARS } from './state.js';
import { esc } from './util.js';
import { $, avatar, sheet, closeSheet, confirmSheet, toast, ACT, V, go, chip, requireParent } from './ui.js';
import { CONFIG } from './config.js';
import { showPicker } from './screens.js';

export function renderSettings() {
  const m = me(); const firebase = backend.kind === 'firebase';
  return `<div class="row gap center"><button class="iconbtn" data-act="goHome" aria-label="Back">‹</button><h1>Settings</h1></div>
  <section class="card"><h2>Who's using this phone?</h2>
    <div class="row gap center">${avatar(m, 'lg')}<div class="grow"><b>${esc(m.name)}</b><div class="muted sm">${m.parent ? 'Parent' : 'Kid'}</div></div><button class="btn ghost" data-act="switchMe">Switch</button></div></section>

  <section class="card"><h2>Family members</h2>
    ${sortedMembers().map((x) => `<button class="row-card flat" data-act="editMember" data-id="${x.id}">${avatar(x)}<div class="grow"><b>${esc(x.name)}</b><div class="muted sm">${x.parent ? 'Parent' : 'Kid'}</div></div><span>›</span></button>`).join('')}
    <button class="btn ghost full mt" data-act="addMember">+ Add a person</button>
    <p class="muted sm">Only parents can change this.</p></section>

  <section class="card"><h2>Chore rewards</h2>
    <div class="seg"><button class="${unit() === '$' ? 'on' : ''}" data-act="setUnit" data-u="$">💵 Dollars</button><button class="${unit() !== '$' ? 'on' : ''}" data-act="setUnit" data-u="points">⭐ Points</button></div>
    <p class="muted sm">The assigned person marks a chore done. A parent approves it, then the reward is added to their credits. Parents can pay out or adjust credits from the Chores screen.</p></section>

  <section class="card"><h2>Parent PIN</h2>
    <p class="muted sm">${S.settings.parentPin ? 'A PIN is on. Parents type it to approve chores and pay out.' : 'Optional. Adds a 4-number PIN for approving chores, so kids can’t approve their own.'}</p>
    <div class="row gap"><button class="btn ghost grow" data-act="setPin">${S.settings.parentPin ? 'Change PIN' : 'Set a PIN'}</button>${S.settings.parentPin ? '<button class="btn danger-o" data-act="clearPin">Turn off</button>' : ''}</div></section>

  <section class="card"><h2>Syncing</h2>
    ${firebase ? `<p>${S.status === 'online' ? '🟢 Connected. Everyone’s phones stay in sync.' : S.status === 'offline' ? '🟠 No internet. Changes save here and sync later.' : S.status === 'denied' ? '🔴 The database said no. The rules may need fixing (see setup guide).' : '…'}</p>
      <button class="btn ghost full" data-act="signOutFam">Sign out of family login</button>`
      : `<p>🟡 <b>Practice mode.</b> Everything is saved only on this phone. To share one family hub between all phones, syncing needs to be turned on (see SETUP-FOR-SEAN.md in the project).</p>
      <button class="btn danger-o full" data-act="wipeLocal">Erase practice data</button>`}</section>

  <section class="card"><h2>Put it on the home screen</h2>
    <ol class="steps"><li>Open this page in <b>Safari</b> on iPhone or iPad.</li><li>Tap the <b>Share</b> button (square with an arrow).</li><li>Tap <b>Add to Home Screen</b>, then <b>Add</b>.</li></ol>
    <p class="muted sm">On Android: tap ⋮ then “Install app”.</p></section>

  <section class="card"><h2>Keep a copy</h2>
    <button class="btn ghost full" data-act="backup">⬇︎ Download a backup file</button>
    <p class="muted sm">No ads, no trackers, no outside analytics. Your data lives only in ${firebase ? 'your own family database' : 'this phone'}.</p></section>
  <p class="muted center sm">Family Hub v1</p>`;
}

ACT.goHome = () => go('home');
ACT.switchMe = () => showPicker();
ACT.setUnit = (el) => requireParent(() => {
  if (el.dataset.u === unit()) return;
  confirmSheet('Switch reward type?', 'Existing amounts keep their numbers but are shown the new way (150 = $1.50 or 150 points). Best to pick once and keep it.', 'Switch', () => { saveSettings({ unit: el.dataset.u }); toast('Saved'); }, false);
});
ACT.signOutFam = () => confirmSheet('Sign out?', 'This phone will ask for the family password again.', 'Sign out', async () => { await backend.signOut(); location.reload(); });
ACT.wipeLocal = () => requireParent(() => confirmSheet('Erase everything on this phone?', 'Members, events, chores — all gone. This cannot be undone.', 'Erase it', () => { backend.wipe(); localStorage.removeItem('familyhub.me'); location.reload(); }));
ACT.backup = () => {
  const data = {}; ['members', 'settings', 'events', 'chores', 'completions', 'ledger', 'groceries', 'todos', 'posts', 'messages'].forEach((c) => { data[c] = c === 'settings' ? S.settings : S[c]; });
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  a.download = `family-hub-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
};

function pinSheet() {
  sheet(`<h2>New parent PIN</h2><form id="f" class="form"><label>4 numbers<input name="pin" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required autocomplete="off"></label>
    <div class="row gap"><button type="button" class="btn ghost grow" data-close>Cancel</button><button class="btn grow">Save</button></div></form>`, (el) => {
    $('[data-close]', el).onclick = closeSheet;
    $('#f', el).onsubmit = async (e) => { e.preventDefault(); saveSettings({ parentPin: await hashPin(e.target.pin.value) }); closeSheet(); toast('PIN saved 🔒'); };
  });
}
ACT.setPin = () => requireParent(pinSheet);
ACT.clearPin = () => requireParent(() => { saveSettings({ parentPin: '' }); toast('PIN turned off'); });

ACT.addMember = () => requireParent(() => memberForm(null));
ACT.editMember = (el) => requireParent(() => memberForm(member(el.dataset.id)));
function memberForm(m) {
  const isNew = !m;
  const used = S.members.map((x) => x.color);
  m = m || { name: '', avatar: AVATARS[S.members.length % AVATARS.length], color: COLORS.find((c) => !used.includes(c)) || COLORS[0], parent: false };
  let av = m.avatar, col = m.color;
  const avs = () => AVATARS.map((e) => chip(e, e === av, 'pickAv', `data-e="${e}"`)).join('');
  const cols = () => COLORS.map((c) => `<button type="button" class="swatch ${c === col ? 'on' : ''}" style="background:${c}" data-act="pickCol" data-c="${c}" aria-label="color"></button>`).join('');
  sheet(`<h2>${isNew ? 'Add a person' : 'Edit ' + esc(m.name)}</h2><form id="f" class="form">
    <label>Name<input name="name" required maxlength="20" value="${esc(m.name)}"></label>
    <div class="lbl">Picture</div><div class="chips wrap" id="avs">${avs()}</div>
    <div class="lbl">Their color</div><div class="chips wrap" id="cols">${cols()}</div>
    <label class="cb"><input type="checkbox" name="parent" ${m.parent ? 'checked' : ''}> This person is a parent (can approve chores)</label>
    <div class="row gap">${isNew ? '' : '<button type="button" class="btn danger-o" id="del">Remove</button>'}<button type="button" class="btn ghost grow" data-close>Cancel</button><button class="btn grow">Save</button></div></form>`, (el) => {
    $('[data-close]', el).onclick = closeSheet;
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      if (b.dataset.act === 'pickAv') { av = b.dataset.e; $('#avs', el).innerHTML = avs(); }
      if (b.dataset.act === 'pickCol') { col = b.dataset.c; $('#cols', el).innerHTML = cols(); }
    });
    if (!isNew) $('#del', el).onclick = () => {
      if (S.members.length <= 1 || (m.parent && S.members.filter((x) => x.parent).length <= 1)) { toast('Keep at least one parent'); return; }
      confirmSheet(`Remove ${m.name}?`, 'Their old messages and history stay, but they will show as “Someone”.', 'Remove', () => { del('members', m.id); if (S.meId === m.id) { localStorage.removeItem('familyhub.me'); S.meId = null; } toast('Removed'); });
    };
    $('#f', el).onsubmit = (e) => {
      e.preventDefault(); const f = e.target;
      if (!f.parent.checked && m.parent && S.members.filter((x) => x.parent).length <= 1) { toast('Keep at least one parent'); return; }
      put('members', { ...m, name: f.name.value.trim(), avatar: av, color: col, parent: f.parent.checked, order: m.order ?? S.members.length, createdAt: m.createdAt || Date.now() });
      closeSheet(); toast('Saved');
    };
  });
}
