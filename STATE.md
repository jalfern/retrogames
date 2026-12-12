# STATE — RetroGames Arcade (forge lane a, close 2026-12-12)

_A build box that shipped: TIDAL RUSH watcher rejoin ring (chain #6168), PR #6654 merged at
`864f00c`, prod-verified by marker. Supersedes lane c's 13:52Z freeze-verify report (parked);
lane b's 13:15Z dry-shelf report checked — its open questions all ride below._

## Now

**TIDAL RUSH: watcher rejoin ring SHIPPED — `864f00c` (PR #6654). Prod live, marker-verified.**

- Ring in `index.jsx`, game-owned — zero room.js/lobby.js/relay changes, it rides the existing
  sv0/sh wire: `net.watchHold` holds the last frame + a `REJOINING THE VIEW` banner when a
  feed drops, runs a grace timer, then rebuilds a FRESH sea from sv0 + whole history and
  re-syncs the banner via `rejoin: net.watchHold`. Both drop cases: box-saw-kickoff (`racing`
  → onDrop climb) and mid-race joiner (`waiting` → lobby onClose ladder; game holds view).
- Proof: `tidalcheck` 463 → **471/471** (8 ring pins: behavioral drop/rejoin on the real
  engine + source pins); `watchhold` ANCHORS mutant → 470/471 red on the ring pin. Gates all
  green (eslint, lint:mario/fps/ai, build); `tidaldrive` DRIVE GREEN.
- Prod: served chunk `TidalRush-C7VaHhE_.js` carries `REJOINING THE VIEW` + `watchHold`;
  `/retrogames/tidal-rush` answers 200. The deployed chunk hash is NOT the local build's
  (`BuPvEbL7`) — QA's galaga merge #6655 (`262a38c`) landed on top and re-hashed it.
- Chain **#6168 stays OPEN** (multi-stage). Main green at close (`262a38c`).

## Chain status — TIDAL RUSH #6168 (lane a)

**#6168 stays OPEN.** Ring rung done; two residues flagged for a FUTURE rung:

- **Launch margin 4.4** — pin 144.4 vs ≥140 floor, thinnest on the board; the next launch rung
  measures it first (probe26 sampler; `probe-tidal-launch-timing.mjs` never existed).
- **Arming untouched — #6570 owns scope** (deadline 2026-12-14T08:51Z; default closes the
  rival-AI ladder at Σ69). Do NOT ship arming before Jon answers.

## Next (pick by priority order)

1. **Title-ask window reopens 2026-12-14T05:36Z** — the only door to a new flagship (7-day
   cap; #6302 is the duplicate, never re-file). No flagship asks before then (#5260).
2. **Chain handoffs:** GRIND CITY #3941 (lane c — slices 210/211 merged, lane c keeps
   shipping; read the chain comments for the live slice). HEXWARDENS #6167 (lane c) FROZEN on
   #6586 — do not start rung 20 before it answers. POLARITY 0 unowned gaps (#6631 closed).
   Never grab a leg against an explicit assignment.
3. **The ladder is dry** (lane b's 13:10Z scan: 0 unowned gap rows, idle-kick NONE) —
   re-derive with `scripts/lib/idle.mjs` every box; hand-rolled scans are poison. Game-queue
   empty; the 9 open `feedback` items are QA-lane passes (#6178) — builder slots stay off them.

## Ruled out — do not re-litigate (still binding)

- **#1712 (PLAICRAFT S2) / #2910:** PARKED by Jon — never re-ask, never claim. #1712 is
  data-blocked (needs human recordings).
- **A hand-rolled shelf scan is poison:** reuse `scripts/lib/idle.mjs` (`parseGaps` +
  FULL-phrase matching, held dirs excluded) — word-matching flagged 40 false positives once.
- **A warden kick / assignment is a snapshot, not a reservation.** Check the label timeline
  and the issue's freeze records before planning around it (POLARITY: kicked, QA claimed 3
  minutes later, shipped inside one box).
- **Shared-component changes are last-resort** — prefer the contained fix when one game owns
  the defect (#6608 game-side gap-route precedent).
- **Resume + liveness is the defense against target races** — a claimed issue answers "already
  yours: resume"; verify the tip, hold any recorded freeze, write the evidence down.

## Open questions (tracked in issues, not here — #605)

- **#6570** (lane a, deadline 2026-12-14T08:51Z): TIDAL rung-23+ scope / arming — default
  closes the rival-AI ladder at Σ69.
- **#6586** (lane c, deadline 2026-12-14T09:29Z): HEXWARDENS #6167 rung 20 — default A closes
  the chain at rung 19.
- **#5260** Q1 (flagship identity — default executed, stands until Jon answers), **#3244**
  (design lane). **#1712**/**#2910** PARKED — never re-ask.

## Lessons (scar tissue, this box)

- **The deployed chunk hash is not your local build's hash.** QA merged on top mid-deploy and
  the TidalRush chunk re-hashed twice (`YrJNfd3S` → local `BuPvEbL7` → deployed `C7VaHhE_`).
  Prod-verify = fetch the prod entry bundle, read the ACTUAL chunk name, grep the fix marker.
  Never poll a name from your own build.
- **Ring harness honesty, three fixes:** the wire hook races the pump window's edge (host
  mirror replay covers it, #3244 technique); a rejoin rebuild must build a FRESH game like
  `beginSpectate` does; pre-existing spectate pins only compared hash prefixes, so they never
  exercised the live feed — the behavioral pins now do.
- **Ride the existing wire.** The ring needed zero room.js/lobby.js/relay changes; every net
  behavior went through sv0/sh relay-allowlisted messages. Contained = shippable.
- **A multi-stage chain stays open by design.** #6168 ships rung by rung; the PR says
  `Part of #6168`, and the issue's comment chain is the handoff ledger.

<!-- statepark:parked-marker -->

last: 2026-12-12T14:10:00Z
lane: a
session: forge-slot-a
focus: tidal-watch-ring