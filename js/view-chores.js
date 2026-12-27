import { S, put, del, member, me, isParent, sortedMembers, choresOn, toggleChore, canMarkChore, approve, sendBack, unapprove, pendingApprovals, addCreditEntry, fmt, unit, toUnits, fromUnits, balance, notify } from './state.js';
import { esc, today, addDays, niceDate, DAYS, ago } from './util.js';
import { $, avatar, sheet, closeSheet, confirmSheet, toast, ACT, V, chip, empty, requireParent } from './ui.js';

const CHORE_EMOJI = ['🧹', '🍽️', '🛏️', '🗑️', '🐶', '🧺', '🌱', '📚', '🚿', '🧽', '🍳', '🚗', '🪴', '🎒'];
const creditsWord = () => (unit() === '$' ? 'Credits' : 'Points');

export function renderChores() {
  const mine = me();
  if (!V.choreWho || !member(V.choreWho)) V.choreWho = mine.id;
  if (!V.choreDate) V.choreDate = today();
  const who = member(V.choreWho);
  const rows = choresOn(who.id, V.choreDate);
  const pend = pendingApprovals();
  const parent = isParent();
  const t = today();
  const mineBal = balance(mine.id);

  return `
  <h1>⭐ Chores</h1>
  <button class="card credit-hero" data-act="bank" data-id="${mine.id}">
    <div class="muted sm">My ${creditsWord().toLowerCase()}</div>
    <div class="bigmoney ${mineBal < 0 ? 'neg' : ''}">${fmt(mineBal)}</div>
    <div class="muted sm">${parent ? 'Tap to pay out, adjust, or see history' : 'Credits go up after a parent approves a chore'}</div>
  </button>

  ${parent && pend.length ? `<section class="card alert-card"><h2>Waiting for a parent 👀</h2>
    <p class="muted sm">Approve to add the reward to their credits. Send it back if it isn’t done.</p>
    ${pend.map((c) => `<div class="approve-row"><div class="mini-row">${avatar(member(c.memberId), 'sm')}<div class="grow"><b>${esc(c.emoji || '')} ${esc(c.title)}</b><div class="muted sm">${esc(member(c.memberId)?.name || '')} · ${niceDate(c.date)} · ${fmt(c.amount)}</div></div></div>
      <div class="row gap"><button class="btn sm ghost grow" data-act="sendBack" data-id="${c.id}">Not yet</button><button class="btn sm grow" data-act="approve" data-id="${c.id}">✓ Approve</button></div></div>`).join('')}
  </section>` : ''}
  ${!parent && pend.some((c) => c.memberId === mine.id) ? `<section class="card alert-card"><b>⏳ A parent still needs to approve your finished chores.</b><div class="muted sm">Credits are added after they say yes.</div></section>` : ''}

  <div class="chips scroll">${sortedMembers().map((x) => chip(`${esc(x.avatar)} ${esc(x.name)}`, x.id === who.id, 'choreWho', `data-id="${x.id}"`)).join('')}</div>
  <div class="datebar"><button class="iconbtn" data-act="choreDay" data-n="-1">‹</button><b>${niceDate(V.choreDate)}</b><button class="iconbtn" data-act="choreDay" data-n="1">›</button></div>

  ${rows.length ? rows.map(({ chore, date, comp }) => choreRow(chore, date, comp, who)).join('') : empty('🎈', `${who.name} has no chores ${V.choreDate === t ? 'today' : 'this day'}.`)}

  <h2 class="mt">💰 ${creditsWord()}</h2>
  <p class="muted sm">${parent ? 'Tap a person to see history, pay out, or fix their credits.' : 'Tap your name to see your history.'}</p>
  <div class="bank-grid">${sortedMembers().map((x) => `<button class="bank" data-act="bank" data-id="${x.id}">${avatar(x)}<span class="bn">${esc(x.name)}</span><b class="bv ${balance(x.id) < 0 ? 'neg' : ''}">${fmt(balance(x.id))}</b></button>`).join('')}</div>

  <div class="row gap mt">
    <button class="btn ghost grow" data-act="manageChores">⚙️ Manage chores</button>
  </div>`;
}

