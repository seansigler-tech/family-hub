import { S, put, del, member, sortedMembers, eventsOn, eventFor, eventEnd, isRangeEvent, notify } from './state.js';
import { esc, ymd, today, parse, addDays, MONTHS, DAYS, niceDate, niceTime, niceRange } from './util.js';
import { $, sheet, closeSheet, confirmSheet, toast, ACT, V, chip, empty } from './ui.js';
import { barColor, whoAvatars } from './view-home.js';

const FAMILY_COLOR = '#9aa3b5';
const visible = (e) => !V.calWho || eventFor(e, V.calWho);
const dotColors = (e) => (e.who && e.who.length ? e.who.map((id) => member(id)?.color || FAMILY_COLOR) : [FAMILY_COLOR]);

export function renderCalendar() {
  if (!V.calSel) V.calSel = today();
  const { calY: y, calM: m } = V;
  const start = new Date(y, m, 1 - new Date(y, m, 1).getDay());
  const t = today();
  let cells = '';
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const ds = ymd(d);
    const dayEvs = eventsOn(ds).filter(visible);
    const colors = [...new Set(dayEvs.flatMap(dotColors))].slice(0, 4);
    const blocked = dayEvs.some(isRangeEvent);
    cells += `<button class="day ${d.getMonth() !== m ? 'out' : ''} ${ds === t ? 'today' : ''} ${ds === V.calSel ? 'sel' : ''} ${blocked ? 'range' : ''}" data-act="calPick" data-date="${ds}">
      <span class="n">${d.getDate()}</span><span class="dots">${colors.map((c) => `<i style="background:${c}"></i>`).join('')}</span></button>`;
  }
  const evs = eventsOn(V.calSel).filter(visible);
  const shown = new Set(evs.map((e) => e.id));
  const upcoming = [];
  for (let i = 1; i <= 30 && upcoming.length < 6; i++) {
    const ds = addDays(V.calSel, i);
    eventsOn(ds).filter(visible).forEach((e) => {
      if (shown.has(e.id)) return;
      shown.add(e.id);
      upcoming.push({ e, ds });
    });
  }
  return `
  <div class="cal-head">
    <button class="iconbtn" data-act="calPrev" aria-label="Previous month">‹</button>
    <h1>${MONTHS[m]} ${y}</h1>
    <button class="iconbtn" data-act="calNext" aria-label="Next month">›</button>
  </div>
  <div class="chips scroll">${chip('Everyone', !V.calWho, 'calWho', 'data-id=""')}${sortedMembers().map((x) => chip(`${esc(x.avatar)} ${esc(x.name)}`, V.calWho === x.id, 'calWho', `data-id="${x.id}"`)).join('')}</div>
  <div class="grid-wrap card flat">
    <div class="dow">${DAYS.map((d) => `<span>${d[0]}</span>`).join('')}</div>
    <div class="grid">${cells}</div>
  </div>
  <div class="row between"><h2>${V.calSel === t ? 'Today' : niceDate(V.calSel)}</h2><button class="btn sm ghost" data-act="calToday">Jump to today</button></div>
  ${evs.length ? evs.map((e) => eventRow(e, V.calSel)).join('') : empty('🌤️', 'Nothing planned this day.')}
  ${upcoming.length ? `<h2 class="mt">Coming up</h2>${upcoming.map(({ e, ds }) => eventRow(e, ds, true)).join('')}` : ''}
  <button class="fab" data-act="addEvent" aria-label="Add event">+</button>`;
}

function eventWhen(e, ds, showDate) {
  if (isRangeEvent(e)) return `${niceRange(e.date, eventEnd(e))} · All day`;
  const time = e.allDay || !e.start ? 'All day' : niceTime(e.start) + (e.end ? ' – ' + niceTime(e.end) : '');
  return `${showDate ? niceDate(ds) + ' · ' : ''}${time}${e.repeat && e.repeat !== 'none' ? ' · 🔁 ' + e.repeat : ''}`;
}

function eventRow(e, ds, showDate) {
  return `<button class="row-card" data-act="editEvent" data-id="${e.id}">
    <span class="bar" style="background:${barColor(e)}"></span>
    <div class="grow"><b>${esc(e.title)}</b>
      <div class="muted sm">${eventWhen(e, ds, showDate)}</div>
      ${e.notes ? `<div class="muted sm clamp">${esc(e.notes)}</div>` : ''}</div>
    <div class="avs">${whoAvatars(e)}</div></button>`;
}

ACT.calPrev = () => { V.calM--; if (V.calM < 0) { V.calM = 11; V.calY--; } V.calSel = ymd(new Date(V.calY, V.calM, 1)); notify(); };
ACT.calNext = () => { V.calM++; if (V.calM > 11) { V.calM = 0; V.calY++; } V.calSel = ymd(new Date(V.calY, V.calM, 1)); notify(); };
ACT.calToday = () => { const n = new Date(); V.calY = n.getFullYear(); V.calM = n.getMonth(); V.calSel = today(); notify(); };
ACT.calPick = (el) => { V.calSel = el.dataset.date; const d = parse(V.calSel); V.calY = d.getFullYear(); V.calM = d.getMonth(); notify(); };
ACT.calWho = (el) => { V.calWho = el.dataset.id; notify(); };
ACT.addEvent = () => eventForm(null, V.calSel || today());
ACT.editEvent = (el) => eventForm(S.events.find((e) => e.id === el.dataset.id), V.calSel);

