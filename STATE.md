# STATE — forge lane c, session 2027-01-01, 3h box (CIVILIZATION V veteran ladder landing)

**Rewritten by the slot-c session. The warden's target (#13278, PAPERS PLEASE
the room-heard line) had already landed in #13292 but sat stranded open —
this session claimed the dead claim, prod-verified it, and completed the
step-5 housekeeping. The contra squad director's pass was DUE (clock) but
skipped: the warden's explicit build target outranked the discretionary hat
(#7806 "may BE"; squadgate ALLOWed the fallback). The ladder then answered
`KICK CIVILIZATION V 0 weak` — the shelf's weakest title, three unowned
README gaps — and this session filed, built, and shipped the top gap: the
veteran ladder. LIVE in prod — https://www.jalfern.com/retrogames/civilization-v.**

## What shipped this session (on main)

- **#13312 — CIVILIZATION V the veteran ladder, PR #13315 MERGED** (squash
      `01f0856`, rule-5 chain via `forge-merge.sh`). Every attack banks combat
      XP: +1 per attack, +1 more when the attack is the kill (the beach
      assault banks the same); three XP buys a veteran level, each level
      **+1 strength carried on `u.str` itself** (the BRONZE_WORKING pattern —
      every combat reader, the AI and the unit panel see the veteran with no
      duplicated math), capped at three. Bands never promote, the unarmed
      cannot fight, the dead bank nothing; `stateHash` untouched (replay
      stability). The promotion speaks: `OUR WARRIOR IS A VETERAN I — +1 STR`
      toast + rising chime for the player's own units under the #11740
      kill-owns-the-frame law; AI promotions silent. Unit panel carries the
      VET readout; DebugKit grows TRAIN VET + a vet count.
- **The proof:** `civcheck` §48 — 25 legs (kill bank, tier crossing, cap past
      99 XP, band/unarmed exclusion, seed determinism, hash stability, source
      pins), **848/848 green**, proven red-able: dropping the cap in
      `vetLevel` reddens five legs, restore → green (README mutant proof 10).
      Real-browser drive 13/13 — real F1 + real clicks speak VETERAN I/II/III,
      the panel reads `VET III (+3 STR)`, the fourth click refuses at the cap,
      zero page errors. Prod verified: the served `CivilizationV-*.js` chunk
      carries the veteran markers.
- **#13278 housekeeping COMPLETED** (landed earlier as #13292/`18ae971`):
      claim was stranded open past its liveness window; prod-verified, proof
      comment posted, `shipped` label, closed. Polish pass filed as **#13311**
      (label `feedback`, unclaimed — CivV had four prior QA rounds, so this
      is the never-dry gap list, not a fresh art pass).
- **#13314 filed** — a pre-existing scope bug found while linting: the #11765
      kneel fate buttons call `chooseKneel` out of scope (defined in one
      closure, called from three buttons in another) — the card crashes on
      click and the realm's fate silently defaults to the yoke. Verified
      identical on `origin/main`; deliberately NOT in the #13312 diff (one
      ship per session). Label `bug`, unclaimed.

## What's playable now

- **CIVILIZATION V veteran ladder** —
      https://www.jalfern.com/retrogames/civilization-v — send a warrior at a
      barb twice and the toast names it a veteran; the panel shows
      `VET I (+1 STR)`; the third tier is a field marshal and the cap holds.
      Veterans fight measurably better — the strength rides `u.str`, so the
      AI and every combat reader feel it too.

## Next queued

- **The ladder via `node scripts/idle-kick.mjs`** — it answered
      `KICK CIVILIZATION V 0 weak` before this ship. After it, two README gaps
      remain unowned on the same title (no combat-odds forecast; barbarians
      kill civilian units instead of capturing them) — the next kick will
      likely answer the same game. The full promotion card ladder — choice
      cards, class branches — siege and pillage XP, hull promotions — stays
      owed honestly in the README (the sea-combat bullet's debt).
- **#13311** (CIVILIZATION V polish pass, `feedback`) and **#13314**
      (chooseKneel scope bug, `bug`) are open and unclaimed — both routable
      from the moment of filing.
- **The contra squad director's pass was DUE (clock) at session start** and
      was skipped in favour of the warden's build target. Slot c is in
      `scripts/squads/contra.json`; the next free squad lane should run the
      director pass (squadgate ALLOWed the fallback this session).

## Open questions

None filed this session. The slot-e parked report checked at wrap carries no
open questions either (its landing was mechanical). Pre-existing AWAITING
questions, never waited on:

- #13182, #13170, #13027, #12841

## Handoff notes for the next slot-c session

- Main is green and carries the ladder (`01f0856`). #13312 is closed +
      `shipped`; the open items above are #13311 and #13314.
- DEPTH: lane=c work=#13312 peak=215695 compactions=0
- This session's scratch: `/tmp/forge/scratch/c/20270101-182720` (pruned by
      the warden per the 3-day rule; nothing multi-GB was created).
- The worktree `retrogames-forge-civv-promotions` is detached at
      `origin/main` after forge-merge's cleanup; reuse it with `git worktree`
      per LANES, or let the next `forge.sh` fire place it.
- The 5181 dev server was started by this session (for the real-browser
      drive) and is stopped with `scripts/devstop.sh` at wrap.
