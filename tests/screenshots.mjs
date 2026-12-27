// Headless phone-sized walkthrough of the app in practice (local) mode.
// Run:  cd tools && npm i && npx playwright install chromium && cd .. && (python3 -m http.server 8123 &) && node tests/screenshots.mjs
import { chromium } from '../tools/node_modules/playwright/index.mjs';
import fs from 'fs';
const BASE = process.env.BASE || 'http://localhost:8123/';
const OUT = process.env.OUT || new URL('../docs/screenshots/', import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });
const LOCAL_CONFIG = `export const CONFIG = { backend: 'local', firebase: {}, familyEmail: '', emulator: null };`;
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'en-US', timezoneId: 'America/Los_Angeles' });
await ctx.route('**/js/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: LOCAL_CONFIG }));
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
let n = 0;
const shot = async (name) => { await page.waitForTimeout(350); await page.screenshot({ path: `${OUT}${String(++n).padStart(2, '0')}-${name}.png` }); };
const tap = async (sel) => { await page.locator(sel).first().tap(); await page.waitForTimeout(150); };
const act = (name, extra = '') => tap(`[data-act="${name}"]${extra}`);
const tab = (k) => act('tab', `[data-k="${k}"]`);
const check = (cond, msg) => { if (!cond) { errors.push('CHECK FAILED: ' + msg); } };
const text = () => page.locator('#app').innerText();

await page.goto(BASE); await page.waitForSelector('[data-form="setup"]');
await shot('setup');
for (const [i, nm] of ['Sean', 'Rosa', 'Cami', 'Emi'].entries()) await page.fill(`input[name="n${i}"]`, nm);
await act('setupUnit', '[data-u="$"]');
await page.locator('[data-form="setup"] button.btn.full').tap();
await page.waitForSelector('.picker'); await shot('who-are-you');
await page.locator('.pick', { hasText: 'Sean' }).tap(); await page.waitForSelector('.tabs');
await shot('home-empty');

// calendar: add events
await tab('calendar'); await act('addEvent');
await page.fill('input[name="title"]', 'Soccer practice');
await page.fill('input[name="start"]', '16:00'); await page.fill('input[name="end"]', '17:30');
await page.locator('#whos .chip', { hasText: 'Cami' }).tap();
await shot('event-form');
await page.locator('#f button.btn.grow').last().tap();
await act('addEvent'); await page.fill('input[name="title"]', 'Family dinner at Grandpa’s');
await page.locator('input[name="allDay"]').check({ force: true }).catch(async () => tap('input[name="allDay"]'));
await page.locator('#f button.btn.grow').last().tap();
await act('addEvent'); await page.fill('input[name="title"]', 'Emi’s birthday'); await page.selectOption('select[name="repeat"]', 'yearly');
await page.locator('#whos .chip', { hasText: 'Emi' }).tap(); await page.locator('#f button.btn.grow').last().tap();
await shot('calendar');
check((await text()).includes('Soccer practice'), 'event shows in calendar');

// inclusive date range: shows on first, middle, and last day; stays editable
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const start = new Date(); start.setDate(10);
const mid = new Date(start); mid.setDate(12);
const end = new Date(start); end.setDate(14);
await act('addEvent');
await page.fill('input[name="title"]', 'Beach vacation');
await page.locator('input[name="multi"]').check({ force: true }).catch(async () => tap('input[name="multi"]'));
await page.waitForSelector('input[name="endDate"]', { state: 'visible' });
await page.fill('input[name="date"]', ymd(start));
await page.fill('input[name="endDate"]', ymd(end));
await shot('event-range-form');
await page.locator('#f button.btn.grow').last().tap();
await page.locator(`[data-act="calPick"][data-date="${ymd(start)}"]`).tap();
check((await text()).includes('Beach vacation'), 'range event shows on first day');
await page.locator(`[data-act="calPick"][data-date="${ymd(mid)}"]`).tap();
check((await text()).includes('Beach vacation'), 'range event shows on a middle day');
await shot('calendar-range');
await page.locator(`[data-act="calPick"][data-date="${ymd(end)}"]`).tap();
check((await text()).includes('Beach vacation'), 'range event shows on last day');
await page.locator('[data-act="editEvent"]', { hasText: 'Beach vacation' }).tap();
await page.fill('input[name="title"]', 'Beach vacation week');
await page.locator('#f button.btn.grow').last().tap();
check((await text()).includes('Beach vacation week'), 'range event can be edited');
await page.locator('[data-act="editEvent"]', { hasText: 'Beach vacation week' }).tap();
await page.locator('#del').tap();
await page.locator('#yes').tap();
await page.waitForTimeout(250);
check(!(await text()).includes('Beach vacation week'), 'range event can be deleted');
await act('calToday');

// chores: create two, then do the approve loop
await tab('chores'); await act('manageChores'); await act('addChore');
await page.fill('input[name="title"]', 'Feed the dog'); await page.fill('input[name="amount"]', '1.50');
await page.locator('#who .chip', { hasText: 'Cami' }).tap(); await shot('chore-form');
await page.locator('#f button.btn.grow').last().tap();
await act('addChore'); await page.fill('input[name="title"]', 'Empty the dishwasher'); await page.fill('input[name="amount"]', '1');
await page.locator('#who .chip', { hasText: 'Cami' }).tap(); await page.locator('#f button.btn.grow').last().tap();
await page.locator('.sheet [data-close]').tap();
// switch to Cami and tick
await act('switchMe'); await page.locator('.pick', { hasText: 'Cami' }).tap();
await tab('chores'); await act('tickChore'); await shot('chores-cami-done');
check((await text()).includes('Waiting for a parent'), 'chore waiting for parent');
check(!(await page.locator('[data-act="approve"]').count()), 'kid does not see approve');
await page.locator('.bank', { hasText: 'Cami' }).tap();
check(!(await page.locator('[data-act="payout"]').count()), 'kid cannot pay out or adjust credits');
await page.locator('.sheet [data-close]').last().tap();
// another kid cannot mark Cami's chore done
await act('switchMe'); await page.locator('.pick', { hasText: 'Emi' }).tap();
await tab('chores');
await page.locator('.chip', { hasText: 'Cami' }).tap();
check(await page.locator('[data-act="tickChore"]').first().isDisabled(), 'another kid cannot mark Cami’s chore');
// kid cannot approve
await act('switchMe'); await page.locator('.pick', { hasText: 'Sean' }).tap();
await tab('chores'); await shot('chores-parent-approve');
await act('approve'); await page.waitForTimeout(300);
await page.locator('.bank', { hasText: 'Cami' }).tap(); await shot('piggy-bank');
check((await text()).includes('$1.50') || (await page.locator('.sheet').innerText()).includes('$1.50'), 'balance $1.50 after approval');
await page.locator('[data-act="approve"]').count().then((n) => check(n === 0, 'approved chore leaves the waiting list'));
await page.locator('.sheet [data-close]').last().tap();
await page.locator('.bank', { hasText: 'Cami' }).tap();
check((await page.locator('.sheet').innerText()).includes('$1.50'), 'reward was added only once');
await page.locator('[data-act="payout"]').tap();
await page.fill('input[name="amt"]', '0.50');
await page.fill('input[name="note"]', 'Cash for ice cream');
await page.locator('#f button.btn.grow').last().tap();
await page.waitForTimeout(250);
await page.locator('.bank', { hasText: 'Cami' }).tap();
const bankTxt = await page.locator('.sheet').innerText();
check(bankTxt.includes('$1.00'), 'payout subtracts credits');
check(bankTxt.includes('Cash for ice cream'), 'payout note is in history');
await shot('credits-history');
await page.locator('.sheet [data-close]').last().tap();

// parent PIN: set it, then approval asks for it
await act('goSettings'); await act('setPin'); await page.fill('input[name="pin"]', '1234'); await page.locator('#f button.btn.grow').last().tap();
await act('switchMe'); await page.locator('.pick', { hasText: 'Cami' }).tap();
await tab('chores'); await tap('.chore:not(.approved) [data-act="tickChore"]');
await act('switchMe'); await page.locator('.pick', { hasText: 'Sean' }).tap();
await tab('chores'); await act('approve'); await page.waitForSelector('.keypad'); await shot('parent-pin');
for (const k of ['1', '2', '3', '4']) await tap(`.key[data-k="${k}"]`);
await page.waitForTimeout(400);
await page.locator('.bank', { hasText: 'Cami' }).tap();
check((await page.locator('.sheet').innerText()).includes('$2.00'), 'balance $2.00 after PIN approval and earlier payout');
await page.locator('.sheet [data-close]').last().tap();

// lists
await tab('lists');
for (const it of ['Milk', 'Eggs', 'Bananas', 'Tortilla chips']) { await page.fill('#newitem', it); await page.keyboard.press('Enter'); await page.waitForTimeout(100); }
await act('tickItem'); await shot('groceries');
await act('listTab', '[data-k="todos"]'); await act('addTodo');
await page.fill('input[name="text"]', 'Sign the field trip form'); 
const d = new Date(); const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
await page.fill('input[name="due"]', ds); await page.locator('#whos .chip', { hasText: 'Sean' }).tap(); await page.locator('#f button.btn.grow').last().tap();
await shot('todos');

// board
await tab('board'); await page.fill('#newpost', 'Pizza night Friday! Vote for toppings 🍕'); await page.locator('[data-form="post"] button.btn').tap();
await act('react', '[data-e="❤️"]'); await shot('board');
await act('boardTab', '[data-k="dms"]'); await shot('messages-inbox');
await page.locator('[data-act="openDm"]', { hasText: 'Cami' }).tap();
await page.fill('#newdm', 'Can you feed the dog after school?');
await page.locator('[data-form="dm"] button.btn').tap();
await shot('direct-message');
check((await text()).includes('Can you feed the dog after school?'), 'sender sees the direct message');
await act('switchMe'); await page.locator('.pick', { hasText: 'Rosa' }).tap();
await tab('board'); await act('boardTab', '[data-k="dms"]');
await page.locator('[data-act="openDm"]', { hasText: 'Cami' }).tap();
check(!(await text()).includes('Can you feed the dog after school?'), 'another member does not see that chat in the app');
await act('switchMe'); await page.locator('.pick', { hasText: 'Cami' }).tap();
await tab('board'); await act('boardTab', '[data-k="dms"]');
await page.locator('[data-act="openDm"]', { hasText: 'Sean' }).tap();
check((await text()).includes('Can you feed the dog after school?'), 'recipient sees the direct message');
await page.fill('#newdm', 'Yes, I will!');
await page.locator('[data-form="dm"] button.btn').tap();
await page.waitForTimeout(250);
check((await text()).includes('Yes, I will!'), 'recipient can reply');
await act('boardTab', '[data-k="family"]');
check(!(await text()).includes('Can you feed the dog after school?'), 'direct message stays off the family board');
await act('switchMe'); await page.locator('.pick', { hasText: 'Sean' }).tap();

// home with content, settings
await tab('home'); await shot('home-full');
await act('goSettings'); await shot('settings');
await page.evaluate(() => window.scrollTo(0, 99999)); await shot('settings-bottom');

// persistence + reload + service worker + manifest
await page.reload(); await page.waitForSelector('.tabs');
check((await text()).includes('Hi, Sean') || (await text()).includes('Hey, Sean') || (await text()).includes('Hello, Sean'), 'remembers who I am after reload');
const man = await page.evaluate(async () => (await fetch('manifest.webmanifest')).json());
check(man.icons.length === 3, 'manifest ok');
await page.waitForTimeout(800);
const sw = await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration()));
check(sw, 'service worker registered');
// offline reload
await ctx.setOffline(true); await page.reload().catch(() => {}); await page.waitForTimeout(800);
check((await page.locator('.tabs').count()) > 0, 'app opens offline');
await ctx.setOffline(false);

// two tabs stay in sync (local mode uses storage events)
const p2 = await ctx.newPage(); await p2.goto(BASE); await p2.waitForSelector('.tabs');
await p2.evaluate(() => document.querySelector('[data-k="board"]').click());
await page.evaluate(() => document.querySelector('[data-k="board"]').click()); await page.fill('#newpost', 'sync test'); await page.locator('[data-form="post"] button.btn').tap();
await p2.waitForTimeout(600); check((await p2.locator('#app').innerText()).includes('sync test'), 'second tab sees new post');

console.log(errors.length ? 'PROBLEMS:\n' + errors.join('\n') : 'ALL CHECKS PASSED, no console errors');
await browser.close();
process.exit(errors.length ? 1 : 0);