function choreRow(chore, date, comp, who) {
  const canTick = canMarkChore(chore);
  const status = comp?.status === 'approved' ? '✅ Approved! Credits added' : comp ? '⏳ Waiting for a parent' : canTick ? (chore.memberId === S.meId ? 'Tap the circle when done' : `Mark done for ${who.name}`) : `Only ${who.name} can mark this done`;
  return `<div class="chore ${comp ? comp.status : ''}">
      <button class="check big" data-act="tickChore" data-id="${chore.id}" data-date="${date}" aria-label="Done" ${comp?.status === 'approved' || !canTick ? 'disabled' : ''}>${comp ? '✓' : ''}</button>
      <div class="grow"><b>${esc(chore.emoji || '⭐')} ${esc(chore.title)}</b>
        <div class="muted sm">${status}</div></div>
      <span class="pill">${chore.amount ? '+' + fmt(chore.amount) : ''}</span>
      ${comp?.status === 'approved' && isParent() ? `<button class="iconbtn sm" data-act="unapprove" data-id="${comp.id}" title="Undo approval">↩︎</button>` : ''}
    </div>`;
}

ACT.choreWho = (el) => { V.choreWho = el.dataset.id; notify(); };
ACT.choreDay = (el) => { V.choreDate = addDays(V.choreDate, +el.dataset.n); notify(); };
ACT.tickChore = (el) => {
  const chore = S.chores.find((c) => c.id === el.dataset.id); if (!chore) return;
  if (!canMarkChore(chore)) { toast(`Only ${member(chore.memberId)?.name || 'that person'} can mark this done`); return; }
  const ok = toggleChore(chore, el.dataset.date);
  if (!ok) toast('Already approved 🎉');
  else if (!S.completions.find((c) => c.id === `${chore.id}_${el.dataset.date}`)) toast('Unchecked');
  else toast('Nice job! A parent will check it ⭐');
};
ACT.approve = (el) => requireParent(() => {
  const c = S.completions.find((x) => x.id === el.dataset.id); if (!c) return;
  if (approve(c)) toast(`Approved! +${fmt(c.amount)} 🎉`);
  else toast('Already approved');
});
ACT.sendBack = (el) => requireParent(() => { if (sendBack(el.dataset.id)) toast('Sent back'); });
ACT.unapprove = (el) => requireParent(() => { const c = S.completions.find((x) => x.id === el.dataset.id); if (c && unapprove(c)) toast('Approval undone'); });

