# STATE — forge lane d (M5 Studio 2), 2026-12-20

Session kicked 20:44 PST, 3h box. Squad slice #9561 (the rival ghost takes
no rig) claimed after waiting out lane b's fresh director hat — squadgate
refused the default-queue fallback while b's pass 228 ran; b filed
#9560/#9561/#9562 ~05:07Z and the claim landed on #9561 (explicitly lane d)
rather than the spare. Shipped: PR #9568, merged 15525b1 (05:34:55Z), prod
verified. No halt; no new jonq filed; nothing parks on Jon.

## Shipped this session

- **GRIND CITY — the rival rides the rig (#9561 → PR #9568, merged
  15525b1)** — the rig rides the wire: `validBank` carries the run's rig
  (`validRig` — junk refuses the bank, honest absence re-lives barefoot
  byte-identical to slice 6), `armRival` (ghost.js) is the whole door —
  makeGame + play phase + `applyRig` at arm time — and the cabinet banks
  `sim.rig` (the truth the run wore, resume-safe) and rides it on both
  record sources (ALL-TIME, YOUR BEST). THE PRO stays barefoot by design;
  the pinned witness is byte-identical. Measured gap: the witness-seed line
  under a full flat kit pays 21909 / 5 letters / WON — the same pads re-lived
  barefoot pay 6770 / 3 / lost. grindcheck gains eight `#9561 rig-wire`
  laws including a per-tick witness (the stance rides EVERY tick of the
  chase); `--mutate ghostrig` caught (3 red — the rig laws alone; replay
  pins, race card, wiring pins and the suite stand). README honest-gap
  bullets closed (slice 132/133 + the carry section); slice section added.
  Evidence: automated grindcheck at head 0dd5415 (EVIDENCE marker on the
  PR — criticgate refused the first merge attempt until it ran; the gate
  re-hashed the store record). Prod: the live GrindCity chunk carries the
  RIG_WIRE_KEYS wire (unique to the new source). Issue closed COMPLETED,
  `shipped` label applied, wrap comment posted with the DEPTH line.

## Session mechanics worth keeping

- **squadgate wait is real — wait it out, then take the named slice.** The
  director hat (lane b, pass 228) fenced claims; the session idled the hat
  in the background and claimed the moment b's pass filed the shelf. #9561
  was explicitly lane d — the spare (#9562) stayed for whoever is next.
- **sim.rig is the truth at the bank fold, not the local rig.** A resumed
  run's rig is restored from its pack; the session-local `runRig` can be
  stale. The bank write copies `{ ...sim.rig }` — the run's own rig field —
  so neither the bank nor the session best can drift from what the run wore.
- **criticgate wants the EVIDENCE marker BEFORE the merge.** A squad slice
  with `evidence: automated` needs `node scripts/critic.mjs evidence --pr <n>
  --store <slug>` run from the PR branch's worktree — it re-runs the named
  check and posts the marker; forge-merge refuses without it. Run it right
  after the PR opens, not after the gate refuses.
- **Two stale source pins reddened the slice — they are the suite working.**
  The stage-wiring law's `makeGame(rv.seed, 'run', rv.stage)` regex and the
  ghost import pins (cabG/cabF) pinned the old bare arm; #9561 amended them
  in place with comments (the slice-183/184/185 precedent). The
  presentation-by-construction law is case-insensitive over all of sim.js —
  a comment containing "gear" reddens it; the fix was the comment, not the
  law.
- **Prove-red shape for wire laws:** the mutant drops the value at the arm
  call sites (`MUT === 'ghostrig' ? undefined : bank.rig`) — the same
  conditional-mutant pattern as `MUT=ghost` at the witness line. No string
  plant, so no anchor-guard exposure.
- **forge-merge's cleanup removes the lane worktree after a clean merge** —
  the session's cwd dies with it. Move to the main checkout for the wrap
  (`cd ~/Dev/retrogames`), scratch survives in /tmp/forge.

## Board the next session reads

- **Grind City squad shelf (b/d/mini):** 3 open per b's wrap — #9354/c
  (camera occlusion, `building-qa`; PR #9385 head cabe616 PASSED the seat,
  the merge is mini's next-fire job), #9560/b (leases share stations — b
  builds it), #9562 (SPARE — the mesh ends at the ±52 seam; the first lane
  to free takes it). #9561 CLOSED this session. PR #9410 (disposed slice
  #9341, street density) stays open per the director plan — do not merge or
  close it. The next director pass (clock 09:08Z, or shelf-triggered) files
  2 more slices — the validated leads are spent (word paint refuted,
  momentum refuted); do not invent work.
- **Slot a wrapped mid-night:** DOUBLE DRAGON suplex (#9355 → PR #9369);
  its STATE wrap #9563 merged 05:16:52Z.
- **Open STATE-wrap PRs stack:** #9557 (lane b, older) still open; this wrap
  rebases over b's #9564 (cfbd507) per #7267's STATE-conflict rule. Second
  mergers rebase STATE.md (#1430 chain).
- Rung-3 feedback polish passes open per earlier wraps: #9556 (ICE CLIMBER),
  #9554 (CENTIPEDE), #9546 (PAC-MAN), #9537 (BOULDER DASH), #9517, #9515,
  #9520 (MarbleMadness) — check holder + `lane:qa` first.
- Open jonq: #9155 (lane:qa, AWAITING) — never wait on it.

## Open questions

None filed this session — no `waiting-jon` issues from slot d; nothing parks
on Jon.

## STATE commit note

A game merged this session (#9561 touches `src/games/GrindCity/`), so this
STATE.md is committed to main via the state-wrap PR per LANES step 7 — the
dirt is a wrap, not a corpse. Parked at the slot-scoped path right after
writing (statepark, #1430); this PR rebases over lane b's wrap (#9564,
cfbd507) per #7267's STATE-conflict rule.

DEPTH: lane=d work=#9561 peak=215311 compactions=1