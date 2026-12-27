# Family Hub

A private, mobile-first web app (PWA) for one family: **shared calendar, chores + allowance, grocery/shopping list, to-dos with due dates, and a message board.**
No ads, no trackers, no analytics, no outside scripts. Kid-friendly: big buttons, simple words, pick-your-name (no per-kid accounts).

- Live link: https://seansigler-tech.github.io/family-hub/
- Turning on syncing between phones: **[SETUP-FOR-SEAN.md](SETUP-FOR-SEAN.md)**
- Screenshots: `docs/screenshots/` (`overview.png` is a collage)
- **Status (Dec 27, 2026):** syncing is ON. `js/config.js` points at the Firebase project `family-hub-97a9a`, and the app asks for the family password.

## Two modes (one switch)

| Mode | Where data lives | When |
|---|---|---|
| **local** | Only on the phone you're using (`localStorage`) | Trying it out. Shows a yellow "Practice mode" strip. |
| **firebase** | Shared Firestore database, live on every phone, works offline and catches up | **Current setting.** |

The switch is **`js/config.js`** — the only file with backend settings (`backend`, the four Firebase values, and the family login email).

## Why Firebase (Firestore + email/password sign-in)

Goal: free, a non-technical parent can set it up in minutes, near-real-time, no kid accounts, little upkeep.

| | Firebase (chosen) | Supabase | Cloudflare (D1 / Durable Objects) |
|---|---|---|---|
| Cost / card | Free Spark plan, **no card**; hits a cap → pauses, never bills | Free tier; free projects can be **paused after about a week of no use** (needs unpausing) | Free tier but needs a card-free account plus code deployment |
| Setup by a parent | All point-and-click in one web console (~10 min) | Click-through, plus SQL to paste (tables, realtime, row-level security) | Needs a developer tool (`wrangler`), an API token, and server code to write and deploy |
| Real-time sync | Built in (`onSnapshot`) | Built in (Realtime), must be enabled per table | Possible, but we'd write and host the sync server |
| Offline use | **Built in** (local cache, queued writes) | We'd have to build it | We'd have to build it |
| Security rules | Rules language enforced on Google's servers | Postgres row-level policies | Our own code |
| Upkeep | Practically none | Watch for pausing | Own the server code |

Firebase wins on "no code to host, offline for free, no pause". The app talks to the backend only through `js/store.js`, so swapping to Supabase later means writing one new adapter file (`subscribe`, `set`, `remove`, `signIn`...).

## Privacy and security design

- **Gate:** one shared *family login* (email + password) stored by Firebase Auth. Typed once per phone; the phone then stays signed in. This is stronger than a passcode checked inside the app, because the **database itself** refuses requests that aren't signed in as that login (`firestore.rules`). A stranger who finds the link only sees a password box, and one who calls the database directly gets HTTP 403.
- **Rules** (`firestore.rules`): allow read/write only when `request.auth.token.email == 'familyhub@example.com'` and only for the 10 known collections. Verified with the Firebase emulator (`tests/sync-test.mjs`).
- **Direct messages are hidden in the app, not locked in the database.** Everyone shares one family login, so any signed-in phone can technically read every `messages` document. The app only shows a chat to the sender and recipient. Picking another person's name, using the browser tools, or opening the Firebase console can still reveal them. See SETUP-FOR-SEAN.md.
- Also turn off "Enable create (sign-up)" in Firebase Auth so nobody can register their own account.
- **Names are not in the code.** Family members (names, colors, parent/kid flags) live in the `members` collection; the first-run screen asks for first names. The repo holds only a made-up login email and (after setup) Firebase's public project identifiers.
- **Public repo:** Firebase web config values are identifiers, not secrets. Safety comes from the rules plus the password.
- **Honest limits:** shared password (anyone with it sees all); the "who am I" picker and the optional parent PIN are speed bumps, not locks; direct messages are hidden in the app only; data isn't end-to-end encrypted; the project owner can read it in the Firebase console. See the end of SETUP-FOR-SEAN.md.
- Notifications: v1 has in-app due dates (Home screen, tab badges). Push notifications aren't included — they'd need a server (Cloud Functions needs a paid plan) and iOS needs the app on the home screen. A good v2 if wanted.

