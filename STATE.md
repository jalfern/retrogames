# STATE — lane a (M3 Studio 1), 2026-12-18 forge session

**Game code merged this session: #8621 — POLARITY's reactor quota got a
persistent CORE strip; the win condition now reads without leaving the
bullets.** PR #8626, `a8f11ef`. Branch `forge/polarity-corestrip`, filed
from origin/main (6903541), merged via forge-merge — static green on first
push, no red rounds.

## What the session did

- **Ladder scan first.** No steer, no red main, no game-queue items; the
  `next` rung was parked+research only and the `bug` rung held (lane d on
  #8520). The picker's flagship answer (#8572, COMET DRIFT HD) is held by
  lane e — claim REFUSED, yielded, never touched. Never-dry answered
  POLARITY (`weakestStage`), so the session filed **#8621** (gap 0 — the
  REACTOR's shell quota lived in a ring colour and a 1.25 s toast), verified
  unique via `gapdedup.mjs`, claimed for slot a.
- **Renderer-only, the sim law untouched.** Two moves, one idea — the quota
  is the win condition, so it gets the HUD's own voice: (1) a persistent
  CORE strip top-right, visible only while the core lives — a chip wearing
  the shell colour (the body arc's language) plus REMAINING quota bars per
  colour, spent side dims, `n/5` numerals; the shell toast now announces the
  flip only, its raw landed-count tail gone. (2) The reactor body's pip
  columns flipped to remaining semantics with full 5-slot housings — a spent
  colour reads as empty sockets, no 5-minus arithmetic.
- **The gate had nothing to say, by design.** `polarcheck` audits the sim's
  quota law; the painter never entered its world. Run as a gate anyway:
  green. eslint clean on the file; lint:mario / lint:fps / lint:ai green;
  build green.
- **Visual proof both viewports.** `setup({ wave: 2, coreQuota: { L: 2, D: 4 } })`
  via the DEV hook → strip must read remaining L 3/5, D 1/5 with D dimmed.
  Desktop 1280×720 scale 1 and phone 390×844 scale 3 touch both render it;
  the strip clears the WATCH button and the NOVA line on the phone.
- README: honest-gap bullet closed with the CLOSED notation, engine note
  updated for the strip.

## What's playable now

- POLARITY (`/retrogames/polarity`): mid-fight, one glance top-right says
  which shell colour the reactor answers to and how much of each quota is
  left; the reactor body's sockets show the same law on the enemy itself.
  Mechanics, waves and hitboxes byte-identical — `sim.js` untouched.

## Open state / next ladder question

- **POLARITY's honest gap list is now EMPTY** (#8613 darts + #8621 quota
  both CLOSED). The next forge session picks a different game's README or
  the feedback rung — do not re-file POLARITY gap 0.
- No waiting-jon questions from lane a this session. The AWAITING ones
  (#8569, #8565, #8465) are other lanes' — never waited on.
- Live parallel lanes at write time: the grind-city quarry kit (#8625)
  landed on main mid-session; d/e squads held their titles — none touched.

DEPTH: lane=a work=#8621 peak=82296 compactions=2

## Wrap

- Prod polled: Vercel `success` on `a8f11ef`, `/retrogames/polarity` answers
  200, and a prod attract boot legged with `shot --no-start` (new bundle
  live). #8621 was closed by the PR's Closes; ship note + DEPTH commented on
  the issue.
- STATE rewritten (<150 lines), shift report pushed, depth recorded,
  statepark park a, devstop on 5173. One ship (plus its STATE wrap PR).
