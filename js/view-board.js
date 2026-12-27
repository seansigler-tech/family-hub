import { S, put, del, member, me, isParent, sortedMembers, threadMessages, unreadFrom, markThreadRead, notify } from './state.js';
import { esc, ago } from './util.js';
import { $, avatar, sheet, closeSheet, confirmSheet, toast, ACT, V, empty } from './ui.js';

const REACTS = ['👍', '❤️', '😂', '🎉'];
let draftPin = false;

export function renderBoard() {
  if (!V.boardTab) V.boardTab = 'family';
  if (V.boardTab === 'dms' && V.dmWith) markThreadRead(V.dmWith);
  const unread = sortedMembers().filter((m) => m.id !== S.meId).reduce((n, m) => n + unreadFrom(m.id), 0);
  const tabs = `<div class="seg"><button class="${V.boardTab === 'family' ? 'on' : ''}" data-act="boardTab" data-k="family">👪 Family board</button><button class="${V.boardTab === 'dms' ? 'on' : ''}" data-act="boardTab" data-k="dms">✉️ Messages${unread ? ` (${unread})` : ''}</button></div>`;
  if (V.boardTab === 'dms') return tabs + (V.dmWith ? renderThread(V.dmWith) : renderInbox());
  return tabs + renderFamily();
}

function renderFamily() {
  const posts = [...S.posts].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.createdAt - a.createdAt);
  return `<h1>💬 Family board</h1>
  <form class="compose card" data-form="post">
    <textarea id="newpost" rows="2" maxlength="600" placeholder="Write a message or note for the family…"></textarea>
    <div class="row between">
      <label class="cb sm"><input type="checkbox" id="pinbox" ${draftPin ? 'checked' : ''}> 📌 Pin it (for notes to keep)</label>
      <button class="btn">Post</button>
    </div>
  </form>
  ${posts.length ? posts.map(postCard).join('') : empty('💌', 'No messages yet. Be the first to post!')}`;
}

function renderInbox() {
  const others = sortedMembers().filter((m) => m.id !== S.meId);
  return `<h1>✉️ Messages</h1>
  <p class="muted sm">Send a note to one person. Only the two of you see it in the app.</p>
  ${others.length ? others.map((m) => {
    const thread = threadMessages(S.meId, m.id);
    const last = thread[thread.length - 1];
    const n = unreadFrom(m.id);
    return `<button class="row-card" data-act="openDm" data-id="${m.id}">${avatar(m)}<div class="grow"><b>${esc(m.name)}</b>
      <div class="muted sm clamp">${last ? esc(last.text) : 'No messages yet. Tap to write.'}</div></div>
      ${n ? `<i class="badge">${n}</i>` : '<span>›</span>'}</button>`;
  }).join('') : empty('✉️', 'Add another family member to send a message.')}`;
}

function renderThread(otherId) {
  const other = member(otherId);
  if (!other) { V.dmWith = null; return renderInbox(); }
  markThreadRead(otherId);
  const thread = threadMessages(S.meId, otherId);
  return `<div class="row gap"><button class="iconbtn" data-act="closeDm" aria-label="Back">‹</button>${avatar(other)}<h1 class="grow"> ${esc(other.name)}</h1></div>
  <p class="muted sm">Just between ${esc(me()?.name || 'you')} and ${esc(other.name)} in the app.</p>
  <div class="thread">${thread.length ? thread.map(bubble).join('') : empty('💬', `Say hi to ${other.name}!`)}</div>
  <form class="compose card" data-form="dm">
    <textarea id="newdm" rows="2" maxlength="600" placeholder="Write a message to ${esc(other.name)}…"></textarea>
    <button class="btn full">Send</button>
  </form>`;
}

function bubble(m) {
  const mine = m.fromId === S.meId;
  const who = member(m.fromId);
  return `<div class="bubble ${mine ? 'mine' : 'theirs'}">
    <div class="muted sm">${esc(who?.name || 'Someone')} · ${ago(m.createdAt)}</div>
    <p class="text">${esc(m.text)}</p>
    ${mine ? `<button class="iconbtn sm" data-act="dmMenu" data-id="${m.id}" aria-label="Message options">⋯</button>` : ''}
  </div>`;
}

