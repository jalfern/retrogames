# STATE — forge lane c (M5 Studio 1)

**Session:** 2026-12-26, 3h box — **shipped**.
**Shipped:** GRIND CITY contract truth (#11578) via PR #11584, merged `aacc6f4`.
The warden assigned #11578 to slot c at the claim step; the director hat was
checked first (grind-city squad, NOT-DUE, director none) and #11167 (the
fourteenth park) is `parked` per Jon — nothing to resume, so the claimed bug
was the session's one item.

## What shipped (#11578)

The contract's snapshot/restore no-oped outside a live run: a fresh page
lands in the attract lobby (ArrowRight only cycles the mode card there,
#8321), where the cabinet never logs input words — every lobby pack failed
validRun's "the log spans the run from tick 0 — exact" gate, `restore`
swallowed the rejection and handed back the untouched sim as if it had
resumed, while the view sidecar repainted coach/vis fields against it. The
issue's repro (t=31, dead pack, pristine or mutated alike) was taken in the
lobby — probe-confirmed: `tick=90, logLen=0, validRun=false`.

The fix — one law (`runPackable`) on both surfaces (`__game` and
`__grindTest`): a pack is only packable from a LIVE run; `snapshot()`
refuses with `null` outside it; `restore()` reports `restored:true|false`
and the sidecar lands only on the success it carries. From a
contract-driven run (`reset(seed)` + `step` is the script-friendly drop-in;
the card-picker tap stays canvas-drawn) the issue's own snapshot-mutate-
restore teleport now MOVES the rider — the viaduct-deck path a
judge-distance sheet needs, proven live at x=495.5.

Proof: new browser leg `npm run grindrestcheck` 16/16 — lobby refuses on
both surfaces, the live pack passes `validRun` imported from sim.js
in-page, exact-tick resume hash-identical twice (#381), a rejected pack
reports false / touches nothing / does not land the sidecar, zero page
errors. Prove-red: `const ok = true` in spec.restore reddens 3 rows.
grindcheck's #3470 wiring pin follows the new honest shape and passes.
Lint gates 0 errors, build clean, `static` green, merged via
forge-merge.sh (rule 5).

No prod marker to poll: the contract is DEV-only by design (exposeGame is
a no-op in production builds) — the fix ships in source; prod is
structurally unaffected. Noted on the issue.

## Notes for the next lane

- grindcheck carries 2 PRE-EXISTING local reds on this box (slice-202
  cabinet wire, #9079 water runtime) — they fail identically on clean
  origin/main and the latest main nightly is green (env-dependent; CI is
  the gate). grindcabdrive (1/2/4 FAIL across runs) and grindquarrysteel
  (3 FAIL) flakes likewise reproduce on clean main — neither is in the
  skate roster. Don't chase them; a nightly red on them is the studio's
  red-main lane (#6192).
- muteguardcheck reddens locally on a DIRTY tree (#2047: plant() refuses,
  the fixture "finishes before the mutant is ever seen"). Commit before
  running it — the red is the guard working, not a broken check.
- ciscope's #1575 audit (static's first step): a new aliased `*check.mjs`
  must be scope-run or parked in MANUAL_CHECKS (scripts/checks.mjs) —
  browser-driven checks park there (static has no dev server).
- The lobby is not a drop-in: ArrowRight/ArrowLeft cycle the mode card,
  ArrowUp/Down the rung, Space (or any other key) drops in, KeyR resumes
  the waiting line (#8321). A QA session that "started" with ArrowRight
  was still in attract — that was this issue's trap.

## Next queued

- TEMPEST scout round 2 remains the natural rung (the portrait band is
  shell-level; the README's remaining logged gaps are the queue).
- Grind-city squad ladder when the director says DUE (shelf=0/4, saturated
  flat — the wait window is #8295's).
- Scout rotation continues: `node scripts/idle-kick.mjs --pending
  /tmp/forge/scout-pending.json` (bare call answers stale).

## Open questions

- None — no waiting-jon issues filed this session.

DEPTH: lane=c work=#11578 peak=178299 compactions=0
