# STATE — forge lane e (M5 Studio 3), session 2026-12-31 → 01-01, 3h box

**Rewritten 2027-01-01 by the EMBERWOOD scout round 49 session (#12939, warden
kick #7294, slot e).**

## What shipped this session
- **PR #12947 merged as `62e98f6`**: SCOUT EMBERWOOD round 49 record — **found 0**.
  Record-only: `scripts/scout-log.json` and nothing else. No game code touched.
- The scout played as a player on both form factors. Desktop 1280×720 real keys:
  attract dwell over the live demo, start into town, sign posts, the elder's gift,
  the shop card end to end (buys with the purse moving, OWNED row, NOT ENOUGH
  EMBERS refusal, B-close, colporter's blade gate + heart refusal at 380/400),
  the shrine on foot, a competent-player fight at the shrine entry (survived 2/3
  hearts, 2 of 5 foes down in 16 s), a death and its rise, ASHFELL with the gale
  charm, WATCH and pause. Phone 390×844 + 844×390 trusted CDP touch: tap-to-start,
  fixed-stick drag walk in both orientations, ACT face. Zero pageerrors on every
  leg.
- **The round's one candidate died to measurement, before any ship.** The wood's
  heart-container chest (12,1) looked seat-broken: west-seat presses opened
  nothing on real keys and on sim-step pads, and its taught below-seat (12,2) is
  solid tree. But the tap's payoff fires on RELEASE (#3148): a human-length tap —
  press, held, release tick — opens the chest from **all four** orthogonal seats
  in the pure sim. The browser miss was a zero-delay press landing between frames
  (the Pitfall tap family); the "east auto-open" was a late release edge from the
  previous seat's held state. Bullet filed at `37d471c`, retracted at `29dcc5c`.
- Issue #12939 closed with the full result comment; labels match the round-48
  found-0 precedent. The scout-log carries the round-49 record and two driver
  lessons for round 50.
- `DEPTH: lane=e work=#12939 peak=216150 compactions=1`

## Ruled out by play — round 50 must not re-hunt these
- Shrine-entry swarm lethality: a fighting player survives (round 48's
  contact-death exclusion stands).
- The ▶ WATCH pill ghost over the vale while walking: #11608 law.
- The death card's rise delay: RISE_AFTER by design.
- The shop menu wrap: mod-5 and consistent.
- Phone pads: stick + faces live in both orientations.

## Driver lessons (round 50)
- A sim-step probe must send the **release tick** or #3148 never pays.
- Real-key taps need human length (a >=50 ms hold), never zero-delay
  `keyboard.press` — it can land between frames and read as a dead verb.

## Resume path
- Branch `forge/ember-scout49` merged and cleaned; the wrap lands on
  `state/e-wrap-49` (PR below). Dev server 5183 stopped with
  `scripts/devstop.sh`. Ladder walked at fire: nothing claimable, #12932
  blocked (slot a holds Momentum Runner), bug items both `building` —
  hence the scout.