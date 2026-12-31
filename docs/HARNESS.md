# The harness — essays, suites, CI, and the forge loop

Moved verbatim from `AGENTS.md` on 2026-10-14. Per-game suite details live in each game's README.

> **Lane naming (#5094, Jon 2026-12-14):** lanes are named by machine and
> number — M3 Studio 1–3, M5 Studio 1–3, M5 mini 1, PC 3090 1 (the mapping
> table lives in `scripts/LANES.md`). This document predates the rename: its
> history sections keep the old vocabulary as written — "builder slot a–e" are
> the M3/M5 Studio lanes, "QA node studio / mini / gpu3090" are M3 Studio 3 /
> M5 mini 1 / PC 3090 1 — and the internal ids (slot letters, node names,
> launchd jobs, log files) stay behind that one mapping everywhere else.

### The harness must be able to fail — and a mutant that survives everywhere is a report about the code

Before blaming an unreproducible machine for a surviving mutant, ask what makes the mutated
line **run**. A cone-sampling mutant here stayed green at 60 fps, 32x and 64x, and was
written up as "the CI runner is the only box that sees this" — until `grep` showed the line
read `w.yawFrom` and nothing assigned `yawFrom`, so `slices` was always 1 and the mutant
compared an expression with itself. The fix it "proved" is reverted. Dead code carrying a
green test is worse than no code: it ships a causal story with it. (The real cause of the CI
red turned out to be four driver bugs: polling a suspicion meter the alert wipes, polling one
belonging to a raccoon in a sack, parking the courier inside the guard's grabbing range, and
"emptying a yard" by teleport when a patrol is a route and routes walk home.)

### The harness must be able to fail

Every suite here was green with bugs in it at first, so two mutations are tried by
hand before a Zork change is believed:

```bash
# 1. drop `|| inert` from the refusal rule          -> infinite re-open, Kitchen unreached
# 2. make darkness sticky (`this.dark = true`)       -> "a LIT lamp outranks the word dark"
# 3. hardcode `turnOn('lamp')` (the deleted WANT sin) -> "the game never said lamp"
# 4. fire needLight without a dark exit              -> "the goal formed from a hint"
npm run zorkcheck
# 5. make describeAfter match the heading by LINE instead of substring
npm run zorkuicheck   # MUST fail: 1 room mapped in the browser, 13 in Node
```

Three of those four **survived their first attempt**, and every survival was the same
diagnosis — the mutated line was unreachable, so the test never touched it: darkness
that the brain never walks into; a fixture that never entered the branch; an
experiment rule that could not run because the agent did not know what it was
carrying. **A surviving mutant is usually a report about the test, not the code.**

Fixing mutation 3's survival exposed the real bug: `p.inventory` only refreshes when
the game prints a carry list, which is only in reply to `inventory`, which this brain
never types — so it had no idea what was in its hands. It now tracks its own
`Taken.` replies (`held`), and the experiment it has always wanted to run finally
runs, and the game answers it:

Mutation 2 survived **twice**, and both reasons are the lesson: first the brain
never enters the dark, so a sensor lying about global darkness is behaviourally
invisible; then the probe said *"It is too dark"* while the detector matched only
*`it's dark`* — the fixture never entered the branch it was testing (and that regex
is why Zork's actual phrasing had been sailing past the sensor all along). **A
mutant that survives is usually telling you the test never got near the code.**

```
> turn on elongated brown sack
  If you wish to burn the brown sack, you should say so.
```

## Self-verifying (vendored test harness)
The visual + audio verification loop lives **in the repo** under `scripts/` so any
model/machine can reproduce it (it is not an external tool):

| Script | What it does |
|--------|--------------|
| `scripts/shot.mjs` | Screenshots the dev server and drives the game through `window.__marioTest` (via `playwright-core`). #1622: launches through `lib/chromeboot.mjs`'s ladder — system Chrome, then `--single-process`, then the bundled headless shell — so lanes get shots even on nodes with no Aqua GUI session. |
| `scripts/chromesmoke.mjs` | #1622 session-start smoke (~1 s): boot a browser, shoot a blank page, close. Verdict lands in `/tmp/forge/chrome-smoke.json` and rides the warden's pulse as `shots=ok(mode)` / `shots=broken(reason)` — dead screenshot capability is announced, never silently skipped. `--pulse` prints the field. |
| `scripts/chromesmokecheck.mjs` | Pins chromeboot's ladder order/caching and the pulse field, and proves the fallback live (bogus channel still boots) plus the pulse telling truth about a broken status file. |
| `scripts/audcheck.mjs` | Starts the game and asserts the chiptune engine steps + produces an `AnalyserNode` signal; exits **non-zero** on failure (CI-friendly). |
| `scripts/verify.mjs` | Runs the browser suite and summarises; non-zero exit on any failure (`npm run verify [-- --full]`). |
| `scripts/mariocheck.mjs` | Title/menu/touch regression: lone Shift must not start, `?`/OPTIONS open the menu, keys 1–4, BACK/ESC, gamepad hidden on menus. |
| `scripts/autopilotcheck.mjs` | Mario option 3 must clear 1-1 twice: as it plays (must reach Fire Mario) and with fire taken away (must jump the plants). |
| `scripts/plantcheck.mjs` | Piranha plants: cycle, hitbox == emerged part, hurts only when out, safe when retracted, never stompable. |
| `scripts/levelcheck.mjs` | Geometry audit of every world in `LEVELS`: no pit wider than a running jump, a landing chain that actually reaches the flagpole, every firebar clear of the tilemap, lava over real holes. Catches the one level bug a screenshot cannot — a jump that is simply impossible. |
| `scripts/evocheck.mjs` | Mario option 4 must learn (clean cold-start fitness after 60 gens, and ≥1.5x its own gen-1 — the ratio is the real gate, the GA is stochastic; post-#107 `evoTrain` goes through `startEpisode` so fitness is per-episode, not cumulative coins) and its HUD must actually render. |
| `scripts/evoprobe.mjs` | Per-genome scalpel: one episode with a named/random/evolved controller → `maxCol`, jumps, trace. |
| `scripts/lib/harness.mjs` | Shared plumbing: dev-server preflight, Chrome launch via `lib/chromeboot.mjs` (`SHOT_CHANNEL` + #1622 fallback ladder; the booted mode lands on `browser.__bootMode`), DEV-hook wait (`openMario`, or `openGame(browser, { hook })` for other titles), pass/fail `Report`. |
| `scripts/fpscheck.mjs` | IronKeep (the FPS): key-gated reachability audit of all three halls, then a driven play-through — collision, doors and keys, hitscan, pathfinding without line of sight, lives, the Warden, reaching `win`, and a frame-time budget. |
| `scripts/keepplay.mjs` | IronKeep feel probe: real key events only (no frozen-frame shortcuts), so input-path bugs that deterministic stepping cannot see — a quick tap swallowed between two 60Hz samples — still show up. |
| `scripts/heistcheck.mjs` | Raccoon Heist **in Node** (no browser): every job's carved grid audited for reachability of the cart, the gate, every marker and every coin; that each locked door is *load-bearing* (run the reachability twice, once with doors shut — the difference is the proof); patrol routes that actually walk; torch beams that cross floor; cover within two cells of every loot pile; and the stealth model itself. `--map N` dumps a job as ASCII, `--mutate` seals the vault and requires the audit to complain. |
| `scripts/heistplay.mjs` | Chrome **plays** job 1: walks with an actual thumbstick vector, steals, delivers, chews a vault, stands in a torch beam until bagged, chews a friend loose, empties the cart, escapes. Asserts the cast is a visible mesh in the scene graph (the cast once passed every numeric check while never being added to the scene), that the verb shown is the verb that fires, that every verb has a *mesh* where it points, and that a rescue takes under 4 s. **Every wait is `window.__simSleep(worldSeconds)` and every budget is `window.__gameTime()`** — the driver waits in *world* seconds, because `setTimeout` measures the runner: ten CI reds came from waiting a wall second and asserting a game second. `--throttle N` runs the whole suite on a deliberately slow CPU, and on CI it drives the
  documented `?lite=1` pipeline at 640x426 because the runner rasterises in software and drew
  **1 fps** at 1100x700 with shadows. It counts the *pound*, never `probe().caged` (being caught hands you the next raccoon, so the one you are watching is free again a frame after a good arrest), and it fills the pound to two itself rather than letting the rescue section loop over an empty list. |
| `scripts/heistclock.mjs` | One line per CDP CPU throttle: `1.00x loop 1.00x job @ 60 fps`. This is the instrument that turns "CI is red, local is green" into a number — with the old five-tick catch-up cap it read **0.59x @ 7 fps**, i.e. the heist literally ran at half speed and every check in seconds became a measurement of the machine. Measures loop time (`st.t`, which advances even on menus) *and* the job clock separately, and refuses to assert a ratio below 4 fps rather than reporting a slow box as a broken game. |
| `scripts/heistmutate.mjs` | The mutation harness for the above: fourteen mutants (a mutant may carry `throttle: N`, because the camera-floor overshoot literally does not exist at 60 fps), each one a previously fixed bug put back by an anchored text swap, each run through the real `heistplay`, each restored from a `/tmp` copy (never `git checkout` on a dirty tree). Exits non-zero if any mutant survives, i.e. if a check has quietly stopped touching the code; an anchor that does not match is a **failure**, not a skip, because a silently skipped mutant is a green suite that tested nothing. `--dry` re-checks the anchors. One mutant is *equivalent* and documented in its header (the camera-floor overshoot — unreachable at any frame rate `heistplay` runs, covered by the escape check); an earlier one (hiding a lock with `visible = false`) was a lie about being equivalent and is now a real gate. |
| `scripts/cornerprobe.mjs` | Answers "is the player inside the level?" with numbers instead of an opinion. Walks a raccoon into the worst corner in job 1 under a CDP CPU throttle, sampling every mesh in range each frame with a **signed depth** (metres past the collider edge, positive = outside), so "the mesh is too big" and "the simulation fell behind" become different, checkable claims instead of vibes. Reports the walk in **world** seconds, never wall (`frames=`). |
| `scripts/zorkpulse.mjs` | The Zork equivalent, and the instrument that found the double-driver bug: one line per second of wall time from the loop's own counters — exchanges closed, seconds since the last one, whether the interpreter is at the prompt, ticks, failures, idle, the command→prompt median. `en=Y` with `frz` climbing means the actuator is waiting on nothing (a bug); a large `med` with `frz=0` is simply a slow box behaving correctly. Not a gate — `zorkuicheck` is. |
| `scripts/aicheck.mjs` | The **spine's own contract**, in Node, ~1 s. No brain exists yet, so `AgentLoop` is driven by fake brains that reproduce the failures this repo has already lived: an unknown skill must be **rejected and counted** (not thrown, not ignored), a brain that stops advancing must trip the watchdog and then stop *with a reason*, a throwing skill must not kill the loop, a brain with no move must stop rather than spin, every `Percept` field must ship a confidence defaulting to 0 (never a hole), and a title that declares no sensors must get no arm to advertise. |
| `scripts/zorkcheck.mjs` | Zork **in Node** (no Chrome, no dev server), two phases. **Seams:** every command the scripted walk sent was legal, `open window` proved **by prose** (`nailed and boarded` before, absent after — a score bump is not proof, that move is worth 0 points here), a complaint does not invent a room, reading the leaflet does not invent a room, darkness detected, a refused move classified `blocked` not `moved`, no Glk/VM error. **Brain:** mounts the real `ZorkExplorer` in the real `AgentLoop` and asserts its invariants — never re-entered a dark room unlit, never died, never said a word the parser rejected, every merged room noticed (`splits`) and reported, ≥10 rooms mapped, and it stopped **with a reason it states**. `--map` prints the map the agent believes; `--trace` prints `verdict > command > first line of reply`. **Prose phase (2a):** grades the **first sight** of a room — Zork prints a long description once and never repeats it, so knowledge must be caught or re-`look`ed — and asserts the game's own exit labels were read: `west, up, down, east out, dark: up, down`, with west **not** dark, which is per-clause attribution (per-sentence would teach the agent to fear the lit way out). Also pinned: darkness **clears** when the light does, and a **lit lamp outranks the word "dark"**.
| `scripts/zorkuicheck.mjs` | The AI behind a **real button**, in a real browser, driven only by one mouse click and one keypress. Budgets are in the agent's **turns**, not the wall (`untilRooms` keeps waiting while turns keep arriving, and the wall is only a stall detector), arbitration is sampled N times with the loop demonstrably driving instead of glimpsed once, `--throttle N` reproduces a busy CI runner, and a stalled loop dumps its own diagnostics into the failure line instead of just `1 rooms`. Asserts the affordance exists (a badge with no control is a brain nobody can start), that it plays **by itself** after the click (a check that watched the key turn instead of the car move passed while the map sat still), that the input field is disabled while it drives so no keystroke lands inside a half-typed word, that **one key takes the keyboard back and it never creeps back**, and that it prints what happened. This is also the only gate whose transport matches production: the Node harness hands the sensor newline-separated replies, the browser hands it Glk **chunks glued together**, and a parser that assumes its transport's shape (see `describeAfter`) maps 13 rooms in Node and 1 in the page. |
| `scripts/prodsmoke.mjs` || The same titles against the **production build** (`vite preview`, port 4173). Every other browser check runs against `npm run dev`, where Vite resolves `/retrogames/...` for you and `import.meta.env.DEV` grants the `__*Test` hooks — so the shipping bundle had never been driven. This one has no hooks: it proves the emulator is fetched exactly once under `/retrogames/` (never `retrogames/retrogames`), that non-DOS titles never download js-dos at all, that the canvas survives readback outside dev, and that **real** keyboard input moves Graham and types into the Z-machine. Asserts contracts, not chosen futures: `north` may legally be answered "The way is blocked", so the check requires an echo + a reply + a `LOOK` description. |
| `scripts/doscheck.mjs` | The seams every DOS/IF title depends on: js-dos boots under the dev server (it did not — see Gotchas), the keyboard handler is captured off `window`, the framebuffer is *readable* (not composited-and-cleared), ESC gets past the AGI copy-protection box, injected arrows move Graham, and Mario still renders **without** downloading js-dos. Retries frames because AGI legitimately fades through black. |
| `scripts/slotcheck.mjs` | The #494 player-slot law, in Node: **same seed + same per-player pad streams ⇒ same state hash, whatever produced the pads.** Gauntlet seeds run 600 ticks with the cpu seat (`partnerPad`) while a scripted model drives seat 1; the recorded seat-2 pads are then replayed through model seats and the hash is compared every tick. Bubble Bobble runs both seats cpu (planner Bob wrapped as pad emitters) for 900 ticks and replays them through model seats. Also pins the layer itself: off idles, unknown kinds throw, human reads its #492 slot pad, model drains its pushed queue and idles dry, remote is reserved (transport answers, unwired it idles). `--mutate` drops one **live** pad mid-replay and must see divergence; breaking `padFor`'s model queue turns the suite red (4 fails) — the checks have teeth. |
| `scripts/lib/outcap.mjs` + `scripts/outcapcheck.mjs` | #6194 — AGENTS rule 9, enforced by the harness instead of lane discipline: `cmd \| scripts/lib/outcap.mjs` (or `outcap.mjs -- cmd`) caps any single line over 2000 chars (`…[N chars cut]`, counted in code points so multibyte never splits), drops base64/minified lines (≥500 chars at ≥95% `[A-Za-z0-9+/=]` density) to ONE short marker, and keeps the FULL output under `FORGE_OUTCAP_DIR` (default `/tmp/forge/outcap`) — the marker names the path. Short output passes through untouched with no marker and no disk write; `-- cmd` mode propagates the child's exit code. Both lane wrappers (forge.sh / forge-qa.sh) export the dir and point the prompt at the filter. The gate proves the #6194 done-when: a 100 KB base64 line reaches context as one short marker line, full copy on disk — plus the cap boundary (499/500), CRLF, astral-plane code points, exit codes, and the wrapper wiring pins. |

```bash
npm install                 # installs playwright-core (no browser download)
npm run dev                 # in another terminal
npm run shot -- --out scripts/.shots/fire.png --eval "window.__marioTest.setPower('fire');window.__marioTest.teleport(6)"
npm run audcheck            # PASS/FAIL on the audio engine
npm run verify              # the whole browser suite
npm run evoprobe -- --preset pitwide-run --trace
npm run fpscheck            # IronKeep audit + play-through
npm run zorkcheck           # Zork agent in Node (no browser) — also a CI merge gate
npm run doscheck -- --quick # Zork + King's Quest seams in Chrome (--quick skips Ultima/Mario)
```

- **Prereqs:** Google Chrome installed (harness uses `channel:'chrome'`, no download).
  Override with `--channel chromium` after `npx playwright install chromium`, or set
  `SHOT_CHANNEL`.
- **`scripts/.shots/` is for captured images ONLY — never a script.** It used to be
  gitignored wholesale, which silently swallowed ten driver scripts written during
  iterations 11–13. The ignore now covers `*.png`/`*.jpg` only, so a stray `.mjs` shows up
  as untracked instead of vanishing. Harness code is tracked code: put it in `scripts/`
  and give it an npm alias.
- **DEV-only:** `window.__marioTest` exists only under `import.meta.env.DEV`, so the harness
  must target the **dev server**, not the production build.
- Options: `--url --out --eval --steps --w --h --settle --prewait --channel --no-start`.
  `--steps` is a JSON array of `{down|up, wait}` for real keyboard input.
  `--no-start` skips the initial keypress, so attract/menu shots are possible.

### Key TAPs vs held presses (#9541)

`keyboard.press()` is a TAP: keydown and keyup fire back-to-back, and both can land
entirely between two rAF frames. A game that decodes keys per frame from a held-keys
set (`keys.add(e.code)` on keydown, `keys.delete` on keyup, sampled in the loop)
never sees the tap — the press is real for the page and invisible to the sim. Two
failure shapes, one worse than the other:

- **"DOES something" legs fail randomly under load** and read as flaky advisory
  noise — rule 3 then says rerun once and move on, and the race stays.
- **"DOES nothing" legs pass VACUOUSLY**: "A inside the gate does not rise" passes
  because the press never registered at all. A vacuous pass is worse than a red one.

The fix idiom — a held press that outlives a frame, then wait on the observable,
never a fixed settle (reference: `emberwoodcheck`'s fixed legs, #9374 / 3dcdb22):

```js
await page.keyboard.down('KeyK')   // the shell decodes keys per frame from the
await page.waitForTimeout(120)     // held-keys set, so the press must be HELD
await page.keyboard.up('KeyK')     // across frames to be seen at all
await page.waitForFunction(() => window.__emberwoodTest.state().bubble, null, { timeout: 5000 })
```

Measured under load 12.7: tap -> the sim never saw the press; held -> fired every time.

**Which keys are racy is a property of the HANDLER, not of the key.** Event-driven
handlers — attract-start ("any key"), screen transitions, menu cursors — fire on the
keydown event itself and are immune (MarbleMadness is entirely event-driven; SSX's
select screen handles Space/arrows in `onKeyDown` and only reaches `keys.add` during
play). Per-frame samplers (`readPad`-style: steer / throttle / jump / grab read from
the held set each frame) are the vulnerable class.

**Audit (Dec 2026, #9541):** every `*check`/`*play`/`*drill` script that taps keys
was audited against every game that decodes a held set — ArenaArchery, Beezee,
CivilizationV, Dogfight, Emberwood, Lemmings, LunarLander, MarbleRush, MarbleMadness,
OutRun, RaccoonHeist, RobotLab, SSX, SaveTheFamilies, SmashTV, Tempest, TidalRush.
Verdict: **no proven-racy leg.** Every tap targets an event-driven handler (attract
start, select confirm, menu cursor); every in-play held key uses the held idiom
(`down`/`up` around the action) or a `waitForFunction` poll. The scripts for the most
exposed titles (Beezee, MarbleRush, OutRun, RobotLab, SaveTheFamilies) tap zero real
keys — they drive through sim hooks. The one proven instance (Emberwood, #9374) is
fixed and is the reference above.

The standing rule for a new leg: **classify the target key by its handler before
choosing the idiom.** Tap = event-driven transition (screen change, menu pick,
attract start). Held = anything the loop samples per frame. When in doubt, hold —
the held idiom fires event-driven handlers too (the keydown event still happens),
and only the tap has a silent failure mode. The exception is a NEGATIVE leg
("a press does NOTHING"): a tap that never registers proves nothing, so a negative
leg on a held-decoded key must first prove the same press CAN fire the observable
(or drive the negative through a sim hook) — otherwise it is vacuous.

### CI
`.github/workflows/ci.yml` scopes work per changed file (#601); `nightly.yml` runs
everything. The scope table lives in `scripts/checks.mjs` (one source of truth:
`ci.yml` gates on it, `scripts/ciscope.mjs` turns a diff into gate keys,
`scripts/run-checks.mjs` replays the whole table with mutants nightly —
`node scripts/ciscope.mjs --selftest` fails if the table references a dead alias).
Since #1387 the table is self-pinning: ~25 checks read the raw TEXT of script
files (`read('scripts/telemetry.sh')` & friends), and scripts/** was docs to the
classifier — so #1299 rode through with a stale pin and reddened main for a day.
`checks.mjs` now derives `PINS` from the checks themselves (every file-path
literal read by a CI-run check maps to the scopes that execute it, and a check
script maps to the scopes that run IT); `classify()` refuses to call a pinned
file docs. `--selftest` re-derives the map on every PR — including docs-only
ones — and fails on an empty derivation, a lost anchor (`telemetry.sh`,
`main-ok.sh` → core), or any pin whose file classify still calls docs.
The list is derived, so it can never go stale itself.

| Job | Trigger | What it does |
|-----|---------|--------------|
| `scope` | every PR | diff vs base → `docs` flag + gate-key list (shared code or an unknown `src/games/<Dir>` fans out to everything). |
| `static` | every PR | required check (branch protection). Scoped lints/checks per the table, plus the touched game's mutant legs when the `PR_MUTATES` table (scripts/checks.mjs) measures them under the ~2-minute runner budget (#6193 — the over-budget legs stay nightly-only); shared code runs the full set; docs/scripts-only PRs run only `ciscope --selftest` (< 1 min) — unless a changed file is **pinned** (below). |
| `smoke` | every PR | the per-game real-key smokes for the touched games (+ `vpadboot`/`tapstartcheck` on shared changes). Advisory: a flake means `gh run rerun <id> --failed` once, then move on — never fix-in-a-new-PR, never wait on it. |
| `verify` | **manual** (`workflow_dispatch`) | boots `npm run dev`, runs `npm run verify -- --full` (audcheck + mariocheck + autopilotcheck + plantcheck + levelcheck + aicheck + zorkcheck + fpscheck + evocheck + doscheck), then builds and `npm run prodsmoke` against the production bundle; uploads `scripts/.shots/`, dumps the vite/preview logs on failure. |
| Nightly `full-static`/`full-smoke` | schedule + manual (`only` input) | every lint, every check with `--mutate`, `build`, then the whole smoke set on main. A red night files/refreshes one issue and **freezes merges** until green. A manual dispatch with `only="a,b"` (#6271) runs just the named static-tier checks — the targeted clear-red path; the browser tier skips and `report` still delivers the verdict. Verdict jobs only (#1358): advisory perf — `shoreperf-nightly.yml`, same cron, own concurrency group — lives outside, because GitHub ends a run `cancelled` when a job cancels at scheduling even with `continue-on-error`. |
| `plaicraft-grade-nightly.yml` / `plaicraft-witness-nightly.yml` | schedule + manual | advisory (#1358), own concurrency groups, no freeze either way. Grade: replays + claps new store takes nightly (DORMANT without the `JON_KEY` secret). Witness: the strict `plaicraft:clap -- --witness` run — line-3 machine evidence for #1711 on a runner that is quiet by contract, which this box has never been all week; the stamp to quote is `line-3 machine evidence: YES`. |

Pushes to `main` no longer re-run CI — the merge commit is the tree the PR just
proved; main's full proof is the nightly. Before ANY merge a lane runs
`scripts/main-ok.sh` (red nightly = freeze; the flaky heist nightly only warns).

```bash
scripts/main-ok.sh                        # merge-freeze check (rule 5) + #3013 preflight:
                                          #   WARNs when `main` is checked out in a linked
                                          #   worktree (that is what kills gh's cleanup below)
scripts/forge-merge.sh                    # #3013: the whole rule-5 merge — main-ok → wait
                                          #   `static` → squash-merge → complete the cleanup gh
                                          #   skips when a squat made its local bookkeeping die
                                          #   (remote-branch delete, re-detach, safe reap).
                                          #   Exit = PR *state*, not gh's exit code (#2975).
                                          #   #3120: unknown check states (gh exits non-zero —
                                          #   "no checks reported" — or the state is empty) keep
                                          #   the wait going; only SUCCESS merges, red refuses,
                                          #   and a check that never reports times out refused.
                                          #   #3269: a dropped `pull_request` event leaves the
                                          #   rollup empty forever too, so after two silent polls
                                          #   the verdict comes from the check-runs API at the
                                          #   current head sha — an explicit conclusion still
                                          #   gates both ways, silence still refuses, and the
                                          #   log names the source of the verdict. #11226:
                                          #   "the API" means the PR's OWN suite — check-runs
                                          #   map to run events via check_suite.id and only a
                                          #   pull_request run's static can satisfy the gate (a
                                          #   workflow_dispatch run's success is advisory;
                                          #   #11202 proved the gate refuses it). A base-branch
                                          #   -policy merge refusal reruns the PR's own run once
                                          #   and re-waits.
                                          #   worktreepurge keeps main-squatters ('pushed,
                                          #   unmerged'); this is their only exit besides Jon.
scripts/ci-reattach.sh <pr>              # #7267: recovery for a PR with zero Actions
                                          #   runs at its head sha. The common cause is
                                          #   a DIRTY PR: GitHub builds pull_request runs
                                          #   against refs/pull/N/merge, and a conflicting
                                          #   PR has no merge ref — no run is ever created
                                          #   (STATE.md-only PRs conflict constantly).
                                          #   #11319 (2026-12-26): six "dropped"-trigger
                                          #   retries on PR #11277 were this one dirty PR —
                                          #   run the script BEFORE any trigger retry.
                                          #   The script diagnoses dirty (→ rebase onto
                                          #   main; the fresh synchronize attaches by
                                          #   itself) and, for a clean-but-dropped PR (the
                                          #   #3269 pattern), dispatches ci.yml with the
                                          #   `pr` input — the scope job reads the PR's own
                                          #   file list from the API, so the run is scoped
                                          #   like a real PR run (docs-only: <1 min). The
                                          #   dispatch buys verdict visibility only: #11226 —
                                          #   a dispatch run's static never flips the merge
                                          #   gate, so the PR's own pull_request run must
                                          #   report (re-push, or gh run rerun <id>). No-op
                                          #   when runs already exist.
                                          #   forge-merge.sh refuses a dirty PR at once
                                          #   instead of freezing into its timeout.
scripts/redmain-verify.sh                 # #6271: clear a red main in minutes, not 2-3 h.
                                          #   Same DECIDED verdict main-ok.sh reads, failed
                                          #   labels out of the red run's log, validated with
                                          #   `run-checks.mjs --plan --only`, then dispatches
                                          #   nightly.yml `only="..."` (static tier only).
                                          #   --status diagnoses, --wait blocks to the verdict,
                                          #   --labels skips log extraction, --force queues
                                          #   behind an in-flight nightly. rc 4 refuses a
                                          #   checkout whose run-checks predates --only.
node scripts/mergecheck.mjs               # sandbox replay of the trap: fake gh merges
                                          #   server-side then dies on `'main' is already used
                                          #   by worktree'; scenarios A-O (clean reap, dirty
                                          #   squat preserved, nothing-merged touches nothing,
                                          #   deep half-cleanup, on-main guard, late-CI waits
                                          #   then merges only after SUCCESS, never-reports
                                          #   refuses, red refuses, #3269 silent-rollup + API
                                          #   verdict legs, #4280 decided-verdict reads, #4977
                                          #   transport fails closed, #5713: a stale same-name
                                          #   merged PR is refused — branch tip must equal the
                                          #   PR's headRefOid, and once the branch is gone a
                                          #   fresh mergedAt must prove the merge — plus the
                                          #   full-success regression guard). Q-Z extend it:
                                          #   #7642 superseded-CANCELLED legs (Q-T), #11226
                                          #   dispatch-run statics never merge on the silence
                                          #   (X) or CANCELLED (Y) path, and a base-branch-
                                          #   policy merge refusal reruns the PR's own run and
                                          #   retries once (Z). AA extends it: #11319/#7267 —
                                          #   a dirty PR (mergeable=false + silent rollup)
                                          #   refuses at the first poll with the rebase
                                          #   recovery: never merges, never waits out the
                                          #   timeout.
                                          #   Mutate `state !== 'MERGED'` -> C reds; restore
                                          #   the #3120 fall-through -> F+G red (#3120); drop
                                          #   the `// ""` rollup normalize -> I+J red (#3269);
                                          #   drop the #5713 tie -> M+O red; drop the
                                          #   pull_request suite filter in api_verdict -> X+Y
                                          #   red (#11226); neuter the retry's rerun -> Z red;
                                          #   neuter the dirty-PR mergeable read -> AA red
                                          #   (#7267/#11319).
node scripts/watchcheck.mjs             # the WATCH key, driven in Chrome (#1624; browser suite)
                                        #   --throttle N reproduces nightly tick debt on one pilot (#2036)
node scripts/watchrespawncheck.mjs      # #2278: respawn recipe survives tmp_cleaner (macOS
                                        #   deletes /tmp files at -atime+3 -mtime+3 -ctime+3, 00:00
                                        #   daily); + #1259's pane-respawn e2e; sandboxes under
                                        #   FORGE_WATCH_SESSION, skips green where no tmux/zsh
node scripts/watchbudgetcheck.mjs         # #2036: tick-scaled resume budgets, pinned deterministically
node scripts/nightlyverdictcheck.mjs    # the verdict workflow stays advisory-free (#1358)
node scripts/worktreepurgecheck.mjs     # #2279: lane worktree auto-cleanup — unit table + real-git
                                        #   sandbox + dirty-guard mutant (all tmp-only, self-cleaning).
                                        #   The tool (scripts/worktreepurge.mjs) removes ONLY provably-
                                        #   landed, clean trees via `git worktree remove` (never --force);
                                        #   dirty, unpushed, open-PR, detached-off-main, .mutant-running,
                                        #   lane-sat-in AND live-session-home worktrees are kept, capped 6/run.
                                        #   #12788: the opencode store (session_v2.directory) is the session-home
                                        #   witness — a tree that is the recorded directory of an ALIVE session
                                        #   (incl. moved-into sessions the cwd witness cannot see) keeps;
                                        #   stale/archived/idle rows do not. Warden
                                        #   tick step 5c runs it with --run against the main checkout.
node scripts/muteguardcheck.mjs         # #1359: killed --mutate runs restore every planted file
                                        #   #7465: public/replays/** output is no-man's land
                                        #   (canary + guard live kill tests + wiring audit of all
                                        #   disk-mutating checks; --mutate adds a guard-disable mutant)
node scripts/ciscope.mjs --selftest     # proof the scope table is honest
gh pr checks --watch                      # all checks on your PR
gh workflow run ci.yml --ref <branch>     # opt into the browser suite
gh run download <run-id> -n mario-frames  # grab the captured frames
```

**Clearing a red main (#6271): verify the failed checks only, not the whole night.**
One owner (#6192): the warden files a `RED MAIN: <check>` issue on the first red
nightly and the QA studio lane owns the fix; every other lane keeps building — no
lane re-runs the failing check but the owner.
Rule 5 freezes merges on a red nightly, but `forge-merge.sh` itself runs `main-ok.sh` —
so the fix that clears the red cannot merge through the normal path, and proving a fix
cost a full nightly replay (2–3 h, mutants included). The targeted path breaks that loop
in three moves: (1) the fix PR lands like any PR — only `static` gates it; while the
freeze is up, the clear-red fix itself merges with `gh pr merge <n> --squash` once
`static` is green, the sanctioned exception to forge-merge (the freeze exists to stop
*stacking* onto a broken main, not to block repairing it; precedents #5874, #5890,
#6155, #6225). (2) `scripts/redmain-verify.sh` reads the red night's own log for the
failed labels and dispatches nightly.yml with `only="..."` — `run-checks.mjs --only`
replays exactly those checks in their nightly form (mutant args included), rejecting
unknown or browser-tier labels before running anything; `--selftest` runs on every PR's
`static`, so the tier is proven like everything else. (3) A passing targeted run is the
newest DECIDED verdict on main, so `main-ok.sh` lifts the freeze with no change to it —
the scheduled nightly restores the full proof. A targeted run that stays red re-prints
its own failed labels; loop from (1).

**Event-delivery blackouts (#2666): GitHub goes silent and rule-5 waits spin blind.**
On 2026-11-18, ~03:29–04:01Z GitHub delivered zero `pull_request` events repo-wide: PRs
opened/reopened/pushed in the window registered no check suites (`gh pr checks` → empty;
`commits/<head>/check-runs` shows only stale entries) and Vercel went silent too — the App
*deliveries* were down, not the runner queue (`workflow_dispatch` ran jobs to completion
throughout). The rule-5 merge loop polls `gh pr checks` for `static`; with no suite at all
`.state` is `null`, so the loop spins silently to timeout while main's nightly stays green.
Diagnose before you push: is the newest `pull_request` run from your minute?
`gh run list --limit 5 --json event,headBranch,createdAt` — if it predates your push, do
**not** keep pushing probes (each queues a delivery that won't land either); checkpoint per
the LANES.md hard rules, cite #2666, and retry the land next session. The per-PR twin of a
blackout is a DIRTY PR, and it looks identical from the lane side: a conflicting PR has no
merge ref, so zero runs ever attach (#7267, rediscovered as #11319 — six "dropped"-trigger
retries on PR #11277 before a rebase resolved it in seconds). Diagnose per PR before any
trigger retry: `gh pr view <n> --json mergeable` — `false` means rebase onto origin/main,
not another attempt; `scripts/ci-reattach.sh <n>` does the same read and names the recovery.
Recovery marker: once
deliveries resume, a same-SHA force-push (`git push --force-with-lease origin <branch>`)
re-fires `synchronize` and the suite registers within seconds — nothing is stranded; every
open PR still had `static` on its head when the 15:08Z sweep closed #2666. The repo-side
twin of this failure — a ci.yml that yields zero check-runs — is already guarded (#1676:
`ciyamlcheck` fails loudly, `shimcheck` locks the merge-loop vocabulary); a platform-side
blackout is not repo-fixable and stays a runbook line, not a harness.

The browser suite is manual on purpose: headless audio on a shared runner is the flaky
part. Promote it to `pull_request` once it has been green a handful of times.

Repo-wide `npm run lint` is deliberately *not* a gate: ~740 pre-existing errors in the
DOS/IF adapters would make it permanently red. Widen `lint:mario` as those get fixed.
`lint:ai` exists so the AI spine and its harness are covered *now* rather than whenever
that tail is cleaned up.

> **New machine / CI bot:** pushing `.github/workflows/*` needs the `workflow` OAuth
> scope, which GitHub hard-blocks otherwise. Check with `gh auth status`; add it with
> `gh auth refresh -s workflow` (gh ≥2.40 — it was renamed from `auth refresh-scopes`),
> then enter the device code at github.com/login/device. Additive and reversible via
> `--remove-scopes`.

### Film strips (#1132): judge a visual PR in five seconds
`npm run filmstrip -- --game tetris --attach <pr>` runs one seeded replay
(`reset(seed)` + the game's fixed `contractGames` pattern, `scripts/lib/filmstrip.mjs`)
against base (`origin/main`) and head, each on its own vite dev server, photographs the
canvas at shared checkpoints through `frame()`, and composes a two-row strip: per-column
`state.hash` equality plus a native-resolution pixel diff. The verdict line is one of
*identical* / *identical up to draw jitter* / *visual-only change (hashes equal, N%
pixels)* / *SIM DIVERGED @ tick t* — the hashes, not the pixels, prove sim alignment
(WebGL draw jitter is real). `--attach` publishes the PNG under `strips/` in
jalfern/forge-telemetry (the same anonymous CDN pipe as report.json) and comments it
inline on the PR (issue fallback); shift notes may carry `strips:[{text,href}]`, which
`shiftreportcheck` pins to exactly that origin+dir and `/retrogames/forge/report`
renders as a section. The pure core (`checkpoints`/`verdict`/`telemetryPath`/`layout`)
is offline-testable; `npm run filmstripcheck` (16 gates) re-runs the browser loop on
tetris and embeds its own mutant — a capture at seed+1 must come back SIM DIVERGED.
Capture runs on dev servers because `__game` is DEV-only; a game with no PATTERNS
entry cannot join a strip; `--strict` exits non-zero on divergence for CI wiring.

### WebGPU shaders: in-place workgroup butterflies need read → barrier → write
An FFT stage that reads `a`/`b` out of `var<workgroup>` memory and writes **both** butterfly
slots is racing unless a `workgroupBarrier()` sits **between the reads and the writes** —
the stage-end barrier only orders writes before the *next* stage's reads. Butterfly partners
occupy each other's write slots, and a lane in another SIMD group can land its write before
its partner's read. The tell is **one-frame whole-surface corruption** in everything derived
from the transform (ocean.html shipped exactly this: spikes for one frame, gone the next —
never reproduce a deterministic way, which is why no CPU replica check could catch it).
Pattern for every stage loop:
```wgsl
let a = sm[idx];
let b = sm[other];
workgroupBarrier();   // all stage reads complete before any stage write
sm[idx]   = a + b;
sm[other] = twiddle * (a - b);
workgroupBarrier();   // all stage writes complete before next stage reads
```
`oceanfold` structurally pins the mid-stage barrier for both `cs_row` and `cs_col`; any new
WebGPU shader with an in-place butterfly (COMET DRIFT HD included, if it ever adds one)
should carry the same pattern — visual review alone will not see the race.

## The fake mic (#2709) — `npm run micprobe`

Headless Chrome 157 (macOS) delivers **zero MediaRecorder chunks** from a `MediaStreamDestination`
stream handed out by a `getUserMedia` override — the synth-mic trick every voice suite used since
#1247 is dead on that engine (probe matrix in the issue; `micprobe` re-runs it, prints the Chrome
version, and names the state before a suite red-herrings it). The replacement shape is Chrome's own
fake capture device fed by a baked WAV (`scripts/lib/fakemic.mjs`): hum + full-scale claps at exact
sample offsets, delivered through **real** gUM, so consent, MediaRecorder, opus, the tick clock, v2
assembly and the upload all run untouched on real bytes. Measured device priming: **+17.6 ms,
spread 0.2 ms** (folded into `PRIME_MS`). `plaicraft-clap` and `voicedrive` are migrated;
`claptestplay` got its per-schedule restructure in #2723 (one browser per clap schedule; the
device replays its file from 0 at every gUM, so retries keep their shape inside a launch). Honest-source rule: every run stamps its capture
source (`mic capture: fake-file (baked wav)`); a fake-file witness never launders as phone audio —
line 3 still closes on the audited human take. Under cross-lane load the recorder and rAF starve
together — that is why the clap drivers carry the #2205 quiet-box preflight: SKIP honestly, never
grade a starved box. `micprobe-nightly.yml` (advisory, #2725) stamps the GitHub runner itself each
night — the runner's chromium version + fake-file verdict posted to #2725 when they change — so a
runner-image engine bump is named before a suite red-herrings it.
`cooptakes` (#1711 S1, lane-run ~12 min) proves the co-op games' record path LIVE, phone-shaped
(SOS / BOMB DEFUSE / RALLY CO-DRIVER: consent gate, seed-birth recorder, natural game-overs,
relaysim round-trip, `plaicraft:evidence` replay, honest seat labels) plus the consent axes —
declined leaves the store untouched, voiceless lands silent v1, and `--mutant=strip` (sessionStore's
last-moment voice strip pinned to `[]`) goes red at exactly the audio gates. Until it existed the
co-op titles had rules pinned (recordcheck) and replay drivers (evidence) but no live drive.

## The Forge (autonomous game production)
`/forge` (route `ForgeBoard.jsx`) is the live progress board + request box: it reads the
`game-queue/building/shipped` GitHub labels, and "＋ PROPOSE A GAME" is a prefilled
new-issue link — anything Jon files joins the queue. The loop: **launchd**
(`scripts/com.jalfern.forge.plist` → `scripts/forge.sh`) runs `opencode run` at
09/13/17/21 with one instruction — execute `scripts/LANES.md` (the playbook: claim oldest
issue → build per conventions + a harness that can fail → the only allowed merge path →
verify prod → rewrite STATE.md). One game per session, 3-hour cap, stalled-loop exits.
**Idle has an order (#841, #6178):** claim miss → oldest unclaimed player `feedback` bug,
taken directly (player reports are game code — Jon, 2026-12-10; the QA lane's own `QA —` passes stay with QA) → flagship polish stage (`scripts/lib/idle.mjs`: first unowned "Honest gaps"
item of SSX/Emberwood/COMET DRIFT HD/Myst/DOUBLE DRAGON/R-TYPE (the last two
by Jon's answered #2795), skipping games QA holds `building-qa`, filed as
its own `game-queue` issue then claimed normally) → only then STOP. The pick logic is
pure Node; `jonqcheck` pins the order and skips.
**The builder hard cap (#8423):** "Time-box yourself to 3 hours" was only a
sentence until 2026-12-17 — slot a ran 7 h 40 min on #8253 holding its item,
because nothing could stop it. The QA lanes have had a real watchdog since
2026-10-14 (`QA_CAP_MIN`); `scripts/lib/capwatch.mjs` (spawned by `forge.sh`,
`FORGE_CAP_MIN` default 180) is the builder half, same mechanism: it warns the
session's log at cap−15 min, then at the cap saves the session's worktree
(commit+push — the QA watchdog's save-first rule; a `--mutant`-frozen tree is
never committed, #2047), releases the claim the session made (`claim dead` +
the `building` label off — the unified namespace's explicit release, so the
item is back in the pool at once) and ends the session. A session that ended
on its own is never capped (the liveness check runs before the cap check), and
another lane's claim or an old session's claim is never released by our cap.
`forge status` flags any builder session past the cap in plain words — the
watchdog should have ended it, and the flag names the pid to end by hand.
Gate: `npm run forgecapcheck` — sandboxed (fake gh, throwaway git repos, a
`sleep` stand-in, a fake HOME): a 1-minute-cap session ends, its claim is
released and the item says why. Proven able to fail: gutting the label-delete
or moving the cap check ahead of the liveness check reddens it.
**The warden** (`scripts/warden.sh`, launchd every 10 min) is a plain shell script, not an
agent: pulse line, trust gate + triage, kick an idle lane, `stalled` after 3
kicks with no progress. An empty queue no longer means sleep (#869): when a lane is
idle and its ladder came up empty, step 4b asks `scripts/idle-kick.mjs` — the same pure `flagshipStage`
pick over the README honest-gaps — and kicks only on `KICK`; `NONE` (every gap owned) leaves
STOP legal. Since #1615 the kick is per slot, not slot-a-only: `scripts/neverdry.mjs` answers
which free slots qualify (loaded, no step-4 target, past a 30-minute per-slot throttle in
`/tmp/forge/neverdry-<slot>.last`; helper + pure lib materialised from origin/main into /tmp
first, like sleepwatch — the lagging main checkout tree is not the prod path), each kick says
"never-dry: pick the weakest game" on the
pulse, and `forge.sh` passes the stage it saw into the session prompt. It never calls a model, so it never slows a lane or hangs on oMLX.
Test any change with `WARDEN_DRY=1 zsh scripts/warden.sh` (reads everything, changes nothing).
**Test windows (#8348):** a machine can leave the lanes for a fixed window to try one
model/setting/version change. `scripts/testwindow.mjs` (start/status/out/tick/runner/
end/history) owns the lifecycle — refuse-if-it-does-not-fit (probe: avail/swap/ceiling),
drain, apply ONE change, hard timebox, restore the SNAPSHOT, then proof = a real lane
session completing after restore. The registry `scripts/testwindows.json` names the
machines, the experiment shelf and the order (M3 Studio last); state and records live
under `/tmp/forge/` (runtime, never committed). The runner traps EXIT/TERM/INT but
SIGKILL fires nothing — the warden's `testwindow tick` (every tick, materialised from
origin/main like sleepwatch) is the rescue: runner-lost or expired → restore; a failed
restore keeps the window ACTIVE with attempts + error and alarms, never closes silent.
The drain rides one jq carrier (`TW_OUT`) that freeness, kick_lane, the QA loop and the
forge/forge-qa launch gates all read — fail-open everywhere (#7524 shape: a broken reader
never hides a window). Gate: `npm run testwindowcheck` (87 gates, fully sandboxed — fake
machine, fake lanes zx/zy, no ssh, no network; it runs the issue's own check: start a
window, SIGKILL the experiment halfway, assert the lane is back and a session completes.
Proven able to fail: gutting `outLanes`'s phase filter in lib/testwindow.mjs to count
`restored` windows reddens "THE LANE IS BACK").
**The daily log** (#516): `scripts/dailylog.mjs` cuts the day at 07:00 Pacific (DST-safe)
and pushes `log.json` to forge-telemetry with every telemetry tick — shipped (with
`docs/shots/issue-<n>/` screenshots), stalled, regressed (only `static` failures count),
waiting on Jon, private titles gated. `/forge/log` renders 14 days newest-first; the board
shows the live headline. Rules pinned by `npm run dailylogcheck`.
**The runway** (#1201): `scripts/lib/runway.mjs` estimates each lane's queue in build-days
(S/M/L keyword classes) over the trailing 14-day ship rate read from label lineage (closes
carrying `building` = Builder, `feedback` = QA — title-guessing is noise at ~45 merges/day);
under a day reads amber, zero queue reads `polish-only — self-directed`, zero rate reads `?`.
`scripts/runway.mjs` pushes it inside `board.json` (telemetry.sh materialises script+lib from
origin/main into /tmp — a stdin `node -` cannot resolve relative imports), the board shows it
at the top, and `jonq digest` prints the questions-digest body with the same line. Rules
pinned by `npm run runwaycheck`.
```bash
launchctl load ~/Library/LaunchAgents/com.jalfern.forge.plist   # install (after cp)
scripts/forge.sh                                                # force a session now
tail -f /tmp/forge/last.log                                     # watch a session
```

**Two builders + whole queue (#1258, Jon's steer 2026-10-31, 48 h trial):** the Studio runs
builder slots **a** and **b** (`forge.sh <a|b>`; identity "THE FORGE on slot a|b." in the
prompt — the QA-node trick, so locks/watch/status distinguish slots; ports 5173/5178; job
`com.jalfern.forge-b`, self-bootstrapped by the warden from origin/main — merging is the
install). One planner decides everything claimable: `scripts/lib/lanes.mjs` (pure) ranks the
builders' ladder games-first (corpse → steer → next → oldest game-queue → oldest feedback)
and gates the studio QA's queue-fallthrough (feedback first; then queue items only when they
outnumber free builder slots; flagship polish last). The warden evals the planner's output
(`/tmp/forge/target-<slot>` hands each slot its issue) and keeps per-slot stall counters.
One lane per issue is enforced at claim time by a UNIFIED liveness namespace —
`forge-claim.sh` (new) and `qa-claim.sh` both honour `FORGE (<slot>):` and `QA (<node>):`
claimed/checkpoint, 90 min, newest wins, loser yields — so QA building a queued title can
never collide with a builder (#878). The builder-slot QA spill (`forge-qa.sh builder`) is
parked while slot b is loaded (superseded; an unloaded slot-b job restores it). The 48 h
trial (#1258) ran from 2026-12-10 and was decided 2026-12-13 — Qwen4 kept the two-builder
fleet on a direct readout (#5094) — and #5440 retired its machinery: warden step 5b's
`studiotrial.mjs tick`, the `forge status` trial line, the step-4 verdict read and the
telemetry verdict/trial reads are gone. `studiotrial.mjs` itself stays only because
lanecheck still imports and pins its pure helpers. Visibility: `forge status` names
the Studio lanes (visible name, internal id in parens), watch.sh has a
BUILDER·B pane, the pulse line carries `builders=N/2`, board.json gains `slots` and
`/forge` renders the ⚙ SLOTS row (`floor.js slotsLine`, pinned pure). Gate:
`npm run lanecheck` (45 gates: planner order, slot assignment, QA-queue matrix, slotsLine,
trial verdict + wiring tripwires; flip `queueFree > freeSlots` to `>=` and the QA-steal
fixtures go red). Honest gaps: orphan-Chrome sweep only runs when slot a restarts idle
(shared per-script profiles), watch has no live-tap pane for slot b, the shift report counts
merges per lane (branch `forge/*` = builder regardless of slot) — filed for QA follow-up.

**M5 builder slots c and d (#6156):** two more builders (Jon, 2026-12-10) whose SESSION
runs on this Studio but whose MODEL runs on the M5 Ultra Studio (sfm5studio): oMLX serves
`http://100.65.45.116:8000/v1` over Tailscale, so the route survives the move to the
garage. `forge.sh` takes a|b|c|d and the LANES.md ladder names all four; a slot's identity
lives in its prompt ("THE FORGE on slot c|d."), dev ports are 5181/5182, logs land at
`/tmp/forge/forge-<slot><stamp>.log` (newest symlinked at `last-forge-<slot>.log`).
Inference goes through provider `omlxm5` in `~/.config/opencode/opencode.json`, which holds
the M5's OWN oMLX key (the omlxmini pattern — keysync never touches it; no script reads or
logs the value), with the repo `opencode.json` `.model` re-pointed at it
(`--model omlxm5/…`). No provider, or M5 unreachable (curl code 000), = the slot skips —
never a fallback to the studio's model. Warden step 4a kicks a free slot UNTARGETED
(`launchctl kickstart com.jalfern.forge-<slot>`; install = bootstrap from origin/main's
plist, RunAtLoad false — so merging #6156 is the install), deliberately outside
lanes.mjs's two-slot plan: no planner assignment, no never-dry stage (step 4a writes no
target file; a fresh (<20 min) hand-written `/tmp/forge/target-<slot>` is consumed by
forge.sh exactly like #1258's). Guards before every kick: halt, M5 answering, the slot's
own liveness (pgrep on the session pattern, `lane_driven` on 5181/5182, `slot_live` #3419
witnesses) and a 30-minute throttle (`/tmp/forge/m5kick-<slot>.last`; a future epoch holds
the slot until 30 min after it). Visibility only while `com.jalfern.forge-c` is loaded:
pulse gains a separate `m5=K/2` suffix (builders=N/2 still counts a/b), `forge status`
labels the session "M5 Studio 1 (slot c)", watch.sh gains BUILDER·C/D panes (HOST=100.65.45.116,
PROV=omlxm5) and the board SLOTS row counts c/d (total 4). Honest gaps: the panes show the
M5's oMLX health, not a live session stream (no tap provider for omlxm5), and c/d sit
outside the pulse builders count.

**M5 builder slot e (#7255, trial until 2027-01-08):** the third M5 builder, wired the same
way c and d are — one row of `scripts/lib/lanes.mjs`'s BUILDER_LANES table feeds the warden's
lane loop, the unified kick path, `forge status` and the planner (`--free-e` → `E_TARGET`;
never-dry `--ids` defaults to `a b c d e`). `forge.sh e`: dev port 5183, logs
`/tmp/forge/forge-e<stamp>.log`, tap :8018 (provider `omlxtape`, cloned from `omlxm5` at
launch), plists `com.jalfern.forge-e` + `com.jalfern.tap-buildere`, pulse `m5=K/3`. The
`omlxtape` provider entry and the first live session are Jon's side of the trial; removing
lane e afterwards is a table row, two plists and the forge.sh branches — nothing else
carries it.

**Aggregate throughput measured (#1299):** the #1258 trial report could answer "tokens/hr with
N streams" honestly. `tps.mjs` sums `tokens_per_second` over EVERY generating stream (was
`generating[0]`), reports `gen`/`p` (tokens in flight across streams), `n` (active streams)
and `tot` = the server's cumulative `total_tokens_served`; `telemetry.sh` appends
`ts/tps/slots` (slots now incl. qaStudio/qaMini) to `/tmp/forge/tokens.jsonl` at ~7-day
retention (telemetry.jsonl keeps only 24 h — too short for a 48 h trial). At report time
`studiotrial.mjs` pulls each box's `/admin/api/usage?range=7d` — hourly token buckets with
400-day retention, so the BEFORE window is measured from real counters, not extrapolated —
and adds per-box tokens/hr (every stream counted, Jon's RETRO chat included, with mean/peak
active streams from the ledger), sessions that hit their time box without shipping (span
= session-log name→mtime; unmarked builder logs before fleet-start were slot a, after it
are dropped not guessed; ships attributed by last claim lineage), and an hourly sparkline
chart with `|` marking fleet-on. Gates: `tpscheck` 17 (§3 all-stream math) + `lanecheck`
§B4 (usageWindow tz/fraction/coverage math, streamStats, boxMisses, spark, report faces,
old pre-#1290 report shape pinned word-for-word).

**The nightly bot (#1040):** contractcheck proves a game *boots 600 ticks*; nothing proved a
game can be *finished* unattended. `scripts/nightlybot.mjs` plays every contract game to
completion each night — seeded, stepped, headless, via `window.__game` — with a mulberry32 pad
policy pure in (seed, tick), so a failure line is reproducible with one command
(`NIGHTLY_ONLY=<id> NIGHTLY_SEED=<seed> npm run nightlybot`). Hard gates: zero page errors,
tick advances every step, `reset(seed)` lands at tick 0 with that seed, and the run must reach
`done` before the cap. A cap-reached run is a softlock only when the sim also *froze*
(state hash invariant over the last 30 steps); still moving = endurance (the bot never
failed — a warning, not a defect). Seed echo and score drops are warnings, not verdicts
(engines legitimately fold seeds — Lemmings picks levels by seed, Gauntlet mods by 97).
Results push `nightly.json` to forge-telemetry (`/forge` shows a ✓/✗ row per game with
fail-streaks); each NEW failure shape files one `feedback` + `lane:qa` issue, deduped
against open ones. Port ownership is proved before a single page loads (#1355): a listener on :5199
before spawn is a squatter by definition, and the post-spawn answering PID must descend (lsof + `ps`
ancestor walk) from the `npm run dev` leader the bot spawned — otherwise the run aborts *before* playing
and files ONE `nightly-bot: :5199 is squatted by pid N` infra issue (digit-masked dedupe), never
per-game ones (#1312 filed 37 in 48 s against an orphan vite). The abort self-heals when the wreckage is
provably ours: a pidfile leader matching the listener's pgid/chain reclaims a crashed run's own leak
(#1799), and since #2344 a listener that is our *own launch signature* (`node <repo>/node_modules/.bin/
vite --port 5199 --strictPort`) under a **gone process-group leader** — dead, or (#5117) alive but
reparented to init (ppid 1, the nightly that spawned it exited without its group-kill landing) — is
abandoned wreckage: the bot kills the group, rebinds and plays, and any completed non-mutated run closes
open squatter alarms (`classifyOrphan`/`planSquatterCloses`; a leader still hosted by a live session,
ppid ≠ 1, is still a squatter — the #1312 gate holds).
`npm run nightlybotcheck` (pure
selftest, 54 checks: policy purity, verdicts incl. endurance-vs-stuck, filing dedup, squatter states
incl. chain membership + infra dedupe + orphan reclaim/heal, streaks, roster pinned against
contractcheck's GAMES) runs in `static`; `NIGHTLY_MUTATE=stuck` proves the softlock gate is
load-bearing (it goes silent and a frozen run flips red→green); `NIGHTLY_MUTATE=squatter` does the
same for the ownership gate. launchd
`com.jalfern.nightly-bot` (03:30 local) starts its own dev server on :5199 so lane servers
never collide, then pushes + files. The soak closes itself: `nightly.json` carries a
`greenStreak` (mutated runs never count) and the third consecutive fully-green night closes
#1040 automatically — no human remembers the soak ended. Honest gaps: seeded exploration, not skilled play — most
runs fail on their own; runs that survive the cap keep moving and are flagged endurance, so
endless designs stay distinguishable from trapped states, and winning is never gated.

**The juice audit (#1130):** "every player action should get a reaction back" is the
game-feel rule; `scripts/juiceaudit.mjs` makes it a number. For every contract game it seeds
through `window.__game.reset(seed)` — deliberately NOT `step()`: the loop lock bypasses the
live input→events→audio path, which is exactly where juice lives (proved on Lunar Lander:
locked ticks burn fuel but hum nothing) — then holds each declared button ~150 ms with real
KeyboardEvents (VirtualControls' own codes; `B` reads its code off `[data-vc=b][data-key]`,
pointer titles get a canvas-centre tap), sampling every animation frame against an equal idle
window at the same seed and phase. Channels: **sound** (AudioController counts scheduled
one-shots, exposed DEV-only as `window.__audioSfx`; the music bed never counts), **motion**
(state keys the idle window never moved — deterministic sims make this a clean paired test,
which pixels cannot be because starfields twinkle by design), **score pop**, and a high-bar
**fx** burst (≥2% of the canvas at once, 1.6× idle: explosions, flashes, shake). PREP takes
the shortest pre-roll out of wait phases (Missile Command ignores fire for 150 ticks — the
banner is law, not a bug). Output `public/forge/juice.json` (worst-first bars on `/forge`).
`npm run juicecheck` (21 gates: pure math on every threshold + one live Lunar Lander probe)
is the load-bearing part; `--mutate` strips the SFX counter and the sound gate goes red.
The audit itself is a measurement, not a CI gate — a 0% game files QA, it does not block a
build.

**The boredom map (#1131):** "where does a run go flat, dead or spiky?" `scripts/boredomaudit.mjs`
replays the nightly bot's own pad policy (`padFor` seed math, `nightlybot.mjs`) over three seeds
per contract game through **locked** contract steps — the opposite clock choice from the juice
audit, and right for the same reason: boredom lives in the WORLD (score, enemies, damage), not in
audio/particles, and locked steps are deterministic, seedable and ~1000× real time. Each tick
diffs `__game.state()` into **reward** (score up), **damage** (lives/cities/ammo/health-style
keys down) and **distance-weighted motion** (position keys by how far they moved; bare
key-counting keeps a coasting runner "live" forever; `tick/hash/seed/done` are noise).
Summed into 1-second strips, combined by mean over seeds still alive at that second, each second
classified against the run median: **dead** (0), **flat** (≤35%), **live**, **spike** (≥250%);
`boredom = (dead + flat/2)/seconds`, plus the longest dead/flat stretch named with its start.
Trailing partial seconds are dropped — a run cut off by `done` must not fake dead air.
`public/forge/boredom.json` renders worst-first heat strips on `/forge`; `BOREDOM_FILE=1` files
the breaching games as QA issues (nightlybot-style shape dedupe). The founding catch: Momentum
Runner read 81% bored with 90 s of dead air — a false positive: its contract state hid the runner
(a #1184 blind state, hash moving while every visible key sat still). The map now flags blind
states (`∅`, never files on them) and Momentum exposes `pos`, its honest reading 0%.
`npm run boredomcheck` (47 gates: pure math on every threshold + live Lunar Lander probe +
committed-json validation + roster parity) is the load-bearing part; `BOREDOM_MUTATE=dead`
blinds dead-detection and seven gates go red. Measurement, not a CI gate — the map reports courses, it does not block builds.


**The PLAICRAFT store harness (#1711):** rec/v1|v2 consent rules, envelope doors and
voice-stripping live in `relay/core.js` and `src/utils/consent.js`; `npm run recordcheck`
(73 gates) grades them with a stub store. S5 closed the gap the stubs left open — nothing
used to EXECUTE `relay/worker.js`, yet that file is exactly what phones meet in prod.
`npm run relaycheck` (31 gates) boots the real worker in Node via
`scripts/lib/relaysim.mjs` (a `cloudflare:workers` resolve-hook shim + an in-memory R2 mock
with faithful lexicographic `list`/`head` metadata), then grades the HTTP surface: capability
bools, arcade-vs-stranger CORS, the consent door against hand-crafted envelopes, byte-exact
round-trips, metadata→`head()`→row plumbing, key-shape 400 / missing 404, honest 503s, and
a dead-REGISTRY probe that must not sink `/status`. `--mutate` strips the `if (!v.ok)` door
line from worker.js SOURCE — 5 gates red, restored green. `plaicraft:evidence --self-test`
(18 gates) and `plaicraft:clap` (15 gates, ±50 ms clap proof through a real browser
recording) now run their pipelines on the same sim, so when #1730 binds the bucket,
`npm run plaicraft:evidence` against prod R2 is a mechanical finish, not first contact.


**Verifying a prod ship by content (#2740 lessons).** The Vite build names every
route chunk `index-<hash>.js` — the ENTRY shares that pattern, so "the entry is
index-*" proves nothing and a game is NOT in the entry (this lane wasted 20 min
grepping it for a missing banner — a broken detector, not stale prod). Reliable
recipe: pull the live HTML's entry, collect every `assets/*.js` it references,
fetch them (query-busting is pointless — the relay caches by path), grep the set
for a marker STABLE since a known-shipped build to identify the game's chunk,
then re-grep THAT chunk for the new build's markers. Two more traps: minified
bundles are one line — count with `grep -o | wc -l`, never `grep -c`; and the
HTML edge can sit `x-vercel-cache: HIT` for minutes after a deploy, so read
`deployments?environment=production` (`success` for the merge SHA = shipped)
before believing any staleness signal.
