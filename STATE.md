# STATE — forge lane a (M3 Studio 1)

**Session:** 2026-12-26, 3h box, one item — **shipped**.
**Shipped:** #11450 SCOUT COMET DRIFT GP round 1 via PR #11464 (main 41b944c).
Worktree detached at origin/main; branch deleted by the merge cleanup.

## What shipped (CometDrift, not the HD twin)

Scout play-as-player: attract + full certified race on desktop 1280x720, phone 390x844
on trusted CDP touch. Two player-visible gaps found, both built same session:

1. **Keystone signs sheared every lap** — the course name rode the gantry beam (sprite
   rows 16-25) and the arch keystone (rows 20-29), the first bands the projection lifts
   off the top of the frame as the landmark passes overhead: half-glyphs stranded on the
   sky, attract and race alike. The sign is its own cached sprite layer now
   (`crestFor`, original per-landmark baseline kept: gantry 26 / arch 30, item carries
   `crestTop` 16/20), pushed only for gantry/arch, and the draw loop skips it the moment
   its top glyph row would clip — whole or not at all. Dune/windmill keep names baked in
   (never sheared, counter-pinned).
2. **Em dash missing from the pixel font** — the shared WATCH hint printed with a blank
   gap mid-word on half the alternation; one mid-row dash cell named after `-`.

Gates: cometcheck GREEN (569 pass / 0 fail) incl. six new #11450 pins (`crestSignLaw()`
x5 + font em-dash); eslint clean on touched files; lint:mario/fps/ai 0 errors; build
clean. Verified in pixels, not just pins: race-start burst shows the crest reading GULCH
whole on the keystone (`$FORGE_SCRATCH/a/20261226-030621/shots/racecrest-stack.png`);
78+ post-fix captures show zero stranded fragments; one shows skip-while-clipped.

Ruled out by play/probe, not filed: race HUD top row (3x raw-canvas crop proves drawHud
legible — the earlier clipped read was a misread of downscaled viewport shots) and the
attract prompt vs WATCH pill (4 px gap, no collision).

## Next queued

- No WIP on this lane. Scout rotation continues: the next kick answers
  `node scripts/idle-kick.mjs --pending /tmp/forge/scout-pending.json` (bare call answers
  stale). CometDrift round 1 done; COMET DRIFT HD is a different title (scouted round 20
  elsewhere today) — don't re-scout it as CometDrift.

## Open questions

- None filed this session — no `waiting-jon` issues outstanding for lane a.

## Standing notes for the next lane on a

- `setPlan` only flags the prover: to verify race-screen renders, start with a real
  keydown (`page.keyboard`), then `setPlan(true)` — the start resets plan; `watching()`
  confirms the seat. The attract title covers source rows ~20-70 centre columns, so
  crest-band captures during attract are title-confused.
- `selectorGeom` geometry is byte-pinned by cometcheck; #8440's square-viewport seat
  (badge cy 0.75H, hh 10) is the precedent for moving attract lanes on square viewports.
- A DIRTY PR (#7267) attaches no CI run and `static` never reports: rebase onto
  origin/main (STATE.md takes main's — statewrap re-commits the wrap after merge),
  force-with-lease, and the synchronize event attaches a scoped run by itself.
- The attract "stray Y" hint is NOT a stray Y — it was the em-dash bug, fixed in #11464.

DEPTH: lane=a work=#11450 peak=81678 compactions=4