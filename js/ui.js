// Shared UI bits: pop-up sheets, toasts, avatars, PIN prompt.
import { esc } from './util.js';
import { S, member, me, isParent, hashPin, notify } from './state.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function avatar(m, size = '') {
  if (!m) return `<span class="av ${size}" style="background:#cfd3dc">👪</span>`;
  return `<span class="av ${size}" style="background:${esc(m.color)}">${esc(m.avatar || '🙂')}</span>`;
}
export const familyAvatar = (size = '') => `<span class="av ${size}" style="background:#9aa3b5">👪</span>`;

// ---- bottom sheet ----
export function sheet(html, mount) {
  closeSheet();
  const el = document.createElement('div');
  el.className = 'sheet-wrap'; el.id = 'sheet';
  el.innerHTML = `<div class="sheet-bg"></div><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
  document.body.appendChild(el);
  document.body.classList.add('noscroll');
  $('.sheet-bg', el).addEventListener('click', closeSheet);
  requestAnimationFrame(() => el.classList.add('open'));
  if (mount) mount(el);
  return el;
}
export function closeSheet() {
  const el = $('#sheet'); if (!el) return;
  el.remove(); document.body.classList.remove('noscroll');
}

let toastT;
export function toast(msg) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2400);
}

export function confirmSheet(title, text, yesLabel, onYes, danger = true) {
  sheet(`<h2>${esc(title)}</h2><p class="muted">${esc(text)}</p>
    <div class="row gap"><button class="btn ghost grow" data-close>Never mind</button><button class="btn ${danger ? 'danger' : ''} grow" id="yes">${esc(yesLabel)}</button></div>`,
  (el) => {
    $('[data-close]', el).onclick = closeSheet;
    $('#yes', el).onclick = () => { closeSheet(); onYes(); };
  });
}

// Parent-only actions. If a PIN is set, ask for it (remembered for 5 minutes).
let unlockedUntil = 0;
export function requireParent(action) {
  if (!isParent()) { toast('Ask a parent for this one 🙂'); return; }
  const hash = S.settings.parentPin;
  if (!hash || Date.now() < unlockedUntil) { action(); return; }
  let entered = '';
  sheet(`<h2>Parent PIN</h2><p class="muted">Type the 4-number PIN.</p>
    <div class="pin-dots" id="dots"><i></i><i></i><i></i><i></i></div>
    <div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map((k) => `<button class="key" data-k="${k}" ${k === '' ? 'disabled' : ''}>${k}</button>`).join('')}</div>
    <p class="err" id="perr"></p>`, (el) => {
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-k]'); if (!b) return;
      const k = b.dataset.k;
      if (k === '⌫') entered = entered.slice(0, -1); else if (entered.length < 4) entered += k;
      $$('#dots i', el).forEach((d, i) => d.classList.toggle('on', i < entered.length));
      if (entered.length === 4) {
        if ((await hashPin(entered)) === hash) { unlockedUntil = Date.now() + 5 * 60 * 1000; closeSheet(); action(); }
        else { entered = ''; $$('#dots i', el).forEach((d) => d.classList.remove('on')); $('#perr', el).textContent = "That's not it. Try again."; }
      }
    });
  });
}

// ---- view state + click-action registry ----
export const V = {
  tab: 'home',
  calY: new Date().getFullYear(), calM: new Date().getMonth(), calSel: null, calWho: '',
  choreWho: null, choreDate: null,
  listTab: 'groceries', todoWho: 'mine',
  boardTab: 'family', dmWith: null,
};
export const ACT = {};
export const go = (tab) => { V.tab = tab; closeSheet(); window.scrollTo(0, 0); notify(); };
export const chip = (label, on, act, data = '') => `<button class="chip ${on ? 'on' : ''}" data-act="${act}" ${data}>${label}</button>`;
export const empty = (emoji, text) => `<div class="empty"><div class="big">${emoji}</div><p>${esc(text)}</p></div>`;
