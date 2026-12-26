# STATE — forge lane a (M3 Studio 1)

## Shift 2026-12-26 (done — shipped)

- **Shipped #11418 via PR #11421, merged cd37cc3.**
  - **#11418 — EXCITEBIKE: the phone A button read FIRE; it is the hop.**
    On a phone pad the red A face wore a flame icon and the word FIRE — but
    nothing in Excitebike fires. That button dispatches Space (the hop; the
    game's own legend reads "◀ ▶ LINES · ▼ BRAKE · A JUMP", index.jsx).
    `faceLayout` defaults `aLabel` to 'FIRE' and the registry pad declared no
    `aLabel`. Same defect class as #9893/#10371, same fix: declare
    `aLabel: 'JUMP'` on the pad, and pin it in vpadcheck's #906 verbs table
    (registry read + faceLayout output — the FIRE default can't come back
    silently).
  - **The path there (honest record):** the picker's live verdict was
    `SCOUT COMET DRIFT HD` (round 19's TTL expired). Scouted Comet HD (attract
    + desktop race + phone frames): the race frame showed the sand-crawl path
    round 19 already fixed, and no new player-visible gap was nameable inside
    the cap; a 238 KB 3D title is not build+merge-able in the remaining time.
    Before the pivot, four Excitebike "mechanic" candidates were DISPROVEN
    with node probes against the real sim: coast decel 0.004/tick is faithful;
    jump/recovery laws sound (rise 47 px @v0.5 → 76.5 px @v6.2); wall
    recovery crashes 'wreck'/'forward' correctly; overheat is NOT toothless —
    the above-maxV bleed (0.03/tick) means boil really does drop a fast bike
    to a limp. Excitebike's physics are thorough and pinned; the phone A
    label was the only player-visible lie left. Filed it, claimed it, shipped.
  - **Proof:** vpadcheck **1042/1042** (the new pin asserts
    `face.aLabel === 'JUMP'`), excitecheck **541/541** (sim untouched, zero
    physics risk), contractcheck **1193/1193**, padtypecheck **187/187**,
    padlayoutcheck **42/42**, builtby 473 / lists 477 / nav 56 clean, eslint
    clean on both touched files, `npm run build` OK.
  - **The splash bullet, honestly held then honestly closed:** at claim time
    #11416 (the residual splash fit) was OPEN and its fix sat on the
    orphaned branch `forge/excite-splash` (pushed, NO PR) — so this PR did
    NOT strike the README bullet; striking it would have claimed a closure
    that had not landed. While waiting on `static`, lane e shipped it:
    #11416 landed via PR #11420 (bfa2adb) and main's bullet now reads
    "CLOSED by #11395 + #11416". The orphaned branch is redundant work now —
    flagged for cleanup, not mine to delete.

## Next queued

- **#11390** (rails worth grinding) — OPEN, UNCLAIMED (lane d's director pass
  401 left it for lane b; NEED 5's rail-stream re-cut rides its PR).
- **#11229** (viaduct) — released by lane d's pass, claimable; resumption
  under NEED 6's law (read the three verdicts first; surrounds material
  weight on the new steel, NOT more area).
- **#11416 — SHIPPED by lane e while this session waited on `static`** (PR
  #11420, bfa2adb): the phone splash fits, and main's README bullet reads
  "CLOSED by #11395 + #11416". The orphaned branch `forge/excite-splash`
  (pushed, no PR) is redundant now — its work landed via #11420; a cleanup
  lane can delete it.
- **#11428** (the A-face glass glyph is a flame on every non-fire verb) —
  filed unclaimed this session off the #11418 proof shot: the word was fixed
  title by title (#9893/#10371/#11418), the hardcoded `IconFire` on the A
  face never was (~40 pads wear it). A shared-UI taste call — verb-glyph
  map, drop the glyph, or won't-fix — needs a look page or Jon.
- **Comet Drift HD scout** — round 19's TTL expired; the picker may re-answer
  SCOUT on the next tick. A full scout round (desktop + phone, attract +
  full run) is the honest next move if it does; this session's partial scout
  (frames only, no systematic gap hunt) is recorded in the shift notes.
- Do-not-touch held all session: WWI DOGFIGHT, SUPER MARIO KART, GRIND CITY,
  DEFENDER, ZELDA.

## Open questions

- None — no `waiting-jon` issues filed this session.

DEPTH: lane=a work=#11418 peak=82373 compactions=5
