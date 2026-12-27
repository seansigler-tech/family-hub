// ------------------------------------------------------------
//  The "adapter" layer. The app only ever talks to this shape:
//
//    backend.init()                      -> { needsLogin }
//    backend.signIn(password)            -> throws a friendly Error if wrong
//    backend.signOut()
//    backend.subscribe(col, cb)          -> cb(docs, {fromCache}); returns unsubscribe
//    backend.set(col, id, data)          -> save (merge) one item
//    backend.remove(col, id)             -> delete one item
//    backend.onStatus(cb)                -> cb('online' | 'offline')
//
//  Two versions exist: LocalBackend (this file) and FirebaseBackend
//  (firebase-adapter.js). Adding another (Supabase, etc.) = one new file.
// ------------------------------------------------------------
import { CONFIG } from './config.js';

export const COLLECTIONS = ['members', 'settings', 'events', 'chores', 'completions', 'ledger', 'groceries', 'todos', 'posts', 'messages'];

class LocalBackend {
  kind = 'local';
  constructor() {
    this.subs = {};
    this.key = (c) => `familyhub.local.${c}`;
    window.addEventListener('storage', (e) => {
      if (e.key && e.key.startsWith('familyhub.local.')) this.emit(e.key.replace('familyhub.local.', ''));
    });
  }
  async init() { return { needsLogin: false }; }
  async signIn() {}
  async signOut() {}
  read(c) { try { return JSON.parse(localStorage.getItem(this.key(c))) || {}; } catch { return {}; } }
  write(c, m) { localStorage.setItem(this.key(c), JSON.stringify(m)); }
  emit(c) {
    const docs = Object.entries(this.read(c)).map(([id, v]) => ({ ...v, id }));
    (this.subs[c] || []).forEach((cb) => cb(docs, { fromCache: false }));
  }
  subscribe(c, cb) {
    (this.subs[c] ||= []).push(cb);
    queueMicrotask(() => this.emit(c));
    return () => { this.subs[c] = this.subs[c].filter((x) => x !== cb); };
  }
  async set(c, id, data) { const m = this.read(c); m[id] = { ...(m[id] || {}), ...data }; this.write(c, m); this.emit(c); }
  async remove(c, id) { const m = this.read(c); delete m[id]; this.write(c, m); this.emit(c); }
  onStatus(cb) { cb('local'); }
  wipe() { COLLECTIONS.forEach((c) => { localStorage.removeItem(this.key(c)); this.emit(c); }); }
}

export async function createBackend() {
  const f = CONFIG.firebase;
  if (CONFIG.backend === 'firebase' && f.apiKey && f.projectId && CONFIG.familyEmail) {
    const { FirebaseBackend } = await import('./firebase-adapter.js');
    return new FirebaseBackend(CONFIG);
  }
  return new LocalBackend();
}
