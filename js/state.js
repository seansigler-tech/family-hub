// App data + the rules of the app (balances, who sees which chore, etc.)
import { createBackend, COLLECTIONS } from './store.js';
import { uid, today, addDays, dow, parse, ymd } from './util.js';

export const S = {
  members: [], settings: {}, events: [], chores: [], completions: [], ledger: [], groceries: [], todos: [], posts: [],
  meId: localStorage.getItem('familyhub.me') || null,
  loaded: {},       // which collections have had their first real answer
  status: 'local',  // 'local' | 'online' | 'offline' | 'denied'
};
export let backend;
let changeCb = () => {};
let pending = false;
export const notify = () => { if (pending) return; pending = true; requestAnimationFrame(() => { pending = false; changeCb(); }); };

export const COLORS = ['#ff6b6b', '#ff9f43', '#f7c531', '#2ed573', '#1dd1a1', '#37b7ff', '#5b6cff', '#a55eea', '#ff6bcb', '#8d6e63'];
export const AVATARS = ['😀', '😎', '🤩', '🥳', '🦄', '🐱', '🐶', '🦊', '🐼', '🐸', '🦋', '🐢', '🚀', '⚽', '🎸', '🌈', '🍕', '🎨', '👑', '⭐'];

export async function boot(onChange) {
  changeCb = onChange;
  backend = await createBackend();
  const r = await backend.init();
  backend.onStatus((s) => { S.status = s; notify(); });
  return r;
}

let unsubs = [];
export function startSync() {
  stopSync();
  COLLECTIONS.forEach((c) => {
    unsubs.push(backend.subscribe(c, (docs, meta) => {
      if (c === 'settings') S.settings = docs.find((d) => d.id === 'family') || {};
      else S[c] = docs;
      // "loaded" = we heard from the server (or this phone has saved copies)
      if (!meta.fromCache || docs.length) S.loaded[c] = true;
      notify();
    }));
  });
  setTimeout(() => { S.loaded.timeout = true; notify(); }, 6000);
}
export function stopSync() { unsubs.forEach((u) => u()); unsubs = []; S.loaded = {}; }

// ---- saving ----
export function put(col, obj) {
  const id = obj.id || uid();
  const data = { ...obj, id, updatedAt: Date.now() };
  backend.set(col, id, data);
  // local echo so the screen updates instantly
  const arr = col === 'settings' ? null : S[col];
  if (arr) { const i = arr.findIndex((x) => x.id === id); if (i >= 0) arr[i] = { ...arr[i], ...data }; else arr.push(data); notify(); }
  else if (col === 'settings') { S.settings = { ...S.settings, ...data }; notify(); }
  return id;
}
export function del(col, id) {
  backend.remove(col, id);
  S[col] = S[col].filter((x) => x.id !== id);
  notify();
}
export const saveSettings = (patch) => put('settings', { ...S.settings, ...patch, id: 'family' });

// ---- people ----
export const member = (id) => S.members.find((m) => m.id === id);
export const me = () => member(S.meId);
export const isParent = () => !!(me() && me().parent);
export const sortedMembers = () => [...S.members].sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.createdAt ?? 0) - (b.createdAt ?? 0));
export function setMe(id) { S.meId = id; localStorage.setItem('familyhub.me', id); notify(); }

// ---- money ----
export const unit = () => S.settings.unit || 'points';
export function fmt(n) {
  n = n || 0;
  if (unit() === '$') { const neg = n < 0; return (neg ? '-$' : '$') + (Math.abs(n) / 100).toFixed(2); }
  return `${n} ${Math.abs(n) === 1 ? 'pt' : 'pts'}`;
}
export const toUnits = (txt) => { const v = parseFloat(String(txt).replace(/[^0-9.\-]/g, '')); if (isNaN(v)) return 0; return unit() === '$' ? Math.round(v * 100) : Math.round(v); };
export const fromUnits = (n) => (unit() === '$' ? (n / 100).toFixed(2) : String(n));
export const balance = (mid) => S.ledger.filter((l) => l.memberId === mid).reduce((a, l) => a + (l.amount || 0), 0);

// ---- calendar ----
export function eventsOn(d) {
  const dt = parse(d);
  return S.events.filter((e) => {
    if (!e.date || d < e.date) return false;
    const s = parse(e.date);
    switch (e.repeat) {
      case 'daily': return true;
      case 'weekly': return s.getDay() === dt.getDay();
      case 'monthly': return s.getDate() === dt.getDate();
      case 'yearly': return s.getDate() === dt.getDate() && s.getMonth() === dt.getMonth();
      default: return e.date === d;
    }
  }).sort((a, b) => (a.allDay ? '' : a.start || '99').localeCompare(b.allDay ? '' : b.start || '99') || (a.title || '').localeCompare(b.title || ''));
}
export const eventFor = (e, mid) => !e.who || !e.who.length || e.who.includes(mid);

// ---- chores ----
export function choresOn(mid, d) {
  const t = today();
  return S.chores.filter((c) => {
    if (c.memberId !== mid || c.active === false) return false;
    if (c.repeat === 'daily') return !c.date || d >= c.date;
    if (c.repeat === 'weekly') return (c.days || []).includes(dow(d)) && (!c.date || d >= c.date);
    // one-time: on its day; if still not done, it stays on today's list
    const done = completion(c.id, c.date);
    return c.date === d || (d === t && c.date < t && !done);
  }).map((c) => {
    const date = c.repeat === 'once' ? c.date : d;
    return { chore: c, date, comp: completion(c.id, date) };
  });
}
export const completion = (cid, d) => S.completions.find((x) => x.id === `${cid}_${d}`);
export function toggleChore(chore, date) {
  const comp = completion(chore.id, date);
  if (comp) { if (comp.status === 'approved') return false; del('completions', comp.id); return true; }
  put('completions', { id: `${chore.id}_${date}`, choreId: chore.id, memberId: chore.memberId, date, title: chore.title, emoji: chore.emoji || '', amount: chore.amount || 0, status: 'done', doneAt: Date.now() });
  return true;
}
export function approve(comp) {
  put('completions', { ...comp, status: 'approved', approvedBy: S.meId, approvedAt: Date.now() });
  if (comp.amount) put('ledger', { id: 'chore_' + comp.id, memberId: comp.memberId, amount: comp.amount, note: comp.title, date: comp.date, type: 'chore', at: Date.now() });
}
export function unapprove(comp) { put('completions', { ...comp, status: 'done', approvedBy: null }); del('ledger', 'chore_' + comp.id); }
export const pendingApprovals = () => S.completions.filter((c) => c.status === 'done').sort((a, b) => (a.doneAt || 0) - (b.doneAt || 0));

// ---- to-dos ----
export const todoVisibleFor = (t, mid) => !t.forId || t.forId === mid;
export function todoDueBucket(t) {
  if (!t.due) return 'later';
  const d = today();
  return t.due < d ? 'overdue' : t.due === d ? 'today' : 'soon';
}
export const myTodoCount = () => S.todos.filter((t) => !t.done && todoVisibleFor(t, S.meId) && ['overdue', 'today'].includes(todoDueBucket(t))).length;

// ---- parent PIN (a speed bump, not a vault) ----
export async function hashPin(pin) {
  const data = new TextEncoder().encode('familyhub:' + pin);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
