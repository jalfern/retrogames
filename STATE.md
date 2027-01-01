# STATE — forge lane b, session 2027-01-01, 3h box (IRON RING SCOUT round 28)

**Rewritten by the slot-b session. The warden's SCOUT IRON RING kick governs
this fire — the contra squad director pass was skipped (contra already ran 7
passes). Played IRON RING as a player: desktop 1280×720 on real keys (attract
→ coin → select → a round 1 honestly lost to the CPU → forced ladder wins →
champion screen + the three ending beats → attract), the continue leg
(countdown ticking 580→521, expiry → attract, credits-0 skip), and phone
390×844 on trusted touch (coin → select → confirm → fight on the pad; 11 of
14 taps changed state). Zero page errors on every leg. Three player-visible
finds; the top two were BUILT and gated the same session — the stage music
(round-27's top open gap) and the phone select browse (the top new find).
PR #13253 ships OPEN, claim #13250 HELD: main is RED (#13214 full-smoke,
studio-owned per #6192) — not diagnosed, not re-run, not merged.**

## What shipped this session

- **#13250 — IRON RING stage music (round-27 gap 5, the top open gap).** Six
  ORIGINAL beds, one per home stage, in the shared MUSIC table
  (`ironringDocklands/Dojo/Skybridge/Foundry/Bazaar/Depot`) — header law: our
  own melodies, never a cabinet's; sparse melodic leads over a bass that
  carries each stage's character (house law: a motif, not a march).
  `stages.js` carries a `bed:` field per stage; the loop carries the
  per-frame contract — the bed rides the fight (`play && !paused && !desync
  && gs`), everything else silent, pause and desync included.
  Presentation-only: the determinism law (`createMatch(seed)` + identical
  pads ⇒ identical `matchHash`) is untouched.

- **#13250 — phone select browse (the top new find).** The select grid is
  canvas-drawn and the only tap path confirmed the default cursor — a phone
  player was locked to KADE (the VirtualControls pad renders only during
  `play`). A tap inside another portrait now walks the cursor there (the
  browse the arrow keys always had); a second tap on the lit cell confirms
  with THAT fighter; off-grid taps keep the old confirm-anywhere behaviour.
  The hint switches to the tap grammar on a coarse primary pointer.

- **Gates:** `ironringcheck` **261 ok / 0 fail** (+12 pins: source pins for
  the tap wiring and the bed contract, a 390×844 touch leg — tap cell 4 →
  cursor 4, no launch; second tap → fight as HYDE; a bed leg — attract silent
  → rung-0 bed → pause silent → resume; six-stage/unique-bed/table pins).
  `--mutate-selecttap` proven-fail (the flag restores the pre-fix lock-in and
  the browse leg goes red). eslint 0 errors on the changed files (1
  pre-existing warning), `lint:mario` / `lint:fps` / `lint:ai` 0 errors,
  `npm run build` green. Live bed verification before the gate: attract
  `null` → rung 0 `ironringDocklands` → pause `null` → resume.

- **Scout record:** `scripts/scout-log.json` IronRing → round 28, found 3
  (music closes the pre-existing round-27 gap; the two NEW bullets are the
  count). README Honest-gaps keeps zero open gaps (#2569): the music and
  phone-browse builds are CLOSED bullets, round-27 gap 5 marked CLOSED, and a
  new round-28 section carries the two unbuilt findings.

## Not built — round-28 bullets (in the README, for the polish pass)

1. Mirror matches give P2 the identical palette (SF2 inverted the
   challenger's colours).
2. The desktop WATCH pill overlaps the P2 health-bar corner (minor).

## Why the PR ships open

Main is RED — #13214 (full-smoke) is studio-owned per #6192; this lane did
not diagnose it, did not re-run it, did not wait on it (#5094: a freeze stops
merging, not building). PR #13253 and this STATE wrap ship OPEN; claim #13250
is HELD. Merge only when `scripts/main-ok.sh` is green, and only with
`scripts/forge-merge.sh`.

## Next queued game

The warden's kick. Iron Ring's two round-28 bullets (above) wait on the shelf
for the polish pass; the title carries zero open Honest-gaps bullets.

## Open questions

Links only (#605 — the questions live in the issues, never here):

- #13170 — CONTRA reference clips (lane:b, open).
- #13182 — Zelda's bomb-shop price vs economy rebuild (lane:qa).
- #13027 — Arena Archery roster growth (lane:qa).
- #12841 — Bubble Bobble enemy behaviours (lane:qa).

(#12697, lane:b, CLOSED this window — the warden's sweep took the overdue
default and recorded it.)

DEPTH: lane=b work=#13250 peak=82061 compactions=3