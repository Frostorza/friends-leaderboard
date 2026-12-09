# Friends Money Leaderboard

A live Next.js leaderboard that ranks friends by how much money they've earned. Anyone with the link can watch; each friend signs up with their own name and password to log their earnings (or losses, with a minus sign).

**What's in it**
- **Accounts**: everyone has their own password-protected account, can only log money under their own name, and can only delete their own entries. Passwords are stored as salted scrypt hashes, and logins last 60 days.
- **Profiles**: anyone signed in can change their name, color and password under "Your profile". Past entries follow them to the new name, and colors already taken by someone else can't be picked.
- **Live updates**: every open page checks for new entries every 4 seconds, so everyone sees changes without refreshing.
- **The race chart**: each friend's running total over time. Hover to rewind and see the standings at any moment, and click a name to spotlight that line.
- **Hype**: pop-up alerts when someone banks money, passes someone or takes #1, plus confetti for lead changes and big wins ($1,000+ by default).
- **Stat tiles**: total pot, biggest win, the leader's margin and the hottest earner this week, with animated counters.
- **Standings**: medals, rank movement over the last 24 hours (▲▼ / NEW), "$X behind" gaps and badges (🔥 On fire, 🐋 Whale, 🎯 Grinder, 🌱 Rookie, 📉 Down bad). Rows slide into their new spots when ranks change.
- Time ranges (all time, 30 days, 7 days, 24 hours), quick-amount buttons and a recent activity feed.

## Deploy to Vercel

1. **Put the code on GitHub.** Unzip this folder, create a new GitHub repo, and push it:
   ```bash
   cd friends-leaderboard
   git init && git add . && git commit -m "Leaderboard"
   git remote add origin https://github.com/YOU/friends-leaderboard.git
   git push -u origin main
   ```
2. **Import it on Vercel.** Go to https://vercel.com/new, pick the repo, and click **Deploy**. No settings to change.
   (Or skip GitHub and run `npx vercel` inside the folder.)
3. **Add a database so entries are saved.** In your Vercel project, open **Storage → Create Database → Upstash for Redis** (free tier is fine) and connect it to the project. Vercel adds the `KV_REST_API_URL` and `KV_REST_API_TOKEN` variables for you.
4. **Redeploy** (Deployments → ⋯ → Redeploy) so the app picks up the database.
5. Share the URL with your friends.

## Optional settings

Add these under **Settings → Environment Variables**, then redeploy:

| Variable | What it does |
|---|---|
| `LEADERBOARD_PIN` | Invite code people must enter to create an account, so strangers with the link can watch but can't join. |
| `SESSION_SECRET` | Optional. A long random string used to sign logins. If unset, the database token is used. |
| `NEXT_PUBLIC_LEADERBOARD_TITLE` | Page title, e.g. `The Boys' Bag Count`. |
| `NEXT_PUBLIC_CURRENCY` | Currency code, e.g. `EUR`, `GBP`, `CAD`. Defaults to `USD`. |
| `NEXT_PUBLIC_BIG_WIN` | Dollar amount that counts as a big win and sets off confetti. Defaults to `1000`. |

## Run locally

```bash
npm install
npm run dev
```

Without a database it stores entries in memory (they reset on restart). To use your Vercel database locally, run `npx vercel env pull .env.local` first.
