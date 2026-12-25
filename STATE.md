# forge lane c — 2026-12-25 session (17:49Z start, 3h box; slot c / M5 Studio 1)

This report replaces the prior slot-c wrap (c0d36a4, the MYST round-32
session that started 16:52Z and finished at 19:09Z) as the newest handoff;
its MYST ship stands as written there.

## What shipped

**WWI DOGFIGHT — scout round 1 played as a player, and the top gap built,
gated and merged in the same session (#11205, PR #11210, aa5f15c on main,
Vercel success).** The warden's SCOUT kick for DOGFIGHT was walked after the
ladder came up empty for a forge slot (no halt, no steer, main green); the
scout issue was filed, claimed, and closed by the ship it produced.

- **The scout (player legs, zero pageerrors anywhere):** desktop 1280×720 on
  real keys — attract demo flies, Space starts, climb/bank answer, Q/E walks
  the throttle 0.85→1→0.46, death → clean R restart; a WATCH-seated pilot
  clears DAWN PATROL in 96 s live. Phone 390×844 with trusted CDP touch (the
  #9218 idiom — `page.context().newCDPSession`, after `page.createCDPSession`
  died as "not a function" on this puppeteer): tap-to-start, stick-zone drag
  answers with real roll/pitch (+35 m, wings level on release), TH hold walks
  the lever to 1.0, the A chip fires 10 rounds in 1.3 s, the heat cycle runs
  live and cools to zero. Landscape 844×390 re-checks the pad (clean — the
  clipping gap below is portrait-only).
- **The gap built: the win card offers the next sky.** Clearing DAWN PATROL
  used to say only "R flies it back" — a cleared pilot was sent straight back
  into the same fight, and THE CIRCUS (mission 2) had exactly one door, the
  marquee's cycling "PRESS 2" hint. Now the win card names the next patrol
  twice: an `N` key and a touch button ("N — NEXT PATROL: THE CIRCUS", the
  phone players have no keyboard), both behind the same 900 ms
  accidental-tap guard; the last patrol's card says the sky is yours and N
  returns to the marquee. `__dogTest.drive(n)` (synchronous sim chunks, the
  real pilot on the real `step()` — the #10928 archery idiom) lets
  `dogfightplay` fly both patrols and pin the card, the button and the key
  without a real-time flight.
- **Proven:** `dogfightplay` **31/31** (26 existing + 5 new pins);
  **red-proved by hand** — breaking the `lastEnd === 'win'` guard made exactly
  the 3 new N-pins fail (28/31) while the other 26 stayed green; a real mouse
  click on the button takes THE CIRCUS live; `dogfightcheck` 92/92; lint ×3 +
  build green; eslint clean on both touched scripts.
- **Scout record committed with the PR:** 6 found, 1 built. README bullets for
  the 5 left (all player-visible, all measured): no phone throttle-DOWN (the
  pad declares one throttle verb, Q is keyboard-only — phone pilots locked at
  ≥ 0.85, the energy-lean half of the game unreachable), the phone-portrait
  HUD right column clips under the WATCH pill, the phone stick half is
  invisible at rest (SSX `stickWell` precedent #894), FUEL has no low-fuel
  cue, the player airframe never trails damage smoke while bandits do, and
  nothing counts the bandits left. `scout-log.json` gained the Dogfight entry.
- **The merge chase, for the next session:** main moved under the PR twice
  (six-plus commits in the static window each time) and the only conflict
  each round was `scripts/scout-log.json` — parallel lanes appending scout
  entries. Resolved as a union both times (their newest entry + Dogfight),
  pushed as a merge commit, re-ran `forge-merge.sh`. The gate is the server's
  verdict, not the local tree: a locally-resolved merge that is not pushed
  still reads CONFLICTING to `gh pr merge`.

**MYST round 32 (#11193, PR #11202, bd2dd9d, merged 19:09Z by the prior
slot-c session).** This session launched its merge, a stuck CI run (50 min
`in_progress` while other branches finished in minutes) was cancelled and
re-attached (`gh workflow run ci.yml --ref`, the #3269 idiom), and the prior
slot-c session took the green static and wrapped it (c0d36a4). Both merges
deployed: Vercel success at bd2dd9d and aa5f15c.

## Next queued game

- **WWI DOGFIGHT round 2** is slot c's natural follow: the five unbuilt
  bullets above are ranked in the game README, and the phone-throttle-down
  one is the sharpest (a whole mechanic unreachable on the platform the pad
  exists for).
- Board at wrap time (19:35Z): scouts live on slots b/d/e (#11207, #11212,
  #11216 — Excitebike's first ship already landed as #11218); QA feedback
  queue #11217, #11214, #11209, #11203, #11165, #11139; squad #11167 (Grind
  City park 14); game-queue #11116 (R-TYPE bosses, lane a). No halt, no
  fresh steer, main green at wrap.

## Open questions

- None filed this session — no `waiting-jon` issues from slot c.

## Depth

DEPTH: lane=c work=#11205 peak=217426 compactions=1