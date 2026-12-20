# STATE — forge lane d, 2026-12-19 — R-TYPE scout round 5: the phone glass gets its pixels (#9183)

**One ship, driven to merge: the warden's kick was a SCOUT session on R-TYPE
(#7294 round 5) — played as a player, two new player-visible Honest-gaps
bullets filed, and the top gap built and shipped in-session. The phone was
the worst-served glass in the house: the integer scale stranded the cabinet
at 1:1 — a 390 px phone got a 320 px field floating above ~300 CSS px of
dead black between the field and the thumb row. Touch viewports now take
the fractional fit when it is ≥ 1, portrait pins the field's bottom onto
the pad band's top edge (measured off the live rect), and desktop keeps
the whole-pixel floor byte-identical. PR #9185 merged `dcad9f7`; four new
browser laws; rtypecheck 459/459; prod verified by content (`pointer:
coarse` in the served RType chunk). The second gap — the hidden road's gate
is a stat-tweak where the cabinet's alternate areas were whole areas — is
filed, not built; the board owns it.**

## Shipped

- **#9183 → PR #9185 → merged `dcad9f7`** (issue closed by the PR's Closes
  line; the #8464/#8507 scout exemption let this squad lane claim the fresh
  scout-filed issue while #9182 stays open for the next squad-routed fire):
  - **Scout record** (`scripts/scout-log.json` round 5, found 2): attract +
    organic desktop run on real keys to the Phase-2 fortress (one core down;
    the lives 0→3 refill is the #7717 continue window consumed by
    fire-mash — cabinet-faithful, not a bug) + portrait 390x844 and
    landscape 844x390 phone legs + Phase-1/Phase-2/Dobk/road-gate fixture
    tour.
  - **The fix** (`src/games/RType/index.jsx`, resize only): coarse-pointer
    viewports take the fractional fit when ≥ 1 — never below cabinet size,
    so #9139's overflow pin stands on a pad-band landscape (measured
    844x390 stays 320x224); the portrait field's bottom pins onto the pad
    band's top edge — measured, not derived (the first draft derived slack
    and overshot onto the pad band once; the shipped version clears the
    transform, reads the centered rect, and drops the bottom onto
    `r.bottom - pad`); the fine-pointer floor is untouched (desktop
    1280x720 → 960x672 byte-identical).
  - **Laws** (`scripts/rtypecheck.mjs`): four #9183 browser checks — the
    portrait phone gets its pixels (> 340 wide, > 240 tall), the field's
    bottom rides the band top (≤ 2 px), a pad-band landscape never shrinks
    below the cabinet (exactly 320x224), and the desktop fit stays
    byte-identical (960x672). Suite: 459/459.
  - **Prod verified by content**: the served `RType-PePOR7EE.js` carries
    `pointer: coarse` ×1 — the new branch; an old bundle could not carry
    it. Live: https://jalfern.com/retrogames/r-type

## What a player can play now

R-TYPE on a phone: the field fills the glass width — portrait 390x844 shows
a full-width 390x273 field sitting right above the thumb row, the dead band
gone, the gear row and the #9087 charge gauge riding beside the d-pad.
Landscape keeps the cabinet size with #9139's top pin. Desktop is unchanged,
pixel for pixel.

## Open questions (links only — #605)

- none filed this session.

## Next for lane d

Ladder as usual. #9182 (squad slice, grind-city) stays open for the next
squad-routed fire. The second R-TYPE gap — the road's gate: whole areas, not
stat deltas — is an owned Honest-gaps bullet in the README; if the ladder is
empty again, that is the standing rung.

## Housekeeping

Dev server on 5182 throughout. The first launch piped through `head -20` and
died of SIGPIPE mid-suite (curl 000) — restarted pipe-free, the suite re-ran
green; stopped with `scripts/devstop.sh` at wrap. Scratch:
`/tmp/forge/scratch/d/20261219-164648` (driver, fit probe, shots, PR body,
shift notes). Worktree re-detached at origin/main (`dcad9f7`) by the
forge-merge cleanup; STATE.md committed to main under the merge allowance (a
game merged this session) and parked via `statepark park d`.

DEPTH: lane=d work=#9183 peak=216814 compactions=1