function eventForm(ev, date) {
  const isNew = !ev;
  ev = ev || { title: '', date, endDate: '', allDay: false, start: '', end: '', who: [], repeat: 'none', notes: '' };
  let who = [...(ev.who || [])];
  const whoChips = () => `${chip('👪 Everyone', !who.length, 'evWho', 'data-id=""')}${sortedMembers().map((x) => chip(`${esc(x.avatar)} ${esc(x.name)}`, who.includes(x.id), 'evWho', `data-id="${x.id}"`)).join('')}`;
  const rangeOn = !!(ev.endDate && ev.endDate > ev.date);
  sheet(`<h2>${isNew ? 'New event' : 'Edit event'}</h2>
  <form id="f" class="form">
    <label>What is it?<input name="title" required maxlength="80" placeholder="Soccer practice" value="${esc(ev.title)}"></label>
    <label class="cb"><input type="checkbox" name="multi" ${rangeOn ? 'checked' : ''}> 📅 Lasts more than one day</label>
    <label>First day<input type="date" name="date" required value="${ev.date}"></label>
    <label id="endrow" ${rangeOn ? '' : 'hidden'}>Last day<input type="date" name="endDate" value="${esc(ev.endDate || ev.date)}"></label>
    <p class="muted sm" id="rangehint" ${rangeOn ? '' : 'hidden'}>Shows on every day from the first day through the last day. Good for a vacation or a blocked-off weekend.</p>
    <label class="cb" id="alldayrow"><input type="checkbox" name="allDay" ${ev.allDay || rangeOn ? 'checked' : ''}> All day</label>
    <div class="row gap" id="times" ${ev.allDay || rangeOn ? 'hidden' : ''}>
      <label class="grow">Starts<input type="time" name="start" value="${ev.start || ''}"></label>
      <label class="grow">Ends<input type="time" name="end" value="${ev.end || ''}"></label>
    </div>
    <div class="lbl">Who is it for?</div>
    <div class="chips wrap" id="whos">${whoChips()}</div>
    <label id="repeatrow" ${rangeOn ? 'hidden' : ''}>Repeat
      <select name="repeat">${[['none', 'Does not repeat'], ['daily', 'Every day'], ['weekly', 'Every week'], ['monthly', 'Every month'], ['yearly', 'Every year (birthdays!)']].map(([v, l]) => `<option value="${v}" ${ev.repeat === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label>Notes (optional)<textarea name="notes" rows="2" maxlength="300">${esc(ev.notes || '')}</textarea></label>
    <div class="row gap">
      ${isNew ? '' : '<button type="button" class="btn danger-o" id="del">Delete</button>'}
      <button type="button" class="btn ghost grow" data-close>Cancel</button>
      <button class="btn grow">Save</button>
    </div>
  </form>`, (el) => {
    $('[data-close]', el).onclick = closeSheet;
    const f = $('#f', el);
    const syncRange = () => {
      const multi = f.multi.checked;
      $('#endrow', el).hidden = !multi;
      $('#rangehint', el).hidden = !multi;
      $('#repeatrow', el).hidden = multi;
      if (multi) { f.allDay.checked = true; if (!f.endDate.value) f.endDate.value = f.date.value; }
      $('#times', el).hidden = f.allDay.checked;
    };
    f.multi.onchange = syncRange;
    f.allDay.onchange = () => { $('#times', el).hidden = f.allDay.checked; };
    f.date.onchange = () => { if (f.multi.checked && (!f.endDate.value || f.endDate.value < f.date.value)) f.endDate.value = f.date.value; };
    $('#whos', el).addEventListener('click', (e) => {
      const b = e.target.closest('[data-act="evWho"]'); if (!b) return;
      const id = b.dataset.id;
      if (!id) who = []; else who = who.includes(id) ? who.filter((x) => x !== id) : [...who, id];
      $('#whos', el).innerHTML = whoChips();
    });
    if (!isNew) $('#del', el).onclick = () => confirmSheet('Delete this event?', isRangeEvent(ev) ? 'This removes it from every day in the range.' : ev.repeat !== 'none' ? 'This removes every repeat of it.' : 'It will disappear for everyone.', 'Delete', () => { del('events', ev.id); toast('Event deleted'); });
    f.onsubmit = (e) => {
      e.preventDefault();
      let start = f.date.value;
      let endDate = f.multi.checked ? (f.endDate.value || start) : '';
      if (endDate && endDate < start) { const swap = start; start = endDate; endDate = swap; }
      if (endDate === start) endDate = '';
      const ranged = !!endDate;
      put('events', {
        ...ev, title: f.title.value.trim(), date: start, endDate,
        allDay: ranged ? true : f.allDay.checked,
        start: ranged || f.allDay.checked ? '' : f.start.value,
        end: ranged || f.allDay.checked ? '' : f.end.value,
        who, repeat: ranged ? 'none' : f.repeat.value, notes: f.notes.value.trim(),
        createdBy: ev.createdBy || S.meId, createdAt: ev.createdAt || Date.now(),
      });
      V.calSel = start; const d = parse(V.calSel); V.calY = d.getFullYear(); V.calM = d.getMonth();
      closeSheet(); toast('Saved! 📅');
    };
  });
}
