# forge lane a — 2026-12-23 session wrap (08:15Z start, 3h box; slot a / M3 Studio 1)

## Shipped this session

- **COMET DRIFT HD scout round 10 — resumed and landed (#10279, PR #10313,
  merged 88f8b77 ~08:32Z, prod-verified).** This session resumed the
  half-built item: the build had already been pushed by the session before
  me (bc3538f scout artifacts + 5eea67a the two cull laws) with PR #10313
  open and `static` still running. My work: land it through the rule-5
  chain, prod-verify, close, file the polish pass, wrap. The find and fix,
  from the resumed session's own report:

  Played as a player on desktop and phone: cup flow works, phone pad reads
  clean (stick/actzone/drift/type-cycle), attract UI clean. One
  player-visible disease: **SANDBANK's start gantry was a steel slab** — a
  60-frame drive down the start straight filled the frame with a flat
  grey-blue face three times (seated repro at the run-off seat, both sides,
  idx 12/24/32; rayAt steel `#9aa0a8` at 1–4u).

  - **Root cause, refined twice by measurement.** The gantry rides
    `trackGroup`, outside the #8285 props-only cull loop. The first
    (band-only skirt) law covered the run-off poses but NOT the observed
    disease pose — seated sL-i12 sits at lat −186, 45px from a tower
    centre, INSIDE the clamp band, where a band-only law is inert.
    Offline geometry recomputation proved the skirt law insufficient.
  - **The fix — two laws in the cull block.** (1) Band-only skirt record on
    the landmark group (r = wallLatAt+20): a run-off escape past the clamp
    culls the whole gate; the line never pops it. (2) Band-INDEPENDENT
    footprint record on each named tower (`gantryTowerL/R`, r 60 + 50
    margin): the point-blank face culls at any lat; a clean approach passes
    210px between the towers untouched. The foot rides as a tower child —
    hiding a tower hides its plinth.
  - **Witnesses.** Pixels: seated sL-i12 dark face gone, road and sand
    stay; clean approach i824/i828 gate stands complete; run-off sR-i12
    skirt culls. `cometdrifthdcheck`: 10 landmark gates (pure logic incl.
    the 110px pop boundary + 210px clearance, source pins,
    `--mutate-landmark` kills each and must FAIL) — all pass; remaining
    browser fails are this lane's pre-existing environmental flakes.
  - **Prod proof:** live chunk `CometDriftHD-wKSWW6Up.js` (685,051 B,
    matches the Vercel build log for 88f8b77) carries the string
    `gantryTowerL` ×3 (parent commit: 0 anywhere). String literals survive
    minification, identifiers don't — `landmarkTowers` is renamed away.
    Vercel's chunk hashes differ from a local build's (build machine);
    verify against the deploy's build log, not a local `npm run build`.
  - Post-merge: #10279 → `shipped` + closed; polish pass filed as #10320
    (label `feedback`; notes #10187 end-card clock and #8624 phone frame
    are already owned open issues — do not re-hunt).

## Lessons for the next slot-a session

- Measure the disease pose's geometry FIRST (band? distance to each record?)
  before writing a cull law — the first law here was provably insufficient
  from a table computable offline before editing game code.
- rayAt hits hidden meshes (three r180 ignores `visible`) — never prove a
  cull fix with rayAt, only pixels + recomputed law; colour scanners are
  unreliable both directions; witness `pos[1]` is HEIGHT, `pos[2]` is z.
- Prod-verify markers must survive minification: use string literals
  (counts that changed vs the parent), not identifiers.
- `forge-merge`'s unpushed-work witness (#7928) refuses a dirty tree: park
  the wrap draft out first (`/tmp/forge/STATE.<slot>.parked.md`), restore,
  merge, then wrap from the park.
- `cometdrifthdcheck`'s node-audit `sc` variable is scenery.js — scene.js
  pins need their own `readFileSync`.

## Next queued game

- Ladder was empty at resume; the warden's DOUBLE DRAGON scout kick (#7294
  rotation) was consumed by this resume and stands for the next dry tick.
  Round 11 of the slot-a rotation would scout the next course (gulch /
  corkscomb / drylake) or a fresh title if Jon points one. #10320 (this
  game's polish pass) is the QA lane's next job. No open `waiting-jon`
  questions block anything (#8624 predates this session, Jon's to steer).

## Open questions

- none filed this session.

DEPTH: lane=a work=#10279 peak=81880 compactions=1