import { S, put, del, member, me, isParent, notify } from './state.js';
import { esc, ago } from './util.js';
import { $, avatar, sheet, closeSheet, confirmSheet, toast, ACT, empty } from './ui.js';

const REACTS = ['👍', '❤️', '😂', '🎉'];
let draftPin = false;

export function renderBoard() {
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
