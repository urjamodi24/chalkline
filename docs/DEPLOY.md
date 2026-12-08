# Deploying Chalkline for free

| Part                      | Where          | Cost                              |
| ------------------------- | -------------- | --------------------------------- |
| Web app (`apps/web`)      | Vercel         | Free (Hobby)                      |
| Database and sign-in      | Supabase       | Free                              |
| Sync server (`apps/sync`) | Render         | Free (sleeps when nobody uses it) |
| Emails to tutors          | GitHub Actions | Free for public repositories      |
| Sending the emails        | Gmail          | Free (about 500 a day)            |

**About Render's free plan:** after about 15 minutes without visitors the sync server goes to
sleep. The next person to open a board waits up to a minute while it wakes; the app says
"the server may be waking up". Nothing is lost while it sleeps, because rooms are saved in
Supabase. Free plans change, so check Render's current terms.

## 1. Sync server on Render

1. Push the code to GitHub.
2. Sign up at [render.com](https://render.com) with your GitHub account.
3. **New → Blueprint**, pick the `chalkline` repository. Render reads
   [`render.yaml`](../render.yaml) and proposes a free web service called `chalkline-sync`.
4. It asks for two values. Copy them from the old host (Railway → the sync service →
   Variables) or from Supabase (Project Settings → API keys):
   - `SUPABASE_URL`
   - `SUPABASE_SECRET_KEY`
5. **Apply**, then wait until the service shows **Live** (a few minutes the first time).
6. Note its address, for example `https://chalkline-sync.onrender.com`. Opening it should
   show "chalkline sync ok", and `/api/status` should show `"accounts":true`.

## 2. Point the web app at it (Vercel)

1. Vercel → the project → **Settings → Environment Variables**.
2. Change `NEXT_PUBLIC_SYNC_URL` to the Render address with `wss://` in front, for example
   `wss://chalkline-sync.onrender.com` (no slash at the end).
3. **Deployments** → the latest one → **⋯ → Redeploy**. This is needed: the address is built
   into the web app.
4. Open the live site, start a board and draw. It should connect (after a wait if the server
   was asleep).

## 3. Emails to tutors (GitHub Actions)

[`journal-emails.yml`](../.github/workflows/journal-emails.yml) runs every 15 minutes.

1. Make a Gmail app password: [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords)
   (needs 2-Step Verification with a phone or authenticator app).
2. GitHub → the repository → **Settings → Secrets and variables → Actions**.
3. **Secrets** tab → **New repository secret**, four times:
   - `SUPABASE_URL`
   - `SUPABASE_SECRET_KEY`
   - `GMAIL_USER`: the Gmail address
   - `GMAIL_APP_PASSWORD`: the 16-letter app password
4. **Variables** tab → **New repository variable**, twice:
   - `WEB_URL`: `https://chalkline-three.vercel.app`
   - `PUBLIC_URL`: the Render address, e.g. `https://chalkline-sync.onrender.com`
5. Test it: **Actions → Journal emails → Run workflow**. The log should end with
   "Journal emails: 0 sent, 0 failed" (or a number sent). "Journal emails off: set …" means a
   secret or variable is missing or misspelled.

GitHub pauses scheduled workflows after 60 days without a commit. It emails you first; turn
it back on from the Actions tab.

## 4. Turn off the old host

Once boards work through Render, delete the Railway project (Railway → the project →
Settings → Danger → Delete project), so it does not start charging after the trial.
