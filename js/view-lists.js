import { S, put, del, member, me, sortedMembers, todoVisibleFor, todoDueBucket, notify } from './state.js';
import { esc, today, niceDate, uid } from './util.js';
import { $, avatar, familyAvatar, sheet, closeSheet, confirmSheet, toast, ACT, V, chip, empty } from './ui.js';

export function renderLists() {
  const tabs = [['groceries', '🛒 Groceries'], ['shopping', '🛍️ Other stuff'], ['todos', '📝 To-dos']];
  return `<div class="seg">${tabs.map(([k, l]) => `<button class="${V.listTab === k ? 'on' : ''}" data-act="listTab" data-k="${k}">${l}</button>`).join('')}</div>
  ${V.listTab === 'todos' ? renderTodos() : renderShop(V.listTab)}`;
}
ACT.listTab = (el) => { V.listTab = el.dataset.k; notify(); };

// ---------- shopping ----------
function renderShop(list) {
  const items = S.groceries.filter((g) => (g.list || 'groceries') === list).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  const open = items.filter((g) => !g.done); const done = items.filter((g) => g.done);
  const row = (g) => `<div class="item ${g.done ? 'done' : ''}"><button class="check" data-act="tickItem" data-id="${g.id}" aria-label="Got it">${g.done ? '✓' : ''}</button>
    <span class="grow">${esc(g.text)}</span>${avatar(member(g.addedBy), 'xs')}<button class="iconbtn sm x" data-act="delItem" data-id="${g.id}" aria-label="Remove">✕</button></div>`;
  return `<form class="addbar" data-form="addItem"><input id="newitem" autocomplete="off" maxlength="60" placeholder="${list === 'groceries' ? 'Add milk, eggs…' : 'Add something to get…'}"><button class="btn">Add</button></form>
    ${open.length ? open.map(row).join('') : empty(list === 'groceries' ? '🥑' : '🛍️', 'Nothing on the list. Type above to add!')}
    ${done.length ? `<div class="row between mt"><h3>Got it ✓ (${done.length})</h3><button class="btn sm ghost" data-act="clearDone">Clear these</button></div>${done.map(row).join('')}` : ''}`;
}
ACT.tickItem = (el) => { const g = S.groceries.find((x) => x.id === el.dataset.id); if (g) put('groceries', { ...g, done: !g.done, doneBy: S.meId }); };
ACT.delItem = (el) => del('groceries', el.dataset.id);
ACT.clearDone = () => S.groceries.filter((g) => g.done && (g.list || 'groceries') === V.listTab).forEach((g) => del('groceries', g.id));
export function addItem(form) {
  const input = form.querySelector('input'); const text = input.value.trim(); if (!text) return;
  put('groceries', { text, list: V.listTab, done: false, addedBy: S.meId, createdAt: Date.now() });
  input.value = ''; input.focus();
}

// ---------- todos ----------
function renderTodos() {
  const mid = S.meId;
  const filt = (t) => (V.todoWho === 'mine' ? t.forId === mid : V.todoWho === 'family' ? !t.forId : true);
  const all = S.todos.filter(filt);
  const open = all.filter((t) => !t.done);
  const groups = [['overdue', '😬 Late'], ['today', '📌 Today'], ['soon', '🗓️ Coming up'], ['later', '🌀 Whenever']];
  const done = all.filter((t) => t.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0)).slice(0, 8);
  const row = (t) => { const who = t.forId ? member(t.forId) : null;
    return `<div class="item ${t.done ? 'done' : ''}"><button class="check" data-act="tickTodo" data-id="${t.id}" aria-label="Done">${t.done ? '✓' : ''}</button>
    <button class="grow linky" data-act="editTodo" data-id="${t.id}"><span>${esc(t.text)}</span>${t.due ? `<div class="sm ${!t.done ? todoDueBucket(t) : ''} duetxt">⏰ ${niceDate(t.due)}</div>` : ''}</button>${who ? avatar(who, 'xs') : familyAvatar('xs')}</div>`; };
  return `<div class="chips">${chip('Mine', V.todoWho === 'mine', 'todoWho', 'data-k="mine"')}${chip('👪 Family', V.todoWho === 'family', 'todoWho', 'data-k="family"')}${chip('Everyone', V.todoWho === 'all', 'todoWho', 'data-k="all"')}</div>
  ${groups.map(([k, label]) => { const g = open.filter((t) => todoDueBucket(t) === k).sort((a, b) => (a.due || '9').localeCompare(b.due || '9')); return g.length ? `<h3>${label}</h3>${g.map(row).join('')}` : ''; }).join('')}
  ${open.length ? '' : empty('🎉', 'No to-dos here. Enjoy!')}
  ${done.length ? `<h3 class="mt">Done ✓</h3>${done.map(row).join('')}` : ''}
  <button class="fab" data-act="addTodo" aria-label="Add to-do">+</button>`;
}
ACT.todoWho = (el) => { V.todoWho = el.dataset.k; notify(); };
ACT.tickTodo = (el) => { const t = S.todos.find((x) => x.id === el.dataset.id); if (t) { put('todos', { ...t, done: !t.done, doneAt: t.done ? null : Date.now(), doneBy: S.meId }); if (!t.done) toast('Done! ✓'); } };
ACT.addTodo = () => todoForm(null);
ACT.editTodo = (el) => todoForm(S.todos.find((t) => t.id === el.dataset.id));
function todoForm(t) {
  const isNew = !t;
  t = t || { text: '', forId: V.todoWho === 'family' ? '' : S.meId, due: '' };
  let forId = t.forId || '';
  const whoChips = () => `${chip('👪 Family', !forId, 'tdWho', 'data-id=""')}${sortedMembers().map((x) => chip(`${esc(x.avatar)} ${esc(x.name)}`, forId === x.id, 'tdWho', `data-id="${x.id}"`)).join('')}`;
  sheet(`<h2>${isNew ? 'New to-do' : 'Edit to-do'}</h2><form id="f" class="form">
    <label>What needs doing?<input name="text" required maxlength="100" placeholder="Bring permission slip" value="${esc(t.text)}"></label>
    <div class="lbl">Who is it for?</div><div class="chips wrap" id="whos">${whoChips()}</div>
    <label>Due day (optional)<input type="date" name="due" value="${t.due || ''}"></label>
    <p class="muted sm">It will show on the Home screen when it is due or late.</p>
    <div class="row gap">${isNew ? '' : '<button type="button" class="btn danger-o" id="del">Delete</button>'}<button type="button" class="btn ghost grow" data-close>Cancel</button><button class="btn grow">Save</button></div></form>`, (el) => {
    $('[data-close]', el).onclick = closeSheet;
    $('#whos', el).addEventListener('click', (e) => { const b = e.target.closest('[data-act="tdWho"]'); if (!b) return; forId = b.dataset.id; $('#whos', el).innerHTML = whoChips(); });
    if (!isNew) $('#del', el).onclick = () => { del('todos', t.id); closeSheet(); toast('Deleted'); };
    $('#f', el).onsubmit = (e) => { e.preventDefault(); const f = e.target;
      put('todos', { ...t, text: f.text.value.trim(), forId, due: f.due.value, done: !!t.done, createdBy: t.createdBy || S.meId, createdAt: t.createdAt || Date.now() });
      closeSheet(); toast('Saved ✓'); };
  });
}
