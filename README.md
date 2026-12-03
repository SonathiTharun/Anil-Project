# Elite Engineer · 60 Days

A personal training portal for 60 days of DSA (Java), System Design, AI agents / MCP and advanced Salesforce. It has Google sign-in and cloud-synced progress.

It is a static site: there is no build step and no paid backend. It runs on GitHub Pages, and login and sync use Firebase's free Spark plan.

## What's inside

| Page | What it does |
|---|---|
| **Today** | The day's 5–6 DSA problems (LeetCode links), revisions due, System Design / AI / Salesforce sessions, end-of-day recall and checklist. |
| **Plan** | 60-day calendar with completion per day. Tinted days are timed assessments and mocks. |
| **DSA** | 321 problems across 32 concepts, at least 10 per concept. Each concept has a memory hook, step-by-step strategy, variations table ("spot it → do this"), Java template and recall questions. |
| **DSA → Strategy playbook** | The 6-step solving method, constraints → complexity table, the 8 DP questions, how to remember patterns, all memory hooks on one page, Java toolkit, edge-case checklist. |
| **DSA → Pattern finder** | Searchable "if the problem looks like… → think…" table linking to each concept. |
| **System Design** | 25 concepts (how it works, trade-offs, what to say, memory hook), the 45-minute interview framework, estimation cheat sheet, scaling ladder, LLD playbook (SOLID, 17 patterns, concurrency), 14 HLD + 10 LLD case studies with reference notes hidden until you attempt, and the 60 daily sessions. Mark each item Not yet / Learning / Can explain. |
| **Problem panel** | Goal, recognition clue, 4 progressive hints, key idea + complexity, variation, your L0–L5 level, time, notes and mistake log. Opening a hint before solving caps the problem at L3. |
| **Revise** | Spaced repetition (0/1/3/7/14/30 days), re-solve backlog and mistake log. |
| **Resume prep** | Senior-level analysis of your resume (verdict, risky claims, fixes, bullet rewrites, 60-90 s pitch) and 218 interview questions with model answers across 15 topics. Daily practice set of 12 with spaced repetition (New / Practising / Confident) and a notes box per question. |
| **Tech trends** | 45 topics a 2026 fresher should know, ranked in 5 tiers from current hiring reports (sources dated). One topic a day: what to learn, research questions, hands-on task, links, notes, status. |
| **AI & Salesforce** | All 60 sessions of each track, plus the resource library. |
| **Progress** | Activity heatmap, mastery distribution, concept strength, weekly review and evidence-based interview readiness. |
| **Settings** | Start date, theme, backup / restore (JSON), CSV export and reset. |

## 1. Turn on Google sign-in (one time, about 10 minutes, free)

1. Go to <https://console.firebase.google.com>, then **Add project**. Google Analytics is not needed.
2. **Build → Authentication → Get started → Sign-in method → Google → Enable**, then save.
3. **Build → Firestore Database → Create database**. Choose any location and **production mode**.
   Open the **Rules** tab, paste the contents of `firestore.rules`, then **Publish**.
4. Open **Project settings** (gear icon) → **General → Your apps → Web (`</>`)**. Register an app; no Hosting is needed.
   Copy the `firebaseConfig` object into `assets/firebase-config.js`:
   ```js
   window.EE_FIREBASE_CONFIG = { apiKey: "...", authDomain: "...", projectId: "...", storageBucket: "...", messagingSenderId: "...", appId: "..." };
   window.EE_ALLOWED_EMAILS = ["you@gmail.com"];   // optional: only your account can sign in
   ```
5. Go to **Authentication → Settings → Authorized domains → Add domain** and add `YOUR-USERNAME.github.io`.

The web config is **not a secret**; Firebase expects it to be public. Your data is protected by the Firestore rules: each user can read and write only `users/{their uid}`.

Without a config, the portal still works in **device mode**. Progress is then saved in that browser only.

## 2. Deploy on GitHub Pages

1. Put these files at the **root** of your repository: `index.html`, `assets/`, `data/` (including the `kb-*.js` files), `.nojekyll`, `firestore.rules`, `README.md`.
2. Go to **Repository → Settings → Pages → Build and deployment**. Choose **Deploy from a branch**, branch `main`, folder `/ (root)`, then **Save**.
3. After about a minute the site is live at `https://YOUR-USERNAME.github.io/REPO-NAME/`.
4. Make sure `YOUR-USERNAME.github.io` is in Firebase's Authorized domains (step 1.5).

To run it locally, open `index.html` directly (device mode), or run `python3 -m http.server` and visit <http://localhost:8000>. `localhost` is authorised in Firebase by default.

## How sync works

- When signed in, every change is saved to this browser immediately. About a second later it is also saved to your Firestore document.
- On sign-in, the newer copy wins: either the cloud copy or this browser's copy.
- **Do not edit on two devices at the same moment.** The last save overwrites the other.
- **Settings → Download backup** saves everything as JSON, and **Restore backup** loads it back. Take a weekly backup.

## Daily routine

1. **Today**: read the concept notes (10 min). Then solve the problems in order.
2. For each problem, attempt it first. If you're stuck for more than 10 minutes, open hints one at a time.
3. Set your level honestly. L4 means you solved it with no help; L5 means L4, within the target time, and you explained it aloud.
4. Clear the **Revise** list: re-derive the approach from memory, then click **Mark reviewed**.
5. Do the System Design, AI and Salesforce sessions and mark each as Done.
6. End of day: answer the recall questions without notes, then write the reflection.
7. On days 7, 14, 21 and so on: take the timed test, then fill in **Progress → Weekly review**.

## Updating the content

Curriculum data lives in `data/data.js`; the DSA strategy library is `data/kb-dsa.js` and the System Design library is `data/kb-sd.js`. Each problem has a stable key such as `LC-1`. If you edit or regenerate the data, keep the keys unchanged so your saved progress stays attached.