## Features (v1)

- **Calendar:** month grid with a colored dot per person, tap a day, add/edit events (time or all day, who it's for, repeat daily/weekly/monthly/yearly), filter by person. An event can also last several days (first day through last day, inclusive) so a vacation shows on every day in the range. Single-day events still work.
- **Chores:** assign by person, daily / certain weekdays / one-time, reward in **points or dollars** (set at first run, changeable in Settings). The assigned person (or a parent helping) marks it done → "waiting for a parent" → a parent approves (optional 4-digit PIN) → the reward is added to that person's credits **once**. Parents can send it back, undo approval, **pay out**, add credits, or **adjust** credits with a note. Each person has a credit tally and history. Kids cannot approve chores or change credits in the app.
- **Lists:** Groceries, Other stuff, and To-dos (for a person or the whole family, optional due date, "Late / Today / Coming up" groups).
- **Board:** open family messages, pin notes to the top, ❤️👍😂🎉 reactions; authors and parents can delete. **Messages** is a second tab for notes to one person, with replies in that chat.
- **Members are editable** in Settings (name, picture, color, parent/kid, add/remove).
- Installable: manifest, icons, iOS Add-to-Home-Screen tags, service worker so it opens offline.

## Files

```
index.html, manifest.webmanifest, sw.js    PWA shell (bump VERSION in sw.js when you ship changes)
css/style.css                               All styling
js/config.js                                THE one place for backend settings
js/store.js                                 Backend "adapter" interface + local (localStorage) version
js/firebase-adapter.js                      Firebase version (loaded only when config says firebase)
js/vendor/firebase.js                       Firebase code bundled locally (no CDN). Rebuild: tools/build-vendor.sh
js/state.js                                 Data, sync wiring, and app rules (balances, chore schedule...)
js/ui.js, screens.js, view-*.js, app.js     Screens
firestore.rules                             Database security rules (paste into Firebase console)
tests/                                      Phone-size screenshots + sync/security test
docs/screenshots/                           Output of the screenshot test
```

Data collections: `members, settings (doc "family"), events, chores, completions, ledger, groceries, todos, posts, messages`. Money is stored in whole cents (dollar mode) or whole points; the balance is the sum of the `ledger` entries. Existing events without `endDate` stay single-day.

## Run it locally

```
cd family-app && python3 -m http.server 8123      # open http://localhost:8123/
```

## Tests

```
cd tools && npm install && npx playwright install chromium     # one time
cd .. && python3 -m http.server 8123 &
node tests/screenshots.mjs        # local mode walkthrough + screenshots in docs/screenshots/
```

Sync + security test (pretend Firebase on this computer; needs Java 21):

```
cd tests/emulator && npx firebase-tools emulators:start --only auth,firestore --project demo-familyhub
node tests/sync-test.mjs          # in another terminal
```

It checks: wrong/right password, setup, a second phone sees the same family, live updates both ways, offline edits catching up, staying signed in, and that strangers / a different login / unknown collections are refused. The family login can use the `messages` collection; strangers cannot.

## Practice-mode data

Anything entered while the app was in practice mode is still saved on that phone, under the browser storage keys `familyhub.local.*`. The synced version reads from the shared database instead, so that old practice data **does not show up and is not copied over automatically**. There is no import button. The data is not deleted: switching `backend` back to `'local'` would show it again, and Settings → "Download a backup file" can save it while in practice mode. The simplest path is to re-enter anything worth keeping in the shared app.

## Publishing

GitHub Pages serves `main`, root folder. Edit files, `git commit`, `git push`, and the same link updates. Phones fetch updates when they next open the app online.