// ---- credits history ----
ACT.bank = (el) => {
  const m = member(el.dataset.id);
  const rows = S.ledger.filter((l) => l.memberId === m.id).sort((a, b) => (b.at || 0) - (a.at || 0));
  sheet(`<div class="row gap center">${avatar(m, 'lg')}<div><h2>${esc(m.name)}</h2><div class="bigmoney">${fmt(balance(m.id))}</div><div class="muted sm">${creditsWord()}</div></div></div>
    ${isParent() ? `<div class="row gap mt"><button class="btn grow" data-act="payout" data-id="${m.id}">💵 Pay out</button><button class="btn ghost grow" data-act="adjust" data-id="${m.id}">✏️ Adjust</button></div>
    <button class="btn ghost full mt" data-act="bonus" data-id="${m.id}">🎁 Add credits</button>` : '<p class="muted">Ask a parent to pay out or change credits.</p>'}
    <h3>History</h3>
    ${rows.length ? rows.slice(0, 40).map((l) => `<div class="mini-row"><div class="grow"><b>${esc(l.note || ledgerLabel(l))}</b><div class="muted sm">${ledgerLabel(l)} · ${ago(l.at || 0)}</div></div><b class="${l.amount < 0 ? 'neg' : 'pos'}">${l.amount > 0 ? '+' : ''}${fmt(l.amount)}</b></div>`).join('') : '<p class="muted">Nothing yet. Finish a chore to start!</p>'}
    <button class="btn ghost full mt" data-close>Close</button>`, (s) => { $('[data-close]', s).onclick = closeSheet; });
};
function ledgerLabel(l) {
  if (l.type === 'payout') return 'Paid out';
  if (l.type === 'bonus') return 'Added credits';
  if (l.type === 'adjust') return 'Adjusted';
  return 'Chore';
}
function moneyForm(title, label, memberId, sign, type) {
  const m = member(memberId);
  sheet(`<h2>${title}</h2><form id="f" class="form">
    <label>How much?<input name="amt" inputmode="decimal" required placeholder="${unit() === '$' ? '5.00' : '10'}"></label>
    <label>Note (optional)<input name="note" maxlength="60" placeholder="${label}"></label>
    <div class="row gap"><button type="button" class="btn ghost grow" data-close>Cancel</button><button class="btn grow">Save</button></div></form>`, (el) => {
    $('[data-close]', el).onclick = closeSheet;
    $('#f', el).onsubmit = (e) => {
      e.preventDefault();
      requireParent(() => {
        const f = e.target;
        const amt = Math.abs(toUnits(f.amt.value)); if (!amt) return;
        addCreditEntry({ memberId, amount: sign * amt, note: f.note.value.trim() || label, type });
        closeSheet(); toast(type === 'payout' ? `Paid ${m.name} ${fmt(amt)} 💵` : 'Credits updated 🎁');
      });
    };
  });
}
function adjustForm(memberId) {
  const m = member(memberId);
  let sign = 1;
  sheet(`<h2>Adjust ${esc(m.name)}’s credits</h2><form id="f" class="form">
    <div class="seg" id="adjseg"><button type="button" class="on" data-sign="1">Add</button><button type="button" data-sign="-1">Subtract</button></div>
    <label>How much?<input name="amt" inputmode="decimal" required placeholder="${unit() === '$' ? '5.00' : '10'}"></label>
    <label>Note (optional)<input name="note" maxlength="60" placeholder="Correction, chore paid in cash…"></label>
    <div class="row gap"><button type="button" class="btn ghost grow" data-close>Cancel</button><button class="btn grow">Save</button></div></form>`, (el) => {
    $('[data-close]', el).onclick = closeSheet;
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sign]'); if (!b) return;
      sign = +b.dataset.sign;
      [...el.querySelectorAll('#adjseg button')].forEach((x) => x.classList.toggle('on', x === b));
    });
    $('#f', el).onsubmit = (e) => {
      e.preventDefault();
      requireParent(() => {
        const f = e.target;
        const amt = Math.abs(toUnits(f.amt.value)); if (!amt) return;
        addCreditEntry({ memberId, amount: sign * amt, note: f.note.value.trim() || (sign > 0 ? 'Added credits' : 'Subtracted credits'), type: 'adjust' });
        closeSheet(); toast('Credits updated');
      });
    };
  });
}
ACT.payout = (el) => requireParent(() => moneyForm('Pay out', 'Paid out', el.dataset.id, -1, 'payout'));
ACT.bonus = (el) => requireParent(() => moneyForm('Add credits', 'Bonus', el.dataset.id, 1, 'bonus'));
ACT.adjust = (el) => requireParent(() => adjustForm(el.dataset.id));

