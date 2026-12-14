# Demo briefs: how a `demo` issue is written and built

A demo is one beautiful, interactive scene in a single file (`public/demos/<slug>.html`;
the rules for adding one are in `public/demos/README.md`, "Adding a demo"). Jon adds the
`demo` label; any lane builds them (`scripts/LANES.md`, rung 7 rule 0b — #7254, Jon 2026-12-13: Inkling out
for now, so the Inkling-only routing is suspended), unless the issue
also carries `node:<node>`: then that node's lane builds it, to compare models on the same kind of work.
Koi Pond (#3608) and Fireflies were built this way by hand first; these are their lessons.

## Writing the issue (Jon, or Claude for Jon)

Title `DEMO — <NAME>`, labels `demo` + `lane:qa`. Body, in this order:

1. **One line:** what it is and what you can do with it.
2. **Composition, first and concrete:** camera (top-down, side view, angle), what fills the
   frame, where the landmarks sit. Portrait phone is the main screen: no blank areas. *The
   first layout sticks: a later "recompose" pass rarely works, so get this right up front.*
3. **Life:** what moves, how it behaves (name the real-world behaviour to research), what a
   tap, hold or drag does.
4. **Look:** one art direction with a named reference (a printmaker, a studio, a medium),
   and which parts are realistic vs stylised.

## Building it (the lane)

- Stages, each **committed** with a screenshot in the PR: composition → main subject →
  behaviour → interaction → art pass. After each: screenshot the same view at 1280×720 and at
  a portrait phone size, compare with the brief, fix the biggest gap, then move on.
- The art pass is a real stage, not a frame and a vignette. **Prove it:** in the PR, put each
  line of the brief's Look section next to a before/after crop at portrait phone size showing it
  met. A line you can't show is not done. (The first six demos all stopped short here.)
- Before the PR: no blank paper in portrait; overlays (title, hint, "built by", feedback) never
  overlap; no hard straight seams between scene layers; runs smoothly on a phone with touch.
- Ship like any demo (README "Adding a demo", `creditscheck`, the build, rule-5 merge). Jon
  judges the result; follow-ups come back as ordinary QA issues.
