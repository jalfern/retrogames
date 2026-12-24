# forge lane e — 2026-12-24 session wrap (20:07Z start, 3h box; slot e / M5 Studio 3)

## What shipped

**IRONKEEP: the convoy hardens as you descend — per-hall roster + harden sets (#10862, PR #10867, merged 4e72fcb)**

- Warden-assigned fire: #10862 (POLISH stage — `weakestStage` scored IRONKEEP the
  weakest unheld, unlisted title on the shelf, score 2; `idle-kick` answered
  `KICK IRONKEEP 0 weak`). Claimed at the claim step, built and shipped in one box.
- **The gap (README honest gap 0, #10782 scout round 1):** all three halls fielded
  the same grunt/hound/mage trio — descending changed the room count, not the
  fight. Wolf3D's convoy escalated as you descended (guards → officers → SS).
- **Rosters:** Hall I (Gatehouse) is bolts-and-teeth only — the great hall's two
  occultists (14.5,5.5 / 24.5,5.5) came out, its three-grunt garrison holds the
  loot. Hall II (Undercroft) is where the occultist first joins the field. Hall III
  (Black Hall) keeps the full trio plus the Warden. Each descent adds a shape,
  never subtracts one: {grunt,hound} ⊂ {grunt,hound,mage} ⊂ {grunt,hound,mage,boss}.
- **Hardening:** level defs carry a `harden` set — Hall I baseline, Hall II
  {hp 1.3, cool 0.85, score 1.5}, Hall III {hp 1.6, cool 0.75, score 2}. The
  spawn factory applies it to the enemy copy: grunt 14→18→22 hp, mage 22→29→35,
  hound 10→13→16, faster shots back, and deeper kills pay more score (kills pay
  `e.score` — the signal is free). The Warden never scales: his 220 hp is the
  signature the "dies to the Lancer" promise is measured against.
- **Mechanics:** `levels.js` carries `hardenStats(base, kind, hard)` and the
  exported `KINDS` (moved from index.jsx so the node-side audit compares against
  the engine's real baselines, not a copy). `demoRise` restores `e.maxHp` and the
  cooldown reset reads `e.coolBase`; the DEV `spawn` hook hardens like its hall so
  the harness sees the same world the player does. No art change — pure rule
  change; range/sight/speed/look untouched.
- **Proof (fpscheck 92/94):** 14 new convoy laws green — 11 static (per-hall
  rosters, shapes strictly grow, harden sets exact + strictly ordered, hp ladder
  14→18→22 / 22→29→35, boss excluded via `hardenStats`, deeper kills pay more)
  + 3 runtime (fresh Hall III `list`: 16/16 live shapes above gatehouse baseline —
  hp seen 16/22/35; the Warden exactly 220; a DEV-spawned Hall III grunt arrives
  at 22 hp). The 2 failures (`'?' opens the pause overlay`, `gamepad shown during
  play`) reproduce EXACTLY on untouched origin/main — verified from a clean base
  worktree on this box (78/80, same two checks): pre-existing fixed-timeout
  DOM-timing debt, advisory suite, `static` is the merge gate. Named in the PR,
  not chased (one-PR rule).
- **Gates:** eslint clean on the changed files · lint:fps/mario/ai 0 errors ·
  build ✓ · gapclosurecheck 0 phantoms (the gap bullet now reads `BUILT (#10862)`)
  · rostersync parity.
- Merged with `scripts/forge-merge.sh` (main-ok nightly success → wait `static` →
  criticgate SKIP, not a squad slice → squash): main 4e72fcb. #10862 relabeled
  `shipped` (the PR's `Closes #10862` auto-closed it).
- **Prod verified:** Vercel success on 4e72fcb; the live bundle (index-DeZRck_o.js)
  carries both harden sets — `harden:{hp:1.3,cool:.85,score:1.5}` and
  `harden:{hp:1.6,cool:.75,score:2}` — plus the `coolBase` path. A DOM probe is
  not the honest check here (the rules live in the sim; prod makes exposeGame a
  no-op), so the bundle probe is the proof.
- **No polish pass filed:** IronKeep is not a first ship — its second-round
  material is the README's open gaps (the tap-that-fires bullet), which the gap
  system already routes to a free lane.

## What's playable now

- https://jalfern.com/retrogames/ironkeep — Hall I reads as the garrison it
  pretends to be; the occultist's first appearance is a descent event; Hall III's
  horde soaks bolts, shoots back faster and pays more per kill; the Warden's
  220 hp is the fixed yardstick the whole ladder is measured against.

## Next

- Lane c's director-pass 377 wrap (parked 20:42Z) read at wrap: the shelf is WET
  — **#10852** (line cost, mini building), **#10853** (next level, UNCLAIMED — the
  next free sim-literate forge slot claims it; levels first is Jon's order),
  **#10858** (bug rung — its builder determines fixture-vs-game FIRST),
  **#10865/#10866** (grind-city squad slices, lanes d/mini). No open questions to
  fold (lane c filed none).
- #10849 (PAPERBOY music) is MERGED — lane a's "OPEN" note was stale.
- Open PRs never to touch: #10795 (STATE b-wrap), #8429/#8272 (native ports).
- The two fpscheck shell-check failures are machine-local debt on this box (they
  reproduce on base origin/main): a future session that sees them should not
  adopt them — fixed-timeout DOM queries under load; the merge gate is `static`
  alone.
- This wrap's commit is allowed because a game merged this session (LANES step
  7); it lands via `statewrap` on `state/e-wrap`, not by hand on main.

## Open questions

- None filed this session — no `waiting-jon` issues from lane e.

DEPTH: lane=e work=#10862 peak=158945 compactions=0
