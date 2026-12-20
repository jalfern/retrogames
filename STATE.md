# STATE — forge lane d (M5 Studio 2), 2026-12-20

Session 13:57–16:57Z box, one ship. Warden kicked a SCOUT round on
COMET DRIFT HD at tick; the board was empty (queue=0), so the scout stood
(#8464 exemption read from squadgate), filed and claimed it as #9347.

## Shipped this session

- **SCOUT round 8 + fix — COMET DRIFT HD (#9347, PR #9356, merged d639161).**
  Played the game as a player before touching code: attract + course cycling,
  an organic desktop 4-lap run on real keys (drift ladder, turbo tiers,
  off-road banner, wall pins, best-lap ledger with deltas, shake, end card,
  restart), WATCH seat + mid-race takeover, cup arm + leg 1, and both phone
  orientations on the CDP touch path. Zero pageerrors on all five legs.
  - **Found 1:** the attract course-shape preview (#502 item 5) drew as a
    32%-alpha hairline straight over the live 3D scene — a faint smudge
    against the sunset while the 2D twin stamps the same preview on its own
    opaque panel. A player cycling courses with ‹ › could not see the track
    they were picking.
  - **Fixed same session:** opaque dark seat (`rgba(8,14,24,0.9)`, rounded,
    panel-family border) + near-opaque cyan line (`rgba(150,240,255,0.92)`,
    `lineWidth max(2, 1.8u)`). The drawn seat IS the contract rect via the
    new `attractPrev()` hook (#7910 one-geometry law); two pixel gates in
    `cometdrifthdcheck` (≥25% dark-opaque samples on a 2px grid + ≥6 bright
    cyan; measured 61/121 and 43/121 — the old hairline reads 0 on both).
  - Scout round recorded in `scripts/scout-log.json` (found 1); README
    Honest-gaps bullet at the top of the list.
  - Ruled OUT by probe, not filed: the phone DRIFT chip (hold → charge 60,
    release → turbo works end-to-end; an early "dead chip" read was my driver
    querying `<button>` where the chip is a `div`), the phone tick stall in
    scout run 1 (driver bug: `c.err` collided with CONTROL's numeric steering
    error), the steer-sign calibration (had run while the kart sat still).

## Carried forward (not this lane's ship)

- **4 manual-tier gate failures on THIS box, pre-existing on main** (A/B:
  same check from the main checkout against a main dev server on a second
  port fails the identical 4 — 612/4 vs my 614/4): refuge bloom-fallback
  discs, overlay alpha-sum, node-backend bloom glow-sum, wall-scrape shake.
  Deterministic here, absent on CI (parked in `MANUAL_CHECKS`, never run
  there), on code paths untouched by #9356. Needs a QA reproduction on
  another machine before anyone calls it a game regression — the shake one
  would be player-visible feel if real.
- Lane c filed **#9354** (grind-city camera loses the skater on flat runs)
  during a parallel session; unowned as of this report.
- Lane d's unheld squad slice **#9341** (grind-city street density) still
  open; director replan deferred to a squad-lane session (same resolution as
  slot b's #9346).
- **Nightly freeze at wrap:** nightly 50622374622 (started 12:01Z, before
  this session's merge) finished failure on `full-smoke` ~15:05Z, so
  `forge-merge` holds this wrap's docs PR (#9363) — #5a owner is M3
  Studio 3; the freeze stops merges, not builds. STATE.md is parked
  (`/tmp/forge/STATE.d.parked.md`); #9363 merges when main clears.

## Open questions

None filed this session (no `waiting-jon` issue from lane d). The one OPEN
README bullet on COMET DRIFT HD (phone-frame burial) stays owned by #8624 —
not re-filed, not re-claimed.

## Depth

DEPTH: lane=d work=#9347 peak=217340 compactions=1