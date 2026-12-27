import { S, me, member, isParent, eventsOn, eventFor, isRangeEvent, eventEnd, choresOn, pendingApprovals, todoVisibleFor, todoDueBucket, fmt, balance, unreadDmCount, myMessages } from './state.js';
import { esc, today, niceDate, niceTime, niceRange, ago, DAYS_LONG, MONTHS, parse } from './util.js';
import { avatar, familyAvatar, ACT, V, go } from './ui.js';

const greetings = ['Hi', 'Hey', 'Hello'];
export function renderHome() {
  const m = me(); const t = today(); const d = parse(t);
  const evs = eventsOn(t);
  const chores = choresOn(m.id, t);
  const doneC = chores.filter((c) => c.comp).length;
  const todos = S.todos.filter((x) => !x.done && todoVisibleFor(x, m.id) && ['overdue', 'today'].includes(todoDueBucket(x)));
  const pend = pendingApprovals();
  const post = [...S.posts].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.createdAt - a.createdAt)[0];
  const unread = unreadDmCount();
  const lastDm = [...myMessages()].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))[0];
  const shop = S.groceries.filter((g) => !g.done).length;
  const pct = chores.length ? Math.round((doneC / chores.length) * 100) : 0;

  return `
  <div class="hello">
    <div><h1>${greetings[d.getDate() % 3]}, ${esc(m.name)}! 👋</h1>
    <p class="muted">${DAYS_LONG[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}</p></div>
  </div>

  ${isParent() && pend.length ? `<button class="card alert" data-act="goChores"><b>✅ ${pend.length} chore${pend.length > 1 ? 's' : ''} waiting for you to approve</b><span class="muted">Tap to look</span></button>` : ''}

  <section class="card" data-act="goCal">
    <h2>📅 Today</h2>
    ${evs.length ? evs.map((e) => `<div class="mini-row"><span class="bar" style="background:${barColor(e)}"></span><div class="grow"><b>${esc(e.title)}</b><div class="muted sm">${isRangeEvent(e) ? niceRange(e.date, eventEnd(e)) : (e.allDay || !e.start ? 'All day' : niceTime(e.start))}</div></div><div class="avs">${whoAvatars(e)}</div></div>`).join('')
      : `<p class="muted">Nothing on the calendar today. Free day! 🎉</p>`}
  </section>

  <section class="card" data-act="goChores">
    <h2>⭐ My chores</h2>
    ${chores.length ? `<div class="progress"><i style="width:${pct}%"></i></div><p><b>${doneC} of ${chores.length}</b> done today</p>` : `<p class="muted">No chores today. Nice!</p>`}
    <p class="muted sm">My ${S.settings.unit === '$' ? 'credits' : 'points'}: <b>${fmt(balance(m.id))}</b></p>
  </section>

  <section class="card" data-act="goTodos">
    <h2>📝 To-dos due</h2>
    ${todos.length ? todos.slice(0, 4).map((x) => `<div class="mini-row"><span class="dotbig ${todoDueBucket(x)}"></span><div class="grow">${esc(x.text)}</div><span class="muted sm">${x.due === t ? 'Today' : niceDate(x.due)}</span></div>`).join('') + (todos.length > 4 ? `<p class="muted sm">+${todos.length - 4} more</p>` : '')
      : `<p class="muted">Nothing due. You're all caught up! 👏</p>`}
  </section>

  <section class="card" data-act="goBoard">
    <h2>💬 Family board</h2>
    ${post ? `<div class="mini-row">${avatar(member(post.authorId))}<div class="grow"><b>${esc(member(post.authorId)?.name || 'Someone')}</b> <span class="muted sm">${ago(post.createdAt)}</span><div class="clamp">${esc(post.text)}</div></div></div>` : `<p class="muted">No messages yet. Say hi!</p>`}
  </section>

  <section class="card" data-act="goDms">
    <h2>✉️ Messages${unread ? ` · ${unread} new` : ''}</h2>
    ${lastDm ? `<div class="mini-row">${avatar(member(lastDm.fromId === m.id ? lastDm.toId : lastDm.fromId))}<div class="grow"><b>${esc(member(lastDm.fromId === m.id ? lastDm.toId : lastDm.fromId)?.name || 'Someone')}</b> <span class="muted sm">${ago(lastDm.createdAt)}</span><div class="clamp">${esc(lastDm.text)}</div></div></div>` : `<p class="muted">Send a private note to one person.</p>`}
  </section>

  <section class="card" data-act="goGroceries">
    <h2>🛒 Shopping list</h2>
    <p>${shop ? `<b>${shop}</b> thing${shop > 1 ? 's' : ''} to get` : '<span class="muted">The list is empty.</span>'}</p>
  </section>`;
}

export const barColor = (e) => (e.who && e.who.length ? member(e.who[0])?.color || '#9aa3b5' : '#9aa3b5');
export const whoAvatars = (e) => (e.who && e.who.length ? e.who.map((id) => avatar(member(id), 'sm')).join('') : familyAvatar('sm'));

ACT.goCal = () => go('calendar');
ACT.goChores = (el, ev) => { ev.stopPropagation(); go('chores'); };
ACT.goTodos = () => { V.listTab = 'todos'; go('lists'); };
ACT.goGroceries = () => { V.listTab = 'groceries'; go('lists'); };
ACT.goBoard = () => go('board');
ACT.goDms = () => { V.boardTab = 'dms'; V.dmWith = null; go('board'); };
