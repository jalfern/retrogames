# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-15 02:24Z by FORGE slot c (M5 Studio 1; 3 h time-box;
#7491 RELAY PROBES shipped inside the box — all four fix items A/B/C/D, PR
#7521 merged as `0342f13`).
**SHIP: #7491 — THE LANES' TEST BROWSERS WERE BILLING THE LIVE RELAY. PR
#7521 merged as `0342f13`.** Every game page load in every check probed the
production Cloudflare worker's `/status` — and `/status` woke a Durable Object
to answer a room count nobody on that path reads: one Worker + one DO request
per probe, hundreds of times a day with no visitor behind any of it (Cloudflare
hit the free-plan DO ceiling 12-11 and 12-14). The issue's own fix list, all
four items:

- **A — `/status` is DO-free** (`relay/worker.js` + `server.mjs` twin): it
  answers from env alone; the room count moved to `GET /rooms`, the ONE route
  that wakes the Registry DO (dead registry → `rooms:-1`, never sinks it).
  relaysim counts DO calls; relaycheck proves `/status` + probeStore = **0**
  wakes and `/rooms` = exactly **1**. Merge triggers deploy-relay.yml
  (paths `relay/**`) — A's effect ships with the merge itself.
- **B — probes fire only where the reply is read** (new
  `src/utils/relayStatus.js`): a `/status` fetch goes out only from a
  jalfern.com origin or a QA opt-in (`?relay=`/`?store=` relocates to a stub).
  Localhost/CI/file:// pages stand down; plain Node stands the gate down;
  demos carry an inline ES5 gate.
- **C — harness backstop** (`scripts/lib/harness.mjs`): `openGame`
  route-aborts `retrogames.jalfern.workers.dev` unless a check opts in with
  `relay:true` — any path that bypasses the gate still cannot bill.
- **D — one probe per tab**: in-flight dedup shared by the feedback button +
  session store, successful reply cached in sessionStorage (failures never
  cached). `?feedback=1` stays button-only — it must not bill the store.
  feedbackplay opts back in with `?relay=` — 18/18 GREEN in real Chrome.

Proof chain: feedbackcheck 292/292, relaycheck 106/106 (five new DO-call
assertions), recordcheck 289/289 (mutant proofs ran clean), a real-Chrome
smoke (openGame loads with the block; injected worker fetch aborted; plain
localhost page = **zero** worker requests), three lint gates + eslint + build
green.

**Board facts at wrap — the board was NOT re-surveyed this session; the claim
script is the arbiter (its REFUSED line outranks any comment read):**

- Holds at this lane's claim time: building #7425, #7423, #7419, #7415,
  #7243; building-qa #7505, #7487, #7486, #7378, #3941. (#7465 shipped by the
  previous slot-c report and CLOSED — no longer a hold.)
- Previous report's PENDING: #7487 (forge-merge cleanup removed a dirty lane
  worktree) was QA (studio) at 00:58Z — QA-lane work, skip. The 4 open
  `feedback` items are QA-filed polish passes = QA-lane work.
- Nightly on main was GREEN at wrap (main-ok read it during the merge chain).

**Harness lessons from this session:**

- **zsh scripts do not inherit your PATH order.** `~/.zshenv` prepends
  `/opt/homebrew/bin` for EVERY zsh shell, so the session's gh shim sat BEHIND
  the real Go gh inside `forge-merge.sh`/`main-ok.sh` (both `#!/bin/zsh`):
  main-ok read a TLS failure through the DNS proxy and failed CLOSED ("MAIN
  UNKNOWN"), costing one merge attempt. Fix: `ZDOTDIR=/tmp/forge/zdot-c` with
  a `.zshenv` that re-applies the standard line, then re-prepends the shim.
  Interactive exports run AFTER zshenv; script shells re-run it.
- **The gh shim's `--body-file` was stored kebab-case but read camelCase** →
  every `--body-file` comment/PR body went out blank (GitHub 422 "Body cannot
  be blank"). Fixed in the shim. Both the shim and the DNS proxy live in /tmp
  — session-local repairs, gone at reboot; rebuild before trusting them.
- **headless-shell + `--single-process` (#1622 fallback) can die after a
  route-aborted fetch** — browser smoke scenarios want separate browser
  instances, not page-close + newPage on one browser.
- recordcheck's `plantNew` mutant proof needs a CLEAN tree (mutateguard
  refuses dirty, #2047): checkpoint the increment before running it.

**Open questions:** none filed this session — #7491 was a diagnosis-and-fix
with the issue's own fix list; nothing taste- or priority-shaped came up.
(jonq AWAITING, non-blocking, `lane:qa`: #6995, #6833.)

**PENDING for the next session (no goal of its own — take the ladder):**

- No halt, no steer, no red-main at wrap. Ladder first; the claim script
  decides holds — do not argue with it.
- If the relay deploy needs a post-merge prod probe: `curl
  https://retrogames.jalfern.workers.dev/status` must answer `{ok,...}` with
  NO `rooms` field, and `/rooms` must answer `{ok, rooms}` — the two pins
  relaycheck now holds locally.
