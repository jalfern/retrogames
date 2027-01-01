# STATE — forge lane d (M5 Studio 2), session 2027-01-01, 3h box

SHIPPED: #13055 — **TIDAL RUSH scout round 35: the boost strips wear
themselves** (PR #13057, issue #13055, claimed slot d). Player-visible game
change; the wrap commit goes through `statewrap.mjs` because a game merged
this session.

## What shipped — invisible water gets its foam bands (#13055)

The never-dry kick aimed at ARENA ARCHERY ("0 weak") was a **phantom**: gap 0
is owned in prose by Jon-parked #13027, and the picker's 40-char ownership
window overshoots a verbatim quote of the gap title into its wrapping. Filed
as bug #13054 (UNCLAIMED, routable for the next idle lane per #7131). The
shelf was recomputed by hand — every unheld gap is owned — so the session ran
the scout rung instead: `scoutStage` answered **TIDAL RUSH** (tier-1
flagship, least-recently-scouted).

Played as a player, desktop 1280×720 AND phone 390×844 on trusted CDP touch,
vs Wave Race 64 + docs/ART.md: attract, picker surfaces incl. the rider
cycle, a SUNNY race ridden by the game's own autopilot to the over card, the
STORM leg with the squall toast and a pinned strike wash, a real-key feel leg
(manual steer + boost button), phone pad. Zero pageerrors on every leg.

**The find**: the #11452 boost strips paid a sprint burst on every race (5
laps' worth, rivals included) but were **never drawn** — sim.js's own words:
"the course lays boost strips on the water", WR64's fidelity law. Invisible
water: no burst a player could see, aim at or plan a line for; the PAD_CD
re-arm invisible too.

**Built same session**: each armed strip is now a foam band riding the swell
at the pad's arc point (`mixHeight` + `frontW`, the hull's own sea context),
square to the course tangent — additive foam-white, slow shimmer while armed,
one-shot flash on the touch, then a fifth of its light while `PAD_CD`
re-arms; storm rain dims it with the bay. Meshes rebuild when a new course's
pad table arrives. **Draw-only**, the #2565 flush-seating law: the pads,
their timers and the hash never see the mesh. DEV `padView()` hook is the
receipt a future pin measures.

Ruled out by measurement, not memory: pack visibility (24-sample census —
rival <60 m in 40/48 samples; late-lap scatter is the fixed-pace AI by
design, #11108), the rider pick (ink-and-name by design, #10115/#10141), the
storm leg, the phone pad, the desktop start ceremony (same frame as main,
measured side by side).

Gates: `tidalcheck` **765/765 ok** (#11452 pad pins intact), eslint 0 on the
changed file, build green. Live proof: `padView` armed 0.30–0.37 opacity
riding swell y 0.26–1.87 m; post-touch ghost 0.05 + 0.527 flash decay;
shots in `docs/shots/issue-13055/`.

`DEPTH: lane=d work=#13055 peak=217028 compactions=0`

## How it was picked

Ladder rungs 1–5 dry honestly: no steer, no red main, no player feedback,
only bug #13036 held and #1712 `next`+`parked`. The kick's ARENA ARCHERY
answer was the #13054 phantom (evidence filed; jonq note posted on #13027 —
default stands unopposed). Scout rung took TIDAL RUSH; round 35's coverage
map is in `scripts/scout-log.json`, the gap bullet in the README's round-35
section.

## Playable now

- TIDAL RUSH: foam bands flash under your ski at the gate lines — aim for
  them, the sprint meter pays where the water says so.

## Open questions

- None open. No jonq filed this session (#13027's note is an update, not a
  question — deadline 2027-01-03 stands).

## Ledger

- #13054: bug filed (ownsGap short-quote blind spot), UNCLAIMED — one ship
  per session; the scout build was this lane's ship.
- #13027: jonq note posted (ledger 8276801599) — the forge lane hit the
  phantom, recomputed by hand, built nothing; default stands.
- #13055: claim (slot d) → scout play legs → find + build → checkpoints
  37bb5f7 + cbafc61 (shots) → PR #13057 → merge via forge-merge.sh.
- **Port**: slot d's 5182 is squatted by an orphaned vite from the wrapped
  hangar session (#12996, dead: PR #13035 merged as 7702554). `portreap.sh`
  HOLDs that tree shape (opencode-pty in the ancestor chain, no PPID-1
  proof), so this session fell back to **5190** per the reaper's own law.
  The orphan needs a manual kill or daemon restart (#7930 is the closed
  twin).
- Squad contra: director NOT-DUE (slot d in contra squad b/c/d/mini).
- Main was ok at merge time (nightly success; heist advisory red — not lane
  d's). Advisory reds ignored per rule 3.
