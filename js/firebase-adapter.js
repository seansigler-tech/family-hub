// Firebase (Firestore + email/password sign-in) version of the backend.
// Loaded only when js/config.js says backend: 'firebase'.
// The Firebase code is bundled locally in ./vendor/firebase.js (no outside CDN).
import * as fb from './vendor/firebase.js';

export class FirebaseBackend {
  kind = 'firebase';
  constructor(cfg) {
    this.cfg = cfg;
    this.app = fb.initializeApp({
      apiKey: cfg.firebase.apiKey,
      authDomain: cfg.firebase.authDomain,
      projectId: cfg.firebase.projectId,
      appId: cfg.firebase.appId,
    });
    this.auth = fb.getAuth(this.app);
    // Offline cache: the app keeps working with no signal and catches up later.
    this.db = fb.initializeFirestore(this.app, {
      localCache: fb.persistentLocalCache({ tabManager: fb.persistentMultipleTabManager() }),
    });
    // Testing only: lets the automatic tests talk to a pretend Firebase on this computer.
    if (cfg.emulator) {
      fb.connectAuthEmulator(this.auth, `http://${cfg.emulator.host}:${cfg.emulator.auth}`, { disableWarnings: true });
      fb.connectFirestoreEmulator(this.db, cfg.emulator.host, cfg.emulator.firestore);
    }
    this.statusCbs = [];
    this.online = navigator.onLine;
    window.addEventListener('online', () => this.setStatus(true));
    window.addEventListener('offline', () => this.setStatus(false));
  }
  setStatus(on) { this.online = on; this.statusCbs.forEach((cb) => cb(on ? 'online' : 'offline')); }
  onStatus(cb) { this.statusCbs.push(cb); cb(this.online ? 'online' : 'offline'); }

  init() {
    return new Promise((resolve) => {
      const off = fb.onAuthStateChanged(this.auth, (user) => {
        off();
        resolve({ needsLogin: !user });
      });
    });
  }
  async signIn(password) {
    try {
      await fb.signInWithEmailAndPassword(this.auth, this.cfg.familyEmail, password);
    } catch (e) {
      const c = e && e.code || '';
      if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found') || c.includes('invalid-email'))
        throw new Error("That password didn't work. Try again.");
      if (c.includes('too-many-requests')) throw new Error('Too many tries. Wait a few minutes and try again.');
      if (c.includes('network')) throw new Error("Can't reach the internet right now.");
      throw new Error('Could not sign in. (' + c + ')');
    }
  }
  async signOut() { await fb.signOut(this.auth); }

  subscribe(col, cb) {
    return fb.onSnapshot(
      fb.collection(this.db, col),
      { includeMetadataChanges: true },
      (snap) => cb(snap.docs.map((d) => ({ ...d.data(), id: d.id })), { fromCache: snap.metadata.fromCache }),
      (err) => {
        console.warn('sync error', col, err.code);
        if (err.code !== 'permission-denied') return;
        // A missing "messages" rule should not lock the rest of the family hub.
        if (col === 'messages') { this.messagesDenied = true; this.statusCbs.forEach((c) => c(this.online ? 'online' : 'offline')); return; }
        this.statusCbs.forEach((c) => c('denied'));
      },
    );
  }
  async set(col, id, data) {
    const clean = JSON.parse(JSON.stringify(data)); // drop undefined
    delete clean.id;
    // Don't wait for the server: Firestore saves locally right away and syncs when it can.
    fb.setDoc(fb.doc(this.db, col, id), clean, { merge: true }).catch((e) => console.warn('save failed', e.code));
  }
  async remove(col, id) { fb.deleteDoc(fb.doc(this.db, col, id)).catch((e) => console.warn('delete failed', e.code)); }
}
