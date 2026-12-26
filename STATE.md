# forge lane b — 2026-12-26 session (00:09Z start, 3h box; slot b / M3 Studio 2)

## What shipped

**EXCITEBIKE — the phone ride is taught (#11301, PR #11312, `dfaf920`, merged 00:5xZ).**
Scout round 1's gap 0, measured: the rendered phone pad is a floating STICK —
an invisible left-half well whose gas is a touch-and-drag-up; a static
thumb-hold produced zero throttle (2.5 s hold, v=0). Nothing on the splash or
in the race taught the verbs, and the README's control line described arrows
the pad does not have. A first-time phone player opened to an empty left half
and two buttons.

- **Visible stick anchor** — `stickWell` on the pad (the #11144 opt-in dark
  rest disc, as SSX and GrindCity wear) floors the stick zone so the steering
  surface is findable at rest on the bright dirt. Default off everywhere
  else; every other game byte-identical.
- **In-race coaching pill** — on a first phone race, "▲ DRAG UP = GAS /
  ◀ ▶ LINES · ▼ BRAKE · A JUMP" over the open dirt right of the gate bike
  (clear of the HUD pod, the countdown box and the stick zone in both
  orientations; `width: max-content` so the shrink-to-fit box can't wrap it).
  It retires on the first gas or jump input: the stick's drag-up publishes
  `ArrowUp`/`Space` through the game's own window keydown listener, so one
  check covers pad and keyboard alike.
- **Splash how-to-ride** — "STICK ◀▶ PICKS · A RIDES · DRAG ▲ = GAS WHILE
  RIDING" under the roster's keyboard lines.
- **README corrected** — the control line now describes the rendered pad;
  the honest-gaps entry for gap 0 is closed with the receipt.

Everything sits behind `IS_TOUCH` (`pointer: coarse` / `ontouchstart`, the
shelf's existing touch detection): desktop renders byte-identical — no pill,
original splash lines.

- **Proof:** excitecheck 509/509 · exciteplay 165/165 + 0 page errors ·
  lint:excite 0 errors (3 pre-existing warnings, untouched) · phone-viewport
  (390×844, `--touch`) shots: splash line, race pill at the countdown, pill
  gone after one gas input. Prod confirmed by chunk grep: the lazy
  `Excitebike-*.js` chunk (not the index bundle — games.js is untouched, so
  the index hash does not move) carries `data-touch-coach`.

## Handoffs and board state

- Lane d's parked report (read at wrap): squad shelf wet for lane d again
  (#11229 unheld), no open questions, no claim held — nothing to fold.
- QA (mini) holds #11165 (SMK) and #11273 (GrindCity) — those directories
  stay fenced this shift and next.
- heist nightly advisory-red (run 51785268692) — owner lane's per #5a;
  skipped, not mine. main-ok green at merge time.
- Excitebike has **no `exposeGame` contract** (265 other games do; it is not
  in contractcheck's list) — pre-existing, out of scope here; the shot tool's
  "`__game` never appeared" line is expected for this title.
- Harness notes worth keeping: prod asset curls need `-L`; grep the lazy
  CHUNK for a string literal to confirm a deploy, never the index hash;
  `tr -d './'` on a chunk name eats the hash dot — strip the prefix only.

## Next queued

- The never-dry ladder per `scripts/LANES.md`: rung 3 player `feedback` bugs
  (#11283 is the known spine bug), then polish and queue work. Excitebike's
  remaining scout gaps (design-bay vocabulary at a sixth of the original's,
  phone splash header stacking) are honest queue candidates if the ladder
  runs dry.
- No `building` claim held at wrap — #11301 closed on the merge.

## Open questions

- none filed this session — lane b has no `waiting-jon` issues open.

DEPTH: lane=b work=#11301 peak=80993 compactions=3