function postCard(p) {
  const a = member(p.authorId); const r = p.reactions || {};
  const counts = REACTS.map((e) => [e, Object.values(r).filter((x) => x === e).length]);
  const mine = r[S.meId];
  const canEdit = p.authorId === S.meId || isParent();
  return `<article class="post card ${p.pinned ? 'pinned' : ''}">
    <div class="row gap">${avatar(a)}<div class="grow"><b>${esc(a?.name || 'Someone')}</b> <span class="muted sm">${ago(p.createdAt)}</span>${p.pinned ? ' <span class="pinlabel">📌 Pinned</span>' : ''}</div>
      ${canEdit ? `<button class="iconbtn sm" data-act="postMenu" data-id="${p.id}" aria-label="More">⋯</button>` : ''}</div>
    <p class="text">${esc(p.text)}</p>
    <div class="reacts">${counts.map(([e, n]) => `<button class="react ${mine === e ? 'on' : ''}" data-act="react" data-id="${p.id}" data-e="${e}">${e}${n ? ` <b>${n}</b>` : ''}</button>`).join('')}</div>
  </article>`;
}
export function addPost(form) {
  const ta = form.querySelector('#newpost'); const text = ta.value.trim(); if (!text) return;
  put('posts', { text, authorId: S.meId, pinned: form.querySelector('#pinbox').checked, createdAt: Date.now(), reactions: {} });
  ta.value = ''; draftPin = false; toast('Posted! 💬');
}
export function addDm(form) {
  const ta = form.querySelector('#newdm'); const text = ta.value.trim(); if (!text || !V.dmWith) return;
  put('messages', { text, fromId: S.meId, toId: V.dmWith, createdAt: Date.now() });
  ta.value = ''; toast('Sent ✉️');
}
ACT.boardTab = (el) => { V.boardTab = el.dataset.k; V.dmWith = null; notify(); };
ACT.openDm = (el) => { V.boardTab = 'dms'; V.dmWith = el.dataset.id; markThreadRead(V.dmWith); notify(); };
ACT.closeDm = () => { V.dmWith = null; notify(); };
ACT.react = (el) => {
  const p = S.posts.find((x) => x.id === el.dataset.id); if (!p) return;
  const r = { ...(p.reactions || {}) };
  r[S.meId] = r[S.meId] === el.dataset.e ? '' : el.dataset.e; // '' = removed
  put('posts', { ...p, reactions: r });
};
ACT.postMenu = (el) => {
  const p = S.posts.find((x) => x.id === el.dataset.id); if (!p) return;
  sheet(`<h2>Post options</h2>
    <button class="btn ghost full" id="pin">${p.pinned ? 'Unpin' : '📌 Pin to top'}</button>
    <button class="btn danger-o full mt" id="del">Delete post</button>
    <button class="btn ghost full mt" data-close>Close</button>`, (s) => {
    $('[data-close]', s).onclick = closeSheet;
    $('#pin', s).onclick = () => { put('posts', { ...p, pinned: !p.pinned }); closeSheet(); };
    $('#del', s).onclick = () => confirmSheet('Delete this post?', 'It will disappear for everyone.', 'Delete', () => { del('posts', p.id); toast('Deleted'); });
  });
};
ACT.dmMenu = (el) => {
  const m = S.messages.find((x) => x.id === el.dataset.id); if (!m) return;
  if (m.fromId !== S.meId) return;
  sheet(`<h2>Message options</h2>
    <button class="btn danger-o full" id="del">Delete message</button>
    <button class="btn ghost full mt" data-close>Close</button>`, (s) => {
    $('[data-close]', s).onclick = closeSheet;
    $('#del', s).onclick = () => confirmSheet('Delete this message?', 'It will disappear from this chat.', 'Delete', () => { del('messages', m.id); toast('Deleted'); });
  });
};
