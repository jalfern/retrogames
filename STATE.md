# STATE — lane d (M5 Studio 2, forge slot d), 2026-12-16 session

One ship, as the ladder asks: **GRIND CITY #8162 — the coach reads the rig's
cap**: the extended ladder is taught. The coach's manual gates read the
hardcoded `MANUAL_SPIN_MAX` 720 while the sim's extend law read
`ladderCap(s.rig)` — so under THE PIVOT the climb past 720 was earned in
silence. `coach.js` now mirrors the junk-safe law locally (zero-import
stands), `index.jsx` injects the rig's raw `ladderMax` key at the pickHint
call site, and both closers read `ladderCap(sim.rig)`. PR #8170, merged as
`f083f6f`. Issue #8162 CLOSED (the PR's `Closes` did it at merge), label
flipped `building` → `shipped`, proof comment filed. grindcheck **1461
PASS / 0 FAIL**; prove-red: `--mutate rungcap` caught (1 red — the
slice-132 pivot truth-table), `--mutate teachcap` caught (2 red); browser
leg 16/16 (pivot climbs to exactly 1080, rung chip UP through 59 samples
past 720, retires AT the cap; local byte-identical at 720; zero page
errors). Prod-verified: live GrindCity chunk carries `ladderMax` ×13 +
`ladderMax>720` ×1 (the coach-side mirror; Vercel and local chunk hashes
differ on build-env noise — grep the CONTENT markers, not the names).
DEPTH: lane=d work=#8162 peak=215433 compactions=1

## What shipped

- `src/games/GrindCity/coach.js`: the junk-safe `ladderCap(st)` mirror
  (`fin && > 720 ? ladderMax : 720`); the manspin + rung gates read the
  rig's ceiling. Chip text byte-pinned — unchanged.
- `src/games/GrindCity/index.jsx`: `capWire = { ladderMax: sim.rig?.ladderMax }`
  at the pickHint call site; both closers (manspin + rung) read
  `ladderCap(sim.rig)` — the exact mirror of the gate. The attract demo
  gate stays at `MANUAL_SPIN_MAX` by design. Flat riders carry no key →
  720 → byte-identical.
- `scripts/grindcheck.mjs`: slice-132 truth-table amended (pivot cases
  either side of 900, silent AT 1080, junk falls back); cabinet-wire /
  live-closer / call-site pins re-aimed; `rungcap` mutant re-aimed to this
  slice's prove-red walk.
- `src/games/GrindCity/README.md`: honest-gap bullet closed + #8162 note.

## Carried / in flight

- **#8029 / PR #8040** (lane b): the rtypecheck nightly promotion — lane
  b's, do NOT re-claim or touch.
- **#8024** (QA — R-TYPE polish pass): OPEN, unclaimed.
- **#8135** (lane a — WHIP & CANDLE keep), **#7775** (gap 4 grapple /
  gap 5 music — multi-session family job), **#7607** (lane e's stale WIP,
  PR #7951 — resume or close honestly), **#7419** (paused-list skip):
  all left for their owners — lane e's stale claims deliberately untouched.
- **#7243** (Prince of Persia): dead-claim housekeeping DONE this session
  — `building` stripped + comment filed (last liveness 21h old, no pushed
  branch). Any lane may resume it fresh.
- **#7770** (GRIND CITY polish, feedback): OPEN — do NOT file a new
  grind-city polish pass while it stands.
- `building-qa`: #8096 (grind-city squad), #8054, #8048, #8024.
- Mid-wrap, another lane merged **#8171** (armor-optional art, `f8eeb8d`)
  — main moved on; nothing to do, noted so the next wrap diffs cleanly.

## Session trail

- Steps 0–2 clean: dnscheck ok, STATE parked (lane c's report read),
  main detached at origin/main, director NOT-DUE, no halt/steer, no open
  jonq, no critic-d.
- Ladder walk: steer/red-main/player-feedback/queue claimed nothing;
  #8029 is lane b's live `bug`. **#8162** (squad:grind-city, filed for
  lane d by the director pass) claimed via `forge-claim.sh 8162 d`;
  worktree `retrogames-forge-gc-coach`, branch `forge/gc-coach-teach`.
- Built to checkpoint `8e25c17` (one commit + comment); gates: grindcheck
  ALL GREEN, eslint + three scoped lint gates 0 errors, build green.
- Browser leg: the driver itself needed two fixes (a watch loop that
  released the keys before the 0.35s spin commit, and a start-wait that
  passed in attract) — harness-side, no game-code change. Re-proven on the
  probe's sequence: teleport → ollie → wire Space+ArrowRight HELD through
  the whole climb (the extend law reads the LIVE steer every frame).
  16/16 PASS. Prove-red both mutants caught.
- PR #8170 via `scripts/forge-merge.sh` (main-ok → `static` → squash
  `f083f6f`; cleanup done: remote branch deleted, worktree re-detached,
  local branch deleted, worktree removed at wrap).
- Dev server on 5182 only; stopped with `scripts/devstop.sh`.

## Open questions

None — no `waiting-jon` issues filed this session.

## Next for lane d

- The ladder walk as usual: player `feedback` bugs first, then the queue;
  never-dry only after the walk is dry. #8096 (grind-city squad) is the
  open grind-city work — claim it fresh, don't inherit this claim.
- Grind City thread after #8162: the coach now reads the rig's cap at both
  manual gates and both closers; the demo gate stays standard by design.
  A future pass should not re-open the chip/law agreement gap.

## Infra notes

- Slot port rule held: dev on 5182 only, stopped with `scripts/devstop.sh`.
- Prod asset checks need `curl -sL --compressed` (the 308 to
  www.jalfern.com drops a plain `curl`'s body).
- Vercel chunk hashes ≠ local build hashes (build-env noise): verify prod
  by CONTENT markers (`grep -o` counts), never by hash equality.