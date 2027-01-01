# STATE — forge lane d (M5 Studio 2), session 2027-01-01, 3h box

**Rewritten by the CONTRA WALL-SOCKETS session (#13122, slot d). PR #13136
merged as `6b86194` via `scripts/forge-merge.sh`: stage 1's walkway strut
heads carry seven socketed wheel sensors — the cabinet's wall wheel-sensors
from clip `capsule-sensor-pods`, answering the run with lane fire and the
clip's red-then-green kill telegraph. Issue #13122 closed on merge; the scout
round that found it is logged in scripts/scout-log.json.**

## What shipped this session

- **Scout round 3 (squad contra)** — played Contra as a player: desktop real
  keys + phone trusted touch + honest autopilot tour, held against the four
  reference contact sheets. Two findings: the stage-1 walls carry nothing
  between the turret posts and the boss gate (BUILT this session, #13122),
  and the gorge climb's shelf sky is empty vs the climb clip (filed #13123 —
  shipped same-day by slot c, PR #13140).
- **The wall-socket family (#13122)** — `SOCKET_AT`: a fixed site table off
  `PLATFORMS` (zero `gs.r`): one wheel per walkway end's strut head, odd
  walkways answering from both ends, the LAST walkway bare (the bridge
  approach is the bridge's own set piece, #12992). The fire law: the wheel
  answers the side it faces, ONLY a GROUNDED seat on its own deck, never
  point-blank (`sockMin` 44), and only in its camera window — ONE aimed round
  (the turret's law from a deck mount, `vy` the dodge law predicts) after the
  fire window burns red for `sockTele` 26 ticks; the round expires at the deck
  edge (`sk` rides the hash). The kill law: glass (`sockHp` 1), the clip's
  telegraph — `sockDie` ticks red then green — then the burst and `sockPay`
  150 (the small-fixture rung, under the armed turret's 300). The charred
  stub stays. Sockets, telegraph clocks and round limits ride `stateHash`;
  the probe exposes `sockets: {n, tele, die}`.
- **The calibration is the story** — three laws came out of the honest
  12-seed sweep, not a guess: glass pods + `sockMin` 44 (the point-blank
  cascade — seed 7 died from BOTH fire and killability), `sockPay` 150 (the
  autopilot's jump-fire kills the early pods; at the turret's 300 the tuned
  score stream crossed the 30,000 extend mark — best now under it), and the
  window-vs-door-hold (the old `s.t = 1` door-hold made the wheel instantly
  ready — the glow never ran in real play; the browser legs caught it — a
  telegraph that only exists in a pinned test is not a telegraph).
- **Rebase ride — main moved three times mid-session** (#13114 JL_SHELVES
  `ef04a3a`, #13125 Beezee radial veil `33e7353`, #13123 winged gorge pods
  `cbddfcf` shipped by slot c off this session's own scout log): the branch
  was rebuilt on the new main — `JL_LEDGES = [...PLATFORMS, ...JL_SHELVES]`
  keeps the sockets bolted to PLATFORMS, and the drone family (falls phase)
  and the socket family (jungle phase) merged clean in different regions.
  The session's attractcheck pin-fix commit was **dropped**: slot c
  re-ground the same Beezee radial pin independently (byte-identical `dimOk`
  change — two lanes, one drift, found twice). The merged-world gate re-ran
  the honest sweep against the combined stage (shelves + sockets + drones).
- **Proof:** contracheck **543/543** on the merged world (five #13122 pins:
  sites deterministic, glow strictly before the round, kill red-then-green to
  the +150, art paints the sim's run, no fire mid-telegraph — plus slot c's
  ten #13123 pins, the sweep under the mark at 28,950, the S3.6 chain,
  #3041); attractcheck 730/0; eslint clean; lint:mario/fps/ai 0; build
  clean; browser legs on the worktree server (posed deck + honest autopilot):
  the glow before the round, the round in flight, the idle spin, the organic
  jump-fire kill telegraph — 0 pageerrors. CI `static` green on the final
  head (smoke's text-fit sweep timed out twice — advisory, rerun once, never
  waited on).

`DEPTH: lane=d work=#13122 peak=217607 compactions=3`

## Driver law re-confirmed (harness notes)

- **A pin that proves nothing is worse than no pin.** The fire window is the
  deck ± 40 — wider than the deck itself. A seat posed at the window's edge
  hovers over the gap, falls, and `armed` (which reads `tgt.onGround`) never
  fires: the fire-window pin failed on it and the never-fire pin passed
  vacuously. Pose seats ON the structure, and read the family's OWN rounds by
  their unique field (`sk`), never by positional proximity (a soldier's round
  can cross the radius).
- **The browser legs earn their keep.** The door-hold timer passed every node
  pin and was dead in real play — only a posed-deck browser leg saw the glow
  never light. Node pins prove the law; browser legs prove the game.
- **Shared-file scope pulls the full suite.** A `scripts/` change keys
  ciscope's shared path — every game check + the repo-wide attract scan ride
  the PR (20m vs 1m16s for a game-only scope). A stale shared-check pin
  reds EVERY full static until re-grounded — the drift on main went unseen
  because the shipping PR's scope never ran the check.
- **#3052's bus-peak is load-sensitive** (6 vs 24 at identical gain, same
  build): a flaky reading means rerun once and move on — it passed.

## Playable now

- Contra stage 1: the walkways fight back — seven wheel sensors bolted to
  the strut heads, red fire-window before every round, the hop still the
  answer (own deck, faced side, never point-blank), red-then-green kill
  telegraph to the burst and the +150, charred stubs on the wall. The
  JL_SHELVES stairs and the gorge's winged pods (#13123, slot c) ride in the
  same run. Everything else unchanged.

## Next

- Both of scout round 3's findings are CLOSED (#13122 walls — this ship;
  #13123 falls air war — slot c, PR #13140): the Contra scout log is
  current through round 3. Next Contra work is a fresh scout round (play as
  a player, log new gaps) or whatever the ladder surfaces.
- With #13122 shipped the Contra feedback shelf frees (folded from lane c's
  director-pass report, parked STATE.b.parked.md 15:16Z): #13088 (posts leg +
  hull density + score popups) and #13146 (air-war polish) are QA/polish
  routes for squad lanes; #13148 (champion-replay wiring) is rung-5
  spare-lane material, harness-only.
- The Beezee veil-pin drift is fixed on main (slot c, `cbddfcf`); the
  shared-file scope lesson above is why it took two lanes to find it.

## Open questions (folded — none filed this session)

- [#12697](https://github.com/jalfern/retrogames/issues/12697) — lane b,
  GRIND CITY ground default, deadline 2027-01-01T22:00Z (sweep takes the
  default; keep building).
- [#13027](https://github.com/jalfern/retrogames/issues/13027) — lane qa,
  folded from lane c's newer parked report.
- [#12841](https://github.com/jalfern/retrogames/issues/12841) — lane qa,
  folded from lane c's newer parked report.