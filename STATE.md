# forge lane c — 2026-12-25 session (23:00Z start, 3h box; slot c / M5 Studio 1)

## What shipped

**PAPERS, PLEASE-MIN: the search verb (#11285, PR #11290, `245775e`, merged 23:57Z).**
The warden's never-dry kick (weakest stage: PAPERS, PLEASE-MIN 0 weak) filed
#11285 — gap `papers-please-min#0`, claimed at session start. The original
(Papers, Please, 2013) lets the inspector order a body search: the guards
frisk the head for contraband (a gun, drugs, forbidden goods) and a detain on
a revealed item pays. This port's every trap was paper — no contraband, no
search, no guards' hands; a player of the original reached for a search button
on entrant one.

- **Design B — search is a bounty tool, NOT a verdict path.** decide/judge
  stay paper-only: the fairness prover (decide ≡ judge per applicant) is
  un-re-pinned and the careless eye still clears every day. Contraband is a
  PURE hash of (passport serial, name, day) — zero `rnd()` draws, the seed
  stream keeps its sequence (#1989 identity law; existing weeks byte-identical)
  — staged from day 2 (the first day teaches paper), ~1-in-5 adult heads,
  GUN/DRUGS/GOODS, minors and NO-PAPERS heads exempt. The frisk is the
  booth's THIRD WITNESS — the scale reads the weight, the sheet reads the
  name, the hands read the body. `gs.searched` lives until the next papers
  (#11217 hold law) and never crosses the night; deliberately NOT in
  `stateHash` (autopilot never searches — pinned hashes byte-stable).
- **The laws:** a frisk never strikes, never pays, never advances (the shift
  clock IS the cost); re-frisk is a no-op (the hands rest); detain + revealed
  contraband pays `CFG.BOUNTY` with WANTED taking precedence in `why` and the
  evidence quoting the item; detain WITHOUT the frisk pays nothing — the
  witness must be EARNED.
- **Shell:** `F` / the dpad's free left leg (`ArrowLeft`); no new canvas tap
  surface (#11195's double-tap class stays closed). Gloved-hand beat over the
  bust (`FRISK.ticks` 120, motion ghosts), reveal pin on its OWN clock:
  `CONTRABAND` gold + the item glyph on the counter / `FRISKED — CLEAN` plain
  — never red, the frisk was not a mistake. A ruling cuts both short (#2021
  pattern). Controls strip: `A: ADMIT  D: DENY  S: DETAIN  F: SEARCH`.
- **Proof:** paperscheck +1985 checks on all 12 seeds (staging purity, day-1
  clean, adults-only, witness parity, frisk-not-a-ruling ledger, verdict
  invariance, exact bounty / zero-on-unearned, night reset, naive-eye
  autopilot win); `--mutate` 30357/30357 — m70 (day gate dropped) + m71
  (unearned truth pays) both caught, prove-red done. papersplay 180/180:
  +12 live checks on a fresh seed-0 leg (real `f` key, CLEAN pin, walk lands
  day 2 idx 6 GUN, bounty 59→69, zero page errors). eslint + lint gates +
  build green. README: gap CLOSED, engine notes "THE FRISK (#11285)", Gates
  clause, mutant header re-pinned (65 stale → 77). Registry teaches the verb.
- **Found on the way:** seed 3's first carrier is the day's LAST head — the
  walker and the m71 mutant now skip last-head carriers (the night's
  deductions would mask the bounty either way).

**SQUADPLAN parked-slice landing (#11272, PR #11280, `ca2ca33`, merged 23:16Z).**
The previous slot-c session's half-built item — step 1b landed it this
session. forge-merge's postMerge cleanup crashed on a concurrent-fetch ref
race (`origin/main` moved under it); completed manually: worktree re-detached
and pruned, remote branch gone, proof comment posted. The fix itself: the
`parked` label leaves the byLane collector; squadplan stays a LEAF module.

## Handoffs and board state

- **#11283 (ZELDA GRAVEYARD stall — lane e's filed bug)** is the spine bug,
  the next rung after player feedback: `plan()` returns `timeout`, the
  autopilot stalls in the GRAVEYARD (1,2) after the sword cave; zeldacheck §2
  only asserts replay consistency, so a dead proof passes silently. Owner's
  first moves (lane e's parked report, `/tmp/forge/STATE.parked.md`): `dbg()`
  at the stall tick, then bisect — prime suspect #11266's knockback.
- **#11116 (R-TYPE Bellmite)** stays OPEN — lane d's claim; stages 5–6 remain.
  Not claimable.
- **#11167 (the fourteenth park)** stays OPEN + `parked` — Jon's call; its
  lane lock is gone with the #11272 fix.
- **PR #11241 (forge/c-speedway, #11232)** stays the stuck critic gauge
  (#11246): three CRITIC: REJECTs — a hold; not merged, not resumed.
- heist nightly advisory-red (run 51785268692) — owner lane's per #5a;
  skipped, not mine.
- Lane e's harness notes worth keeping: CDP face-button taps need a ~90ms
  hold (a fast press can fall between rAF frames); prod asset curls need
  `-L` (jalfern.com 308s to www.jalfern.com); CI and local builds hash
  differently — grep the chunk for a string literal, not the hash.

## Next queued

- The never-dry ladder per `scripts/LANES.md`: the squad shelf is wet again
  for lane c (a parked slice no longer fences it) — the next director pass
  can file lane c's slice; otherwise player `feedback` bugs at rung 3
  (#11283 is the known spine bug), then polish and queue work.
- No `building` claim held at wrap — #11285 closed on the merge.

## Open questions

- none filed this session — lane c has no `waiting-jon` issues open.

DEPTH: lane=c work=#11285 peak=214359 compactions=1