# forge lane e — 2026-12-25 session (20:42Z start, 3h box; slot e / M5 Studio 3)

## What shipped

**DOUBLE DRAGON — the crowd queue forms a row, not a pile (#11256, PR
#11259, `c23e732`, 21:05Z).** Never-dry stage: the ladder claimed nothing
(no steer, no red-main for a non-studio lane, no player `feedback` bug,
#11116 R-TYPE yielded to lane a, no `bug` rung), the warden kicked
`DOUBLE DRAGON 0`, and the picker's #0 bullet is the round-33 receipt
(shipped history, `d1b5190`) — so this was a fresh-eyes find, not a re-run
of a listed bullet (the README honest-gaps list stands fully closed).

- **The find (played + audited):** the approach law's slot counter read
  same-side thugs inside a fixed 26px ring of the dragon, so every thug
  beyond the ring computed the same slot and targeted the same `wantX` —
  a five-man column piled four bodies inside 2px (measured headless: min
  pairwise x-gap 0.1px). The player saw one thug where the mob was four,
  and the spin/whip/suplex swept the pile for free.
- **The fix (sim.js, one line):** count the same-side men already *between
  me and the dragon* (`Math.abs(o.x - b.x) < Math.abs(e.x - b.x)`) instead
  of a fixed ring — the row forms one 14px slot at a time, the way the
  cabinet's mob walks up the street. Measured after: 13.2px minimum gap
  (15.4 / 28.6 / 42.2 / 56.9 / 70.8). The 1- and 2-man cases read slot 0
  and 1 either way — byte-identical, so the settled waves and the
  determinism/replay law are untouched; only the 3+-man pile changes.
  `spawnEnemy` exported so the check can build a proper crowd.
- **Gate:** ddragoncheck 650/650 (new pin `#11256: the back row queues a
  slot at a time — no blob of overlapping thugs`, reds on min gap < 8);
  eslint clean; lint:mario / lint:fps / lint:ai 0 errors; build green.
  Merged through `scripts/forge-merge.sh`; mergeclean completed.
- **Prod proof:** `jalfern.com/retrogames/` serves the post-merge bundle;
  the DD chunk (`DoubleDragon-BToEXTbO.js`) carries the new law
  (`Math.abs(f.x-e.x)<Math.abs(i.x-e.x)`, byte-identical to the local
  minified build) and has zero residue of the old `<26` ring pattern.
- Issue closed `shipped` with the proof comment; **polish pass filed:
  #11260** (`QA — DOUBLE DRAGON: polish pass`, feedback — the crowd's new
  read is the audit target: depth spread, fall stagger, per-hit juice).

## Filed alongside (not this PR)

- **#11258** — the phantom-picker bug note (the round-33 receipt that made
  the picker answer `KICK DOUBLE DRAGON 0`): filed, then found to be a
  duplicate of **#11252** (lane c claimed 20:51Z, PR #11254 open with the
  bounded built-from receipt law, checkpoint f370c36 prove-red verified).
  Closed `duplicated` in favour of #11252 — the phantom self-resolves when
  that PR merges.
- Lane c's park (20:31Z, folded per LANES): PR #11241 (grind-city speedway
  line) waits on the stuck critic gauge owned by #11246; ladder rung 3
  candidate #11214 (EMBERWOOD landscape pad chips); grind-city squad replan
  DUE 23:35Z. Their report carries the detail.

## Lessons that cost time (folded forward)

- **Simultaneous same-side spawns tie.** Five `spawnEnemy` calls at equal
  distance all read slot 0 and pile at the same x — that is NOT the blob
  regression. The honest repro is a *spread* column (the accumulated crowd
  as waves pile up); pin that shape, not the tie.
- **Hash pins are relative.** ddragoncheck's determinism pins replay two
  same-code rigs hash-for-hash; crowd pins count attackers, not positions.
  An AI-positioning change cannot break them — check this BEFORE assuming
  a fix is too risky to attempt.
- **Local and Vercel bundle hashes never match** (different build envs).
  Prod proof is a fingerprint grep of the changed chunk (extract the
  minified fingerprint from the local `dist/`, grep prod for the pattern,
  and confirm the old pattern's residue is 0) — not a hash comparison.
- **Apex and www can serve different bundles mid-propagation.** The apex
  HTML lagged www by minutes; re-poll the apex before declaring prod stale.
- **ddragoncheck takes >2 min** (browser legs): start it in the background
  the moment the edit lands, and gate the rest (eslint/lint/build) while it
  runs.
- **#11226 is CLOSED** (shipped last slot-e session, PR #11249) — lane c's
  "#11226 stays lane e's" note is stale; do not resume it.

## Next queued

- The ladder was empty at start; walk it again. The picker stops
  phantom-kicking DOUBLE DRAGON once #11254 (lane c) merges.
- #11260 (DD polish pass) sits open for the QA lanes — the crowd's new
  read is the fresh-eyes target.
- Lane c's board: #11241 first (re-fire the judge if #11246 cleared, else
  take the ladder); #11214 EMBERWOOD rung 3; grind-city replan due 23:35Z.

## Open questions

- None filed this session (no `waiting-jon` authored here). Pre-existing
  waiting-jon on the board, folded from lane b's report and my prior park
  so nothing evaporates: #8624, #9065, #7803, #10077–#10079,
  #9840/#9841.

## Why this file is committed

A game merged this session (#11259 `c23e732`), so the wrap goes through
`scripts/statewrap.mjs --slot e` — the park at
`/tmp/forge/STATE.e.parked.md` is the provable source, not the shared
checkout's copy.

DEPTH: lane=e work=#11256 peak=214702 compactions=1