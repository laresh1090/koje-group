# Deployment setup — what's left for you

The SSH side is done and tested. I connected to your server, uploaded a real
build, and confirmed it boots and serves pages.

**There are 2 things left**, and both are in cPanel or GitHub, where I can't
reach. About 10 minutes.

---

## Thing 1 — Add the settings to GitHub

These have to be typed into your GitHub account.

Go to your repo → **Settings → Secrets and variables → Actions** → **Secrets**
tab → **New repository secret**, and add each row. The values are confirmed
working — I tested this exact connection.

Use **Repository secrets** (the top section). If GitHub offers "Environment
secrets," ignore it — this workflow doesn't use environments.

| Name | Value |
| --- | --- |
| `SSH_HOST` | `kojegroup.com` |
| `SSH_USER` | `thvfewic` |
| `SSH_PORT` | `1624` |
| `DEPLOY_PATH` | `/home/thvfewic/koje-frontend` |
| `SSH_PRIVATE_KEY` | run `cat ~/.ssh/koje_deploy` and copy **everything**, including the BEGIN and END lines |

Names are case-sensitive, so copy them exactly.

For `SSH_KNOWN_HOSTS` (optional but recommended), run this and paste the whole
output:

```bash
ssh-keyscan -p 1624 kojegroup.com
```

---

## Thing 2 — Point cPanel at the new folder

Right now cPanel runs the app from `~/kojegroup`. The deploy publishes to a
**new, clean folder** — `~/koje-frontend` — so your existing setup stays intact
as a fallback.

In cPanel → **Setup Node.js App**, edit the app and change:

| Setting | New value |
| --- | --- |
| **Application root** | `/home/thvfewic/koje-frontend` |
| **Application startup file** | `.next/standalone/server.js` |
| **Application mode** | Production |
| **Node.js version** | 20 (leave as is) |

Then click **Restart**.

The build is already sitting in that folder, so the site should come up
immediately.

**Never click "Run NPM Install."** The deploy ships finished dependencies
already; running install there can break them or run out of memory.

### If something goes wrong

Change **Application root** back to `/home/thvfewic/kojegroup` and restart.
Nothing in the old folder was deleted or modified.

---

## Then: try a real deploy

Push anything to `main`, or go to **Actions → Deploy → Run workflow**.

Watch the run. All green means it worked — the last step confirms your live site
responded.

If a step goes red, click it; the error is usually in the last few lines. Send
it to me and I'll sort it out.

---

## After setup, deploying is just this

```bash
git add .
git commit -m "your message"
git push
```

A few minutes later it's live. Watch progress in the **Actions** tab.

Opening a pull request instead runs the checks **without** deploying — that's
the safe way to test a change. Merging to `main` is what puts it live.

**To undo a bad deploy,** deploy good code over it:

```bash
git revert <the-bad-commit>
git push
```

---

## Already done — no action needed

<details>
<summary>What's set up and verified</summary>

- **Both workflows written** — [`ci.yml`](workflows/ci.yml) checks pull
  requests, [`deploy.yml`](workflows/deploy.yml) deploys pushes to `main`.
- **The SSH key pair** — created at `~/.ssh/koje_deploy`.
- **Build confirmed working** — all 18 pages compile, pointing at the correct
  production API.
- **Lint clean** — 0 errors, so CI won't reject your first pull request.
- **`.env.local` protection** — see below.

</details>

<details>
<summary>Why your server build was failing</summary>

Almost certainly `.env.local`.

`.env.production` holds your live API address. `.env.local` holds your local one
— and **`.env.local` wins over `.env.production`**. So if a copy ever reached
the server, the live site would try to reach a server on each *visitor's* own
computer.

The project defends against this by refusing to build when it sees a localhost
address in a production build. That refusal is very likely the failure you saw.

Two protections are now in place: the deploy deletes `.env.local` from your
server on every run, and the build stops before uploading if the files point at
localhost.

**Never upload `.env.local` to the server by hand.**

</details>

<details>
<summary>Why the build runs on GitHub instead of your server</summary>

Building needs more memory than a shared Truehost plan allows, so it gets killed
partway. GitHub's machines have plenty. Your server only receives files that are
already built and runs them — it never compiles anything.

</details>

<details>
<summary>What happens during a deploy</summary>

1. **Build** — GitHub compiles the site with your production API address
2. **Assemble** — copies in images and stylesheets (Next.js leaves these out by
   design; without this the site loads unstyled)
3. **Verify** — confirms the files point at your real API, not localhost
4. **Upload** — copies to your server, removing files no longer used
5. **Restart** — creates `tmp/restart.txt`, which is what cPanel's Restart
   button does
6. **Smoke test** — loads your site to confirm it responds, retrying for up to
   100 seconds since the app is slow to wake

Any failure stops the deploy there.

</details>

---

## If something breaks

| What you see | What's wrong |
| --- | --- |
| `Permission denied (publickey)` | Key not authorized (Thing 1, step 4), or wrong username/port |
| Deploy green but site unchanged | `DEPLOY_PATH` ≠ cPanel's Application root |
| Site loads but unstyled or images missing | The assemble step failed — check its log |
| Build fails mentioning localhost | An `.env.local` got onto the server |
| Smoke test fails but site works for you | `SITE_URL` is wrong, or your host blocks GitHub |
| `Host key verification failed` | `SSH_KNOWN_HOSTS` is stale — re-run the script from Thing 2 |
