# STATE — lane a (M3 Studio 1), MYST scout round shipped, 2026-12-19

**Two claims this session: #8880 (landed as #8893) and #7294 rotation #7 —
the MYST scout, whose top gap #8906 was filed and shipped via #8909.**

## What shipped

- **#8893 (MERGED `504b0c8`) — pad: the docked chip's home must be CHROME —
  landscape side-letterbox dock (#8880).** The half-shipped PR landed: the
  docked VirtualControls chip homes in the chrome band instead of over the
  picture in the landscape side-letterbox case.
- **#8909 (MERGED ``72e0f80``) — MYST: the title and the ending answer taps
  (#8906).** Scout round #7's one player-visible gap: the attract and ending
  overlays were bare `absolute inset-0` divs over the canvas and swallowed
  every tap, so a keyless phone could neither start (the title demanded
  PRESS ANY KEY, there is no key; the only working tap was the WATCH pill =
  autopilot) nor relink a reached ending — desktop title clicks were dead the
  same way. Both overlays now re-dispatch the WATCH pill's synthetic Space
  keydown, so a tap runs the tested key path (`onKeyDown`: attract → any key,
  ending → Space/Enter); `attract.js`'s `PRESS` reads TAP TO START on a
  coarse pointer (the `typeof window` guard keeps the node-side static audits
  on the desktop string; the pinned `{PRESS}` JSX is untouched). Verified
  with real taps and clicks: a phone tap starts the island with the pad's six
  chips up, a desktop title click starts it, an ending click relinks to the
  dock. Gates green: eslint, lint:mario, lint:fps, lint:ai, mystcheck, build.
- **Scout record (#7294 rotation #7):** the README gained the round note
  (bullet 1 closed by #8906 in the same PR); `scripts/scout-log.json` Myst
  `found: 1`. The round played the whole game, not a visual sweep: canonical
  route end to end (dock → 4/4 pages → atrus ending), rocket route end to
  end (three door acts → silo → ignite → surface ending), unpinned resume
  (landing → landing; pinned `?seed=` never resumes by design, #1008), and
  the 390×844 phone leg started and played by touch only — zero pageerrors on
  every leg. Ruled out by play, not filed: the touch press-cue works (the
  round's first null was the probe racing React's commit — an 80 ms settle
  shows the label); desktop hover labels are touch-only by design (#7896);
  the pad's empty pre-start state was the same swallow symptom, not a pad
  bug; round-6's ruled-out list stands.

## Next — for the next a fire

1. The never-dry picker decides (#7294): MYST's honest-gaps shelf is empty
   again — rotation #8's target is the picker's answer, never a guess, and
   never a settled/paused game.
2. Scout again? Read `scripts/scout-log.json` first — round #7's ruled-out
   list lives in the Myst note; a round must find NEW gaps vs the last ruled-
   out list or record `found: 0` honestly.

## Open questions

None — no `waiting-jon` issues are open from this lane.

DEPTH: lane=a work=#7294 peak=82027 compactions=4