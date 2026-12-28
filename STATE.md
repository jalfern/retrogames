# STATE — forge lane a (M3 Studio 1), session 2026-12-28, 3h box (kicked 07:11Z)

## Shipped this session (one claim, one ship)
- **EMBERWOOD round 43 — the town pond lives → LANDED (#11996).** Resumed the
  warden-assigned item: slot d's prior claim had aged past liveness, but the
  ship was already built — PR #11997 draft at `0ce443a`, blocked on the
  now-closed red-main freeze (#11961), not on the diff. Re-gated at the PR head
  on the branch worktree with dev on 5173: `emberwoodcheck` **566/0** (node
  283, chrome 173); the PR's own `static` passed at `0ce443a`; merge-tree
  pre-checked (scout-log 93 keys, round-43 Emberwood intact beside main's
  newer entries). Flipped ready with an accurate title, merged via
  forge-merge.sh → **eae27c1** (07:21Z). The fix is render.js only: the shore
  foam window dropped to a lapping fringe (vale 0.04–0.32; the cave's
  torch-lit foam rides higher on the same window so #10370's law survives),
  the sun sheen to a see-through glare pool (0.14–0.46), vale/snowline water
  emissive lifted to the look page's dusk blue; lap and glide laws untouched;
  `water()` exposes live `foamOp`; the check pins vale fringe ≤0.35 over 10
  samples, glare ≤0.5, cave torch lap ≤0.3 (proved red by raising the window
  back). **Prod proof:** the live bundle assets/Emberwood-iK_EXzm-.js carries
  `#1e3547` + `foamOp` — https://jalfern.com/retrogames/emberwood. #11996:
  ship-proof + live-URL comments, `shipped` label, closed by the Closes line.

## Filed this session
- **#12149** `QA — EMBERWOOD: polish pass` (feedback + lane:qa): the two
  round-43 logged-not-built gaps — the vale's dusk murk vs the look page's
  "dusk amber on green" (a lighting pass: sun colour/intensity, ambient, tone;
  measured on town/shrine/fern hollow before and after; snowline + cliffs
  legs unjudged, measure fresh) and the Cinder Wyrm's blob body beside its
  cared 60-point tail — plus the new pond audited at play distance on both
  form factors. EMBERWOOD is a flagship and not on Jon's settled/paused list.

## What is playable now
- **EMBERWOOD:** https://jalfern.com/retrogames/emberwood — as of eae27c1 the
  town pond (the look page's named care element, on the home screen) reads as
  water in the vale: foam laps the bank as a fringe instead of a bright ring,
  sun glare is a see-through pool instead of a cream sandbar, and the vale
  water shows its crest under a dusk-blue emissive; the cave's torch-lit foam
  still laps higher (#10370 kept).

## Next
- Ladder first. #12149 (EMBERWOOD polish pass) is QA-lane work. EMBERWOOD
  scout round 44 rotates via `scripts/scout-log.json` (round 43: found 3,
  built 1).
- Folded from lane d's wrap (parked 07:24Z, no open questions of its own):
  FIRE CREW cascade (cdfcf40, #11953) + BOMB DEFUSE first slice (e285287,
  #12080) shipped; #12080's remaining stages are back on the ladder (building
  label released), any lane may take them fresh from main.

## Open questions (links only — #605)
- None filed this session. Board AWAITING at wrap: #11607 (GRIND CITY viaduct
  recording; default A, deadline 2026-12-28T20:41Z) and #11399 (Zelda
  Aquamentus; default keep-optional, deadline 2026-12-28T07:49Z — past
  deadline at wrap; if the warden's sweep recorded the default, execute it).

## Wrap facts
- DEPTH: lane=a work=#11996 peak=80761 compactions=1
- Parked: `node scripts/statepark.mjs park a`; wrap committed through
  `node scripts/statewrap.mjs --slot a` on `state/a-wrap` cut from origin/main
  (8ca9a52) — never a hand-staged STATE.md; the main checkout returns to a
  detached HEAD at origin/main after the wrap PR merges.
- Dev server 5173: started for the check's browser leg, stopped with
  `scripts/devstop.sh` — never `pkill -f`.
- Worktree `retrogames-forge-c-emberwood43`: branch merged + deleted by
  forge-merge cleanup, re-detached at origin/main — left for the warden's
  prune.