// ---- manage chores ----
ACT.manageChores = () => requireParent(manageList);
function repeatLabel(c) { return c.repeat === 'daily' ? 'Every day' : c.repeat === 'weekly' ? (c.days || []).map((d) => DAYS[d]).join(', ') : 'Once · ' + niceDate(c.date); }
function manageList() {
  const list = [...S.chores].sort((a, b) => (member(a.memberId)?.name || '').localeCompare(member(b.memberId)?.name || '') || a.title.localeCompare(b.title));
  sheet(`<h2>Manage chores</h2>
    ${list.length ? list.map((c) => `<button class="row-card" data-act="editChore" data-id="${c.id}">${avatar(member(c.memberId), 'sm')}<div class="grow"><b>${esc(c.emoji || '')} ${esc(c.title)}</b><div class="muted sm">${esc(member(c.memberId)?.name || '?')} · ${repeatLabel(c)} · ${fmt(c.amount)}</div></div><span>›</span></button>`).join('') : empty('🧹', 'No chores yet. Add the first one!')}
    <div class="row gap mt"><button class="btn ghost grow" data-close>Close</button><button class="btn grow" data-act="addChore">+ New chore</button></div>`, (el) => { $('[data-close]', el).onclick = closeSheet; });
}
ACT.addChore = () => choreForm(null);
ACT.editChore = (el) => choreForm(S.chores.find((c) => c.id === el.dataset.id));
function choreForm(c) {
  const isNew = !c;
  c = c || { title: '', memberId: V.choreWho || S.meId, amount: 0, repeat: 'daily', days: [1, 2, 3, 4, 5], date: today(), emoji: '🧹' };
  let days = [...(c.days || [])]; let emoji = c.emoji || '🧹'; let who = c.memberId;
  sheet(`<h2>${isNew ? 'New chore' : 'Edit chore'}</h2><form id="f" class="form">
    <label>Chore<input name="title" required maxlength="60" placeholder="Feed the dog" value="${esc(c.title)}"></label>
    <div class="lbl">Pick a picture</div><div class="chips wrap" id="emo">${CHORE_EMOJI.map((e) => chip(e, e === emoji, 'pickEmoji', `data-e="${e}"`)).join('')}</div>
    <div class="lbl">Who does it?</div><div class="chips wrap" id="who">${sortedMembers().map((x) => chip(`${esc(x.avatar)} ${esc(x.name)}`, x.id === who, 'pickWho', `data-id="${x.id}"`)).join('')}</div>
    <label>Reward (${unit() === '$' ? 'dollars' : 'points'})<input name="amount" inputmode="decimal" placeholder="0" value="${c.amount ? fromUnits(c.amount) : ''}"></label>
    <label>How often?<select name="repeat"><option value="daily">Every day</option><option value="weekly">Certain days of the week</option><option value="once">Just one time</option></select></label>
    <div id="daysrow" class="chips wrap"></div>
    <label id="daterow">Day<input type="date" name="date" value="${c.date || today()}"></label>
    <div class="row gap">${isNew ? '' : '<button type="button" class="btn danger-o" id="del">Delete</button>'}<button type="button" class="btn ghost grow" data-close>Cancel</button><button class="btn grow">Save</button></div></form>`, (el) => {
    const f = $('#f', el);
    f.repeat.value = c.repeat;
    const dr = () => { $('#daysrow', el).innerHTML = DAYS.map((d, i) => chip(d, days.includes(i), 'pickDay', `data-i="${i}"`)).join(''); };
    const sync = () => { $('#daysrow', el).hidden = f.repeat.value !== 'weekly'; $('#daterow', el).hidden = f.repeat.value !== 'once'; $('#daterow', el).firstChild.textContent = 'Day'; };
    dr(); sync(); f.repeat.onchange = sync;
    $('[data-close]', el).onclick = closeSheet;
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      if (b.dataset.act === 'pickEmoji') { emoji = b.dataset.e; $('#emo', el).innerHTML = CHORE_EMOJI.map((x) => chip(x, x === emoji, 'pickEmoji', `data-e="${x}"`)).join(''); }
      if (b.dataset.act === 'pickWho') { who = b.dataset.id; $('#who', el).innerHTML = sortedMembers().map((x) => chip(`${esc(x.avatar)} ${esc(x.name)}`, x.id === who, 'pickWho', `data-id="${x.id}"`)).join(''); }
      if (b.dataset.act === 'pickDay') { const i = +b.dataset.i; days = days.includes(i) ? days.filter((x) => x !== i) : [...days, i]; dr(); }
    });
    if (!isNew) $('#del', el).onclick = () => confirmSheet('Delete this chore?', 'Past approvals and money stay in the history.', 'Delete', () => { del('chores', c.id); toast('Chore deleted'); manageList(); });
    f.onsubmit = (e) => {
      e.preventDefault();
      if (f.repeat.value === 'weekly' && !days.length) { toast('Pick at least one day'); return; }
      put('chores', { ...c, title: f.title.value.trim(), emoji, memberId: who, amount: toUnits(f.amount.value), repeat: f.repeat.value, days: f.repeat.value === 'weekly' ? days : [], date: f.repeat.value === 'once' ? f.date.value : (c.date || today()), active: true, createdAt: c.createdAt || Date.now() });
      toast('Chore saved ⭐'); manageList();
    };
  });
}
