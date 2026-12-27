**Done (Dec 27, 2026):** the database, family login, and rules are set up, and the live app at https://seansigler-tech.github.io/family-hub/ now asks for the family password. The steps below are kept for reference.

**Old practice data:** anything typed in while the app said "Practice mode" stays on that phone but does not appear in the shared family hub, and there is no button to bring it in. Re-enter anything you want to keep.

# Turn on syncing — about 10 minutes, one time

Right now Family Hub is in **practice mode**: it works, but each phone keeps its own separate copy.
These steps give the whole family **one shared copy** that updates on everyone's phone within a second or two.

**What you're setting up:** a free Google "Firebase" database (Google's own service — you sign in with a Google account, **no credit card**, no cost). Then a family password, so only people with that password can see your family's stuff.

You'll need: a computer (easier than a phone) and a Google account. Use your own personal one, not a work one.

---

## Part 1 — Make the database (Firebase)

1. Go to **console.firebase.google.com** and sign in with your Google account.
2. Click **Create a project** (or "Add project"). Name it **Family Hub**. Click Continue.
3. **Turn OFF Google Analytics** when it asks (we don't want any tracking). Click **Create project**, wait, then Continue.

## Part 2 — The family password

4. In the left menu click **Build → Authentication** (if you don't see "Build", look for "Security → Authentication"). Click **Get started**.
5. Click **Email/Password**. Switch on the **first** toggle (Email/Password) — *not* "Email link". Click **Save**.
6. Click the **Users** tab → **Add user**.
   - **Email:** type exactly `familyhub@example.com` (this is made up on purpose. It is not a real inbox.)
   - **Password:** make a long one, like **four random words** (for example `purple-tractor-lemon-cloud`). Longer is safer. **Write it down somewhere safe.** Everyone types this once on their phone.
   - Click **Add user**.
7. Click **Settings** (top of the Authentication page) → **User actions**. **Uncheck "Enable create (sign-up)"** and Save. (This stops strangers from making their own accounts.)

## Part 3 — The locked box for your data

8. In the left menu click **Build → Firestore Database** (it may say "Databases & Storage → Firestore"). Click **Create database**.
   - Choose **Standard edition**. Leave the database ID as it is. Click Next.
   - Location: pick one close to home, like **nam5 (United States)** or **us-west**. Click Next.
   - Choose **Production mode** (this keeps it locked). Click **Create**.
9. Click the **Rules** tab. Delete everything in the box. Open the file **`firestore.rules`** in this project (link: https://github.com/seansigler-tech/family-hub/blob/main/firestore.rules), copy **all** of it, paste it in the box, and click **Publish**.
   - What this does: "Only the family login can read or write. Everyone else, even with the app link, gets *no*."
   - **If you already published the old rules:** do this step again after the new app is ready. The new file adds one word, `messages`, so direct messages can save. Publish the rules **first**, then open the updated app. Existing calendar, chores, lists, and the family board keep working either way. Nobody needs to sign in again.

## Part 4 — Send me the connection settings

10. Click the **gear icon ⚙️ next to "Project Overview"** (top left) → **Project settings**.
11. Scroll to **Your apps**. Click the **`</>`** (web) icon. Name it **Family Hub**. **Leave "Firebase Hosting" unchecked.** Click **Register app**.
12. You'll see a box of code that starts with `const firebaseConfig = {`. **Copy just that box** (the lines with apiKey, authDomain, projectId… ) and **paste it into a message to me.**
    - These are *not* passwords — they only say which database to talk to. It's fine to send them.
    - **Do NOT send me the family password.**

## Part 5 — I finish it, then you test

13. I'll paste your settings into the app and publish it (about a minute).
14. On your phone open the Family Hub link. It will ask for the **family password**. Type it. Then set up the family names (first time only).
15. On the other phones: open the same link, type the same password, pick your name. Done!
16. **Add to Home Screen** on each phone so it looks like an app: Safari → Share button → **Add to Home Screen**.

**Quick test:** add something to the grocery list on your phone. It should pop up on another phone in a second or two without refreshing.

---

## If something goes wrong

| What you see | What to do |
|---|---|
| "That password didn't work" | Check caps and dashes. You can reset it: Firebase → Authentication → Users → ⋮ → delete the user, then **Add user** again with a new password (see step 6). |
| A red banner says "the database said no" | The rules (step 9) weren't published, or the email in them isn't exactly `familyhub@example.com`. |
| Orange banner "Offline" | No internet. It keeps working and catches up later. |
| Changing the family password later | Delete the user, add it again with a new password. Phones will ask for the new one. |

## The honest tradeoffs (plain version)

- **A stranger with the link sees nothing.** The link only opens a login screen. The *database itself* refuses anyone who isn't signed in as the family login, even if they skip the app and talk to it directly. We tested that.
- **One shared password, not one per person.** That's what keeps it easy (no accounts for the kids, no email addresses). The tradeoff: anyone who knows the password can see everything. A friend peeking over a shoulder could learn it. If the password gets out, change it (table above).
- **Picking "Sean" or "Cami" on the screen is not a lock.** It's just "who am I". A kid could pick a parent profile. The optional **Parent PIN** (Settings) makes approving chores and paying out require a 4-number PIN, but it's a speed bump, not a vault.
- **Direct messages are private only inside the app.** A chat shows for the sender and the person they wrote to. Because everyone uses the same family password, a person who switches to someone else's name can open that person's chats. Anyone who knows the password could also read the messages in the database. This is fine for family notes; it is not a secret diary.
- **Not end-to-end encrypted.** Your data sits in your Google Firebase database. It's protected from outsiders by the rules and the password, and Google runs the servers; you (the project owner) can see the data in the Firebase console. Don't store things like bank numbers or passwords on the board.
- **Free forever, with limits:** the free plan allows about 50,000 reads and 20,000 writes a day, far more than a family uses. If it ever hit the limit it would simply pause until the next day. It can't charge you because no card is attached.
- **No ads, no trackers, no analytics.** The app loads nothing from outside sites except talking to your database.
