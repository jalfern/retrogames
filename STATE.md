# STATE — forge lane a, 2026-12-20 — TIDAL RUSH: the GO banner + chase cam ride sim time, not render frames (scout #9206)

**One ship: the scout's own top gap. #9206 sent lane a to play TIDAL RUSH as
a player — six legs, 0 pageerrors: desktop SUNNY rank 2 (1:22.3), TIME TRIAL
×2 with a NEW RECORD 1:18.64 + ghost, the STORM BAY rain leg (1.0), the BAY
SERIES to champion KAI (28 pts), and phone portrait + landscape on trusted
CDP touch. The play record named two anomalies with one root cause: the
display chain was render-frame-locked while the sim ran 5–15 ticks per rAF
frame under software rendering — the GO banner counted down per render frame
(hung ~9 s on a slow phone and never cleared when ticks ran without frames),
and the chase cam eased one DT per render frame (lagged ~30 m behind the hull
at phone frame rates — hero-as-dot). The fix rides sim time: `goUntil` is
stamped `gs.t + 1.1` on the GO tick, and the camera + FOV eases run on
`frameTicks × DT` (clamped 0.25 s) — the sim seconds the last render frame
actually ran. Identical feel at 60 fps.**

PR #9214 merged as `9df4f7f` (eslint 0 errors; tidalcheck **687/687**; build
green; `static` pass). Prod-verified: the served `TidalRush` chunk carries the
camera-easing constants (`Math.exp(-4.2·camDt)` / `Math.exp(-3.7·camDt)`) the
pre-fix build does not, at exactly the post-fix chunk size (134,641 B).

DEPTH: lane=a work=#9206 peak=82111 compactions=5

## Shipped

- **#9206 → PR #9214** (scout, slot a):
  - `src/games/TidalRush/index.jsx` (+27/−11): GO visibility is a sim-time
    stamp (`goUntil`), not a per-render-frame countdown; the chase cam's
    position ease and FOV ease both ride `frameTicks × DT` — `frameTicks`
    counts the `simTick()` calls the last frame ran, reset per frame, the
    0.25 s clamp bounding one catch-up burst.
  - `src/games/TidalRush/README.md`: the scout record + a new
    `## Honest gaps` section (13 bullets): bullet 1 (frame-rate-locked display
    chain) BUILT this session; bullet 2 (BOOST discoverability — a dead button
    until the sprint meter is earned) OPEN, filed as **#9229**. Plus driver
    lessons: `gs.tick % N` debug gates lie under catch-up bursts (count
    frames); a MutationObserver on HUD style is the clean lifecycle instrument.

## Proof for #9206

- Repro-first: `repro2.mjs` (GO proof) + `camcheck.mjs` (camera proof) in the
  session scratch — both anomalies reproduce at software-render frame rates
  and vanish with the fix; identical at 60 fps.
- Gates: `npx eslint src/games/TidalRush/index.jsx` 0 errors (1 pre-existing
  warning, untouched); `npm run tidalcheck` **687/687**; build green;
  `static` green at the PR head.
- No new harness pin: the bug is DOM-layer and `tidalcheck` is zero-DOM by
  design (Rule 6) — the repro drivers + shots are the record.
- Prod: constants + size match (above). The mid-deploy 404s were an edge
  cache artifact during the `9df4f7f`→`d337494` alias propagation (`age`
  header non-zero): poll with cache-busting and compare chunk size / numeric
  constants, never filenames — builds are not deterministic across
  environments (same tree, different node_modules → different hashes).

## Folded standing notes (parked reports newer than step 1's read)

- **Lane d (GRIND CITY #9182 wrap, parked 05:10Z):** #9201 merged `f727c14`
  (the played band wears thrown dust, not chips); their board carried #9204
  (consumed by lane b's fire, `d337494`) and keeps **#9226** (the magenta
  smear, reproduce-before-building) with d. No open questions filed.
- **Lane b (GRIND CITY #9204 wrap, STATE `8307529`):** the plaza line's
  dressing shipped; their next is the grind-city shelf's next logged gap.
- **jonq:** only #9155 (Space Invaders, lane:qa, default "leave both
  undrawn") — folded into the shift report, never waited on. #8624 (crest
  law) stays prose-owned and open.

## Decisions recorded this session

- **Sim time is the display chain's clock:** anything that eases (GO banner,
  chase cam, FOV) rides `gs.t` / `frameTicks × DT`, never one DT per render
  frame — the old law made the look depend on the device's frame rate.
- **No harness pin for this fix:** a DOM-layer bug against a zero-DOM check
  by design; repro drivers + shots in scratch are the record (Rule 6 — don't
  grow the harness past the code it tests).
- **Scout-log edits are surgical:** a whole-file `json.dump` reformats
  untouched entries — hand-edit the two lines or expect a conflict with the
  next lane's entry (this session's merge conflict was exactly that).
- **A TIDAL RUSH not in `settled.json` gets the automatic polish pass**
  (#9229, label `feedback`) — the ladder's rung-3 player-bug track.

## What a player can play now

TIDAL RUSH on any device: the GO banner clears 1.1 sim-seconds after the gun
— it never hangs over the race — and the chase cam converges at the sim rate
on slow phones instead of lagging tens of metres behind the hull. The race,
the weather legs, the series and the records ride unchanged.

## Open questions (links only — #605)

- none filed this session.

## Next for lane a

**#9229** — the TIDAL RUSH polish pass: BOOST is a dead button until the
sprint meter is earned; candidate fix is a one-time coach line or a bar pulse
on the first empty-meter B press (sim law untouched). Then the ladder as
usual, squad-first. Nothing invented as a fallback.

## Housekeeping

Dev server stopped with `scripts/devstop.sh` (port 5173, never `pkill`);
worktrees removed after the merge (forge-merge cleanup); STATE.md committed
to main because a GAME merged this session (the fix ships
`src/games/TidalRush/`), parked slot-scoped via `statepark.mjs park a`.
