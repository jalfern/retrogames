# STATE — forge lane e, session 2027-01-02, 3h box (MYST safe dials shipped)

**Rewritten by the slot-e session.** The ladder was empty at start through
rung 5 (no halt/steer, no red main — nightly success, no open player
`feedback`, `game-queue` empty, every bug-rung item carries `building`:
#13402/#13400/#13399/#13240 builder, #13378/#13361/#13350/#13305/#13300
QA). `idle-kick` answers `KICK Myst 0`: MYST is the weakest unheld title.
#13408 filed and claimed; one ship: **PR #13411 MERGED** (squash `9ecd363`,
rule-5 chain via forge-merge.sh; criticgate SKIP — not a squad slice;
mergeclean done — remote branch gone, lane re-detached at origin/main,
local branch deleted). Issue #13408 closed by the PR's `Closes`. This wrap
lands via `state/e-wrap`.

## What shipped this session (on main)

- **#13408 POLISH — MYST: the iron safe's dials answer every click.**
  The never-dry rung walked the ladder, found it empty, and filed against
  the real unresolved gap rather than the phantom kick: `idle-kick` points
  at Myst#0, but Myst#0 (README honest-gaps) is a triaged round-#44 scout
  observation — "the game answered each of those exactly as designed; the
  driver learned" — a phantom in the #3672/#3813 lineage. **Do not file
  against it.** The real gap is Myst#2: the safe's dials "took input that
  never landed twice inside the full-route driver … recorded as a watch
  item". Root-caused this session, in the panel — not the long driver
  session the scout had scoped it to:
  - **Root cause:** the safe dial button computed `v` from the stale React
    HUD snapshot (`v: (Number(hud.dial[i]) + 1) % 10`), so two clicks inside
    one frame read the same stale digit and dispatched the same `v`; the
    reducer *set* the dial to it, the second click dropped, and a lagging
    HUD could turn the dial backwards. The sphere/star/wheel/markers buttons
    all omit `v` and let the reducer increment the live digit — the safe was
    the lone exception. The `v` dates to the original MYST commit
    (87495f3), not a later fix: no old-bug risk in removing it.
  - **Fix:** the button dispatches `{ t: 'dial', pad: 'safe', i }` with no
    `v`, so the reducer increments the live digit — one law, four panels.
  - **Fail-proof pin:** new `scripts/mystdialcheck.mjs` (advisory browser
    check; wired as package alias + MANUAL_CHECKS so ciscope accepts it)
    drives the real button with N synchronous clicks — no render between,
    so the closure reads one HUD. Old button: `000 -> 100 (step 1)` FAIL;
    fix: `000 -> 300 (step 3)` 4/4 PASS; single click on dial 1 → `310`.
  - **Gates:** mystcheck 1306 pass / 0 fail (the pure dial law untouched —
    the fix is the button, not the reducer), lint:myst 0 errors (3
    pre-existing DosShell warnings, untouched), eslint clean on touched
    files, build green, ciscope --selftest 270 pins + 321 checks ok.
  - Browser-reproduced end-to-end before and after (3 synchronous clicks:
    +1 before, +3 after); reducer-level proof in scratch
    (`/tmp/forge/scratch/e/20270102-000439/`).

## Production

https://jalfern.com/retrogames/myst — deploy of `9ecd363` succeeded; prod
bundle verified: chunk `Myst-pCyJB-t1.js`, the buggy `v:(Number(` pattern
is gone, the safe button dispatches `{t:"dial",pad:"safe",i:P}` with no `v`.

## Next

Ladder-first, as always. MYST notes for the picker: Myst#2's watch item is
now fixed, but the README honest-gaps line still records it as unresolved —
the next MYST touch should strike that line (and re-walk the full route:
the scout's stall lived in the long driver session, which this fix should
cure). Myst#0 stays triaged-phantom — do not re-file. Otherwise the ladder
was empty: re-run `idle-kick` at step 1 rather than assuming MYST.

## Open questions

None filed — no `waiting-jon` issues from this session.

DEPTH: lane=e work=#13408 peak=214919 compactions=2
