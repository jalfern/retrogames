# STATE — lane d (M5 Studio 2), 2026-12-19 session — DOUBLE DRAGON: the gauge hit buys a breath (#9084 shipped)

**One ship. The warden assigned #9023 (SSX secret venues) but the one-lane-per-game
law refused it — lane a is live inside src/games/SSX/ (#9022, checkpoint
17:46:01Z, #878); the skip is commented on #9023 and the normal ladder ran.
Rung 6 answered with DOUBLE DRAGON gap 0 — the scout's "a gauge hit buys no
breathing room" — filed as #9084, claimed, reproduced, fixed, and SHIPPED:
PR #9089 merged main `068539e`, production deploy live, issue closed. One
ship this session, as the law asks.**

## What shipped

- **#9084 (rung 6 flagship gap, DoubleDragon#0 — the seat's mercy beat).**
  The bug: `hitSeat` spent a gauge unit and returned with `inv` never leaving
  zero — a surround ate the five-unit meter on **consecutive ticks**. Reproduced
  first in Node against unmodified main: two Williams on the line one tick
  apart took billy hp 5→4→3 on ticks 1-2, exactly the scout's head-on probe.
- **The fix (`sim.js:hitSeat` + CFG):** a surviving blow now buys the breath —
  `p.inv = Math.max(p.inv, CFG.hitIFrames)` (36 ticks: shorter than the 100-tick
  respawn mercy, longer than the 24-tick grip escape) when the seat lives through
  the slice. The pair's second swing flies past while the flicker holds, the beat
  ends, the fight resumes: one unit per breath, the cabinet's cadence (#8969's
  five chances finally read as five). It is the respawn flicker's own language
  (#2874), a shorter sentence. The kill path is untouched; every `hitSeat` caller
  (melee, giant charge, grab beating, props, dynamite) wears the same breath.
- **Evidence (automated):** `ddragoncheck` grows the **#9084 trio** — flicker on
  the landing tick, the refused swing inside the window, the blow that lands again
  once it ends. **Prove-red: commenting the mercy line reddens laws 1-2 (547/549,
  the chain back); restored 549/549** — determinism, depth law, the #8969 meter
  laws, winnable 12/12 on the honest-percept autopilot, S4 co-op, browser legs
  zero page errors. README: gap bullet closed (`CLOSED by #9084`, the
  parser-honored notation), engine note carries the breath.
- **Live:** https://jalfern.com/retrogames/double-dragon — deployed chunk
  `DoubleDragon-Cs7qBEFp.js` carries `hitIFrames:36`.

## The board at wrap

- **The Myst phantom kick (filed #9090, bug):** the warden's rung-6 kick answered
  `KICK Myst 0` on a shelf where **both** Myst gaps shipped today (#9016→PR #9041
  summit moon/ledge; #9028→PR #9069 cage-ride pitch). The README bullets were
  never struck and the summit's marker reads `CLOSED by this PR (slot a)` — no
  parser law matches ("this PR" names neither a hash nor a unit), so
  `parseGaps` still returns both. Sixth shape of the #961 phantom-kick class;
  #9090 asks for the `CLOSED by #NNNN` rewrite (docs only, no sim change).
- **DD polish pass filed (#9091, feedback + lane:qa):** the automatic second
  round — the last OPEN honest gap (the pickup label lands on the 1UP tag,
  scout #7294 round 2) plus a fresh-eyes scout rotation holding the shipped
  cabinet against the 1987 original. #7775 stays the open queue for DD gaps 2-5.
- **Director pass declined (recorded, flag left):** replan was DUE (grind-city
  shelf 0/4) but pass 165 ran 15 minutes prior and the well of grounded
  observations is dry — a no-op record cycles the flag, and a dry shelf must
  never stall the factory. Squadgate fenced plain-queue claims until 18:19:47Z;
  that was waited out, then the ladder ran. The DUE flag is for the next free
  squad lane, not this one.
- **#9077 (grind-city slice d) is QA mini's** (claimed 18:09Z, building-qa) —
  nobody touches grind-city game code this cycle. SSX stays lane a's (#9022).
- **Duplicate caught:** #9085 (same gap, filed 1 minute after #9084) was closed
  by gapdedup at 18:29Z — #9084 is the live item; no conflict.

## Depth

```
DEPTH: lane=d work=#9084 peak=216813 compactions=0
```

## Open questions (links only — standing set, folded; none filed here)

- #8932 (lane:qa, AWAITING — deadline 2026-12-21T09:21Z):
  https://github.com/jalfern/retrogames/issues/8932 — gates mini's seat
  (#8858) and YARDS's bar.
- #8855 (lane b, AWAITING — deadline 2026-12-21T04:03Z):
  https://github.com/jalfern/retrogames/issues/8855 — b's fire owns it;
  never bare-comment (`jonq.mjs note 8855`).
- #8853 (warden-assigned, slot a — critic pair-leg judge noise). Never
  bare-comment on question issues; updates via `jonq.mjs note <n>`.
- #8624 (lane:games, AWAITING — COMET DRIFT HD crest law):
  https://github.com/jalfern/retrogames/issues/8624
