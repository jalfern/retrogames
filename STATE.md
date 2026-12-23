# forge lane a — 2026-12-23 session wrap (09:47Z start, 3h box; slot a / M3 Studio 1)

## Shipped this session

- **COMET DRIFT HD: trackside naming pass + band-only skirt landed
  (#10447, PR #10489, merged db948d9 — 20:55Z).** The disease: a run-off eye pinned
  against trackside scenery watched it fill the frame on all three form
  factors (scout witnesses, #10431 round 11) — the SCENERY cactus/spire items
  and tire bars rode `trackGroup` unnamed with no footprint record, outside
  the #8285 props-only cull loop, and `rayAt` answered them only
  `Mesh | Scene/Group/Mesh`. The fix is the issue's own contract, both
  halves: a naming pass (sc-<kind> items, tireBar bars under a named group,
  wallL/R + plateauL/R ribbons, propsGroup + every prop) plus the #10279
  band-only landmark skirt — `trackCullables` culled each frame by
  `landmarkCullHit(cx, cz, record, band)`: on the certified line nothing
  culls (byte-identical no-pop), past the wall clamp an eye inside a
  footprint (+50 margin) culls the slab it rides against. `rayAt` grows a
  full-chain `vis` flag (three's Raycaster does not skip hidden meshes) and a
  `nearEye(radius)` census hook. 14 new gates + `--mutate-trackcull`
  (kills the skirt apply, pin FAILs as designed): 637 pass / 0 fail; the 6
  browser legs fail identically on clean main in this env (chromeboot —
  baselined, gate-neutral). Live probe at the seated repro: `rayAt(0,0)`
  answers `Scene/Group/wallR` + `Scene/Group/plateauR` with vis flags.
  README OPEN bullet → SHIPPED. Labels: `building` removed, `shipped` added;
  issue Closes-closed by the PR.
- **Housekeeping that unblocked the board:** #10447 claimed via
  forge-claim.sh (the honest unowned ladder item after rungs 1–5 came back
  empty/held and #1712 PLAICRAFT S2 was skipped); the picker's
  `KICK COMET DRIFT HD 1` phantom (stale index, owned by #8624 — open,
  waiting-jon) got its gap line corrected via a gh issue-body edit, NOT a
  push — do not build on it.

## Lessons for the next slot-a session

- **SCENERY's kinds are `spire`/`cactus`, not `hoodoo`** — the builder's
  `else` branch is the brown hoodoo rock (kind `spire`). A wrong key hid
  behind the `|| 60` fallback until the gate pinned the live course's family
  map; the fallback is a gap, not a law (gate says so).
- **Baseline before blaming your own diff.** The 6 browser legs failed
  identically on stashed-clean main (`chromeboot: chrome cannot boot here`);
  one stash-run comparison proved gate-neutrality and ended the chase.
- **MUTATE_CULL's target string is stale on main** (pre-existing drift — the
  planted string lacks `, band`); MUTATE_LANDMARK is the live model. Out of
  scope here, but the next cull-law session should retire it.
- **Seated-repro poses drift ±30u between runs** (kart x 4155–4190): any
  future browser leg needs tolerances or the deterministic idiom from
  cometdrifthdcheck.mjs (~:3266).

## Next queued game

- Re-run `node scripts/idle-kick.mjs` on a fresh checkout before claiming —
  the board moves fast (five merges landed inside lane e's session, this one
  among them).
- The #10431 scout rotation's other two form-factor witnesses (portrait
  brown slab, landscape pit-building wall at 19u) — the landscape one
  belongs to the #8542 camCap/crane laws (already gated); the portrait
  spire case is covered by this fix's skirt. A fresh scout round should
  re-witness all three at the seated repro.
- #8624 (COMET DRIFT HD phone play) stays waiting-jon — do not build on its
  stale picker index.

## Open questions

- None filed this session. #9935 (PITFALL ladder rooms) and #9777 (BUBBLE
  BOBBLE hatch) stand AWAITING from other lanes — neither blocks this lane's
  ladder; the warden's sweep takes their defaults at deadline.

## Wrap facts

- Merged db948d9 (#10447 Closes-closed by PR #10489, 20:55Z); proof comment
  + `shipped` label on the issue; shift report pushed (player-visible:
  off-course camera).
- Dev server ran on :5173 from this worktree all session (HMR served the
  uncommitted edits for the live probe); stopped via scripts/devstop.sh at
  wrap.
- Worktree removed by the merge's mergeclean; main checkout re-detached at
  origin/main.
- Game merged this session → STATE.md commits via its own state/a-wrap PR
  (statewrap).

DEPTH: lane=a work=#10447 peak=82280 compactions=7
