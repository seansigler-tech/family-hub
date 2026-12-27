// Tests the REAL Firebase code path + the database rules, using Firebase's local emulator
// (a pretend Firebase running on this computer; no Google account needed).
// See README "Testing" for how to start the emulator.
import { chromium } from '../tools/node_modules/playwright/index.mjs';
const BASE = process.env.BASE || 'http://localhost:8123/';
const EMAIL = 'family-test@example.invalid', PW = 'correct-horse-battery';
const errors = []; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) errors.push(m); };

// start from an empty pretend-Firebase every time
await fetch('http://127.0.0.1:8080/emulator/v1/projects/demo-familyhub/databases/(default)/documents', { method: 'DELETE' });
await fetch('http://127.0.0.1:9099/emulator/v1/projects/demo-familyhub/accounts', { method: 'DELETE' });
const signUp = (email, password) => fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password, returnSecureToken: true }) }).then((r) => r.json());
const fam = await signUp(EMAIL, PW); const intruder = await signUp('intruder@example.invalid', 'another-password-1');

const CONFIG_JS = `export const CONFIG = { backend: 'firebase', firebase: { apiKey: 'fake', authDomain: 'x', projectId: 'demo-familyhub', appId: '1:1:web:1' }, familyEmail: '${EMAIL}', emulator: { host: '127.0.0.1', auth: 9099, firestore: 8080 } };`;
const browser = await chromium.launch();
async function phone() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.route('**/js/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: CONFIG_JS }));
  const page = await ctx.newPage(); page.on('pageerror', (e) => errors.push('pageerror ' + e.message));
  return { ctx, page };
}
const A = await phone(), B = await phone();

// --- Phone A: login screen, wrong then right password
await A.page.goto(BASE); await A.page.waitForSelector('#famPass');
await A.page.screenshot({ path: new URL('../docs/screenshots/sync-login.png', import.meta.url).pathname });
await A.page.fill('#famPass', 'nope-nope'); await A.page.locator('[data-form="login"] button').tap();
await A.page.waitForFunction(() => document.querySelector('#loginErr')?.textContent.length > 3);
ok((await A.page.locator('#loginErr').innerText()).includes("didn't work"), 'wrong password is refused with a friendly message');
await A.page.fill('#famPass', PW); await A.page.locator('[data-form="login"] button').tap();
await A.page.waitForSelector('[data-form="setup"]', { timeout: 15000 });
ok(true, 'right password opens the app; empty family -> first-time setup');
for (const [i, n] of ['Sean', 'Rosa', 'Cami', 'Emi'].entries()) await A.page.fill(`input[name="n${i}"]`, n);
await A.page.locator('[data-form="setup"] button.btn.full').tap();
await A.page.waitForSelector('.picker'); await A.page.locator('.pick', { hasText: 'Sean' }).tap(); await A.page.waitForSelector('.tabs');
ok(!(await A.page.locator('.banner').count()) || !(await A.page.locator('.banner').innerText()).includes('Practice'), 'no "practice mode" banner when synced');
await A.page.locator('[data-k="lists"]').tap(); await A.page.fill('#newitem', 'Milk'); await A.page.keyboard.press('Enter');

// --- Phone B: sign in, sees the same family (names come from the database), sees Milk
await B.page.goto(BASE); await B.page.waitForSelector('#famPass'); await B.page.fill('#famPass', PW); await B.page.locator('[data-form="login"] button').tap();
await B.page.waitForSelector('.picker', { timeout: 15000 });
ok((await B.page.locator('.picker').innerText()).includes('Cami'), 'phone B gets family members from the database (no setup again)');
await B.page.locator('.pick', { hasText: 'Rosa' }).tap(); await B.page.waitForSelector('.tabs');
await B.page.locator('[data-k="lists"]').tap(); await B.page.waitForSelector('.item');
ok((await B.page.locator('#app').innerText()).includes('Milk'), 'phone B sees what phone A added');

// --- Live sync, no reload
await B.page.fill('#newitem', 'Eggs'); await B.page.keyboard.press('Enter');
await A.page.waitForFunction(() => document.body.innerText.includes('Eggs'), null, { timeout: 8000 }).then(() => ok(true, 'phone A sees phone B’s new item live, without reloading'), () => ok(false, 'live sync A<-B'));

// --- Offline edit on B, catches up when back online
await B.ctx.setOffline(true); await B.page.waitForTimeout(500);
await B.page.fill('#newitem', 'Bread'); await B.page.keyboard.press('Enter'); await B.page.waitForTimeout(500);
ok((await B.page.locator('#app').innerText()).includes('Bread'), 'phone B shows its own change while offline');
await B.ctx.setOffline(false);
await A.page.waitForFunction(() => document.body.innerText.includes('Bread'), null, { timeout: 15000 }).then(() => ok(true, 'offline change reached phone A after B came back online'), () => ok(false, 'offline catch-up'));

// --- Reload B: still signed in (no password again) and data is there
await B.page.reload(); await B.page.waitForSelector('.tabs', { timeout: 15000 });
ok(true, 'phone stays signed in after reload (password only needed once)');

// --- The database rules, straight at the database (what a stranger with the link could try)
const base = 'http://127.0.0.1:8080/v1/projects/demo-familyhub/databases/(default)/documents';
const get = (path, token) => fetch(`${base}/${path}`, { headers: token ? { authorization: 'Bearer ' + token } : {} });
ok((await get('members')).status === 403, 'stranger with no login: read members -> DENIED');
ok((await get('groceries')).status === 403, 'stranger with no login: read grocery list -> DENIED');
ok((await get('members', intruder.idToken)).status === 403, 'someone who signed up with a DIFFERENT email: read -> DENIED');
const w = await fetch(`${base}/posts?documentId=hack`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + intruder.idToken }, body: JSON.stringify({ fields: { text: { stringValue: 'hi' } } }) });
ok(w.status === 403, 'different email: write -> DENIED');
const w2 = await fetch(`${base}/secrets?documentId=x`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + fam.idToken }, body: JSON.stringify({ fields: { a: { stringValue: 'b' } } }) });
ok(w2.status === 403, 'even the family login cannot write to unknown collections');
ok((await get('members', fam.idToken)).status === 200, 'family login: read members -> allowed');
const msgWrite = await fetch(`${base}/messages?documentId=dm1`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + fam.idToken }, body: JSON.stringify({ fields: { text: { stringValue: 'hello' }, fromId: { stringValue: 'a' }, toId: { stringValue: 'b' } } }) });
ok(msgWrite.status === 200, 'family login: write messages -> allowed');
ok((await get('messages/dm1', fam.idToken)).status === 200, 'family login: read messages -> allowed');
ok((await get('messages/dm1')).status === 403, 'stranger with no login: read messages -> DENIED');
ok((await get('messages/dm1', intruder.idToken)).status === 403, 'different email: read messages -> DENIED');

console.log(errors.length ? '\nPROBLEMS: ' + errors.length : '\nALL SYNC + SECURITY CHECKS PASSED');
await browser.close(); process.exit(errors.length ? 1 : 0);
