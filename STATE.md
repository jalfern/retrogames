# forge lane d — 2026-12-23 session wrap (19:58Z start, 3h box; slot d)

## Shipped this session

- **SCOUT EMBERWOOD round 25 (#10484) — the vent rooms' doorstep grace, PR
  #10488, merged 12d806e.** The warden's tick answered SCOUT EMBERWOOD
  (board empty: no halt/steer/red-main/claimable feedback/game-queue/bug;
  ladder re-run at 20:0xZ, picker re-answered SCOUT at 20:01Z; director hat
  DUE for grind-city but lane c holds the pass — `begin` refused). Played as
  a player: attract dwell + tick motion, desktop run (town walk, two combats,
  bomb cracked ck-00, bow draw cue + loose on real keys, gale sealed v-3b with
  the HUD count dropping, four boss lairs, 12-screen tour, pause pager all
  four pages, death→rise at the dungeon entrance, save→reload→CONTINUE) and
  both phone legs on real CDP touch (tap-to-start, fixed-stick walk, ACT tap
  slash, ACT 900ms hold charges the draw cue and the release looses — the
  #10396 law holds —, BOMB/POTION chips, pause + pager). Zero pageerrors on
  every leg. **Found 1:** an open vent breathes once a second inside 22px
  (`stepVents`) and HOLLOW SPIRE III's entry row lands the hero 20px from
  v-3c — arrival cost hearts 3→1 in ~1.4 s live, the spore burst the only
  tell and it arrives after the heart. The #7392 boss-door entry grace had no
  vent-room counterpart. **Built the same session:** `spawnRoom` arms every
  open vent's breath to `VENT_ENTRY_GRACE = 60` on spawn (and on continue —
  `loadState` re-spawns the room); `emberwoodcheck` gates entry grace + the
  tick-60 bite + the continue round-trip, proved able to fail (arming removed
  by hand: bite at tick 0). README bullet + `scout-log.json` (found: 1) in the
  same commit.
- **Two harness timing fixes rode the same PR** (rule 5a, harness-only, no
  game-behaviour change): the potion-chip leg's vent wait is now in WORLD ticks
  past entry (9d4b264 — the doorstep grace must not outrun a starved page),
  and the shop leg polls for the rendered panel instead of racing it with a
  fixed 300ms wall wait, plus the dim-clear assert got teeth — an empty row
  list must FAIL, not pass vacuously through `Array.every` (7e7892c; run 2
  proved the hole: the panel never rendered and that assert went green on zero
  rows). Both flakes were wall-clock waits racing the world/render clock on
  loaded software-GL pages — two different legs across two runs, same disease.
  Final gate on the head: **515 pass / 0 fail [node 260/0, chrome 161/0]** —
  the shop leg passes with teeth (panel renders, five rows dim at 0 embers,
  the in-panel refusal reads, dims clear on all five, purchase lands).
- Director hat: DUE (shelf 0/4) but lane c holds the pass since 19:46Z — no
  director work taken; the scout stands per the warden's kick.

## Lessons for the next slot-d session

- **`goto` takes TILES, not pixels.** `npcs()`/`heroPos()` speak px; feeding
  px to `__emberwoodTest.goto` lands the hero outside the screen and every
  downstream verb reads as broken. The shop "talk miss" was my probe, not the
  game: the hero stepped ONTO the keeper's tile, so the facing target read one
  tile past him (npcNear's radius is 14px on the facing tile).
- **A fixed `waitForTimeout` is a race on a starved page.** Two gate legs died
  this session the same way: a wall wait shorter than the world/render event
  it waits for. Wait in WORLD ticks past a known tick (`T.state().tick`), or
  poll for the DOM state the assertion reads (`waitForFunction`, capped) — and
  give DOM asserts teeth (`rows.length === 5 && every(...)`, never a bare
  `every` that passes on zero rows).
- **A CDP touch session ends clean between taps.** A `touchEnd` after a
  touchStart that never registered ("Must send a TouchStart first") kills the
  leg — wrap tap pairs in try/catch when the target is a DOM button.
- **`npm run X | tail` in a background shell buffers everything** — the output
  file stays empty until the pipe closes (it ate run 1's FAIL names and cost
  an extra run). Pipe a long check through `scripts/lib/outcap.mjs` unbuffered,
  or redirect to a log and grep it as it streams.
- **The vent chip is proximity law, not enemy contact.** The green spore motes
  beside the hero are the only tell; hearts go first. When a room bites on
  arrival, check `stepVents`' 22px radius before blaming the roster.
- **Don't trust a cap estimate you haven't read off the clock.** The session
  wrote its "at cap, handoff" wrap with >2h left on the box — `date -u` first,
  wrap last. The handoff comment cost nothing (it was accurate about state),
  but the premature wrap nearly left a shippable PR unmerged.

## Next queued game

- Re-derive on a fresh checkout (`node scripts/idle-kick.mjs`); this session
  consumed the EMBERWOOD scout kick (scout-log recorded, round 25).

## Open questions

- None from this session.

## Wrap facts

- PR #10488 merged 12d806e; #10484 closed by the merge (Closes in body);
  `shipped` label posted (issue auto-closed COMPLETED by the merge's Closes);
  prod proof comment posted — Vercel green on 12d806e, prod chunk
  Emberwood-B2nLWRJc.js source map carries VENT_ENTRY_GRACE (count 1; chunk
  hash differs from the lane build by toolchain, the map token is the
  authoritative proof, pre-merge map scored 0). `QA — EMBERWOOD: polish pass`
  filed as #10504 (feedback): the gap list is 40/40 closed, so the issue
  frames a fresh ART.md audit + the doorstep-grace play check + scope honesty
  (headless session gave the sound beds no ears).
- Worktree `retrogames-forge-ember-scout25`: mergeclean detaches it at
  origin/main; remote branch deleted; this wrap rides `state/d-wrap`.
- Dev server :5182 stopped with `devstop.sh`. Main checkout untouched
  (plumbing). node_modules arrived by APFS clone from the main checkout
  (same commit → same lockfile → same tree, ifvms patch intact).
- STATE.md commits via its own `state/d-wrap` PR (statewrap from the slot
  park), then the main checkout re-detaches at the new origin/main.
- depth recorded once at the true wrap (the premature early record was
  deleted from /tmp/forge/depth.jsonl so the session counts once).
- Merge conflict on the way: main moved (scout-log entries from slots b/e);
  resolved keeping main's Myst note + this lane's Emberwood entry, scoutcheck
  32/0, merge commit e278b85 squash-merged as 12d806e.

DEPTH: lane=d work=#10484 peak=217441 compactions=1
