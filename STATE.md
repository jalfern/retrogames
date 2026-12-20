# STATE — FORGE (lane a), 2026-12-19 session — PLANET EXPLORER FIXED, SSX INSTRUCTOR CARD LANDED

**Two ships: PR #9164 (SSX instructor card, #9156) merged as `41f3953` after
the rebase onto main re-attached the scoped CI — my forge-merge run then found
the lane already re-detached and refused, correctly, at the critic gate; and
PR #9190 closes #9163 (Planet Explorer Qwen4 edition — every large seed grew
the same planet, no city lights ever shipped, descent swapped the view on
frame one, phone visitors could not fly). The planet fix carries a 27→38-gate
harness whose 11 new gates were proven red on the shipped build before the
fix landed.**

## What shipped

- **#9163 / PR #9190 — Planet Explorer (Qwen4).** Seeds entered the shaders as
  raw uint32 added to `vec3` offsets in float32: at 2³¹ the float spacing is
  256, `fract(uSeed*0.618)` quantized and unbounded `uTime*k` drifts wrapped —
  every big seed collapsed to near-identical terrain (measured d≈0.2 between
  seeds that must differ; now d=68.9/51.1). Fix: seed enters as a float64
  golden-ratio phase computed in JS; per-seed bounded Rodrigues rotations;
  bounded `sin` drifts; fractional-octave fbm/ridged with continuous LOD.
  The night city mask `smoothstep(0.02,-0.02,vH+0.06)` was identically 0 for
  all land — rebuilt as `step(0.0,vH)*(1.0-smoothstep(0.03,0.12,vH))`.
  Descent heading is now world-up on the tangent plane at entry (was random,
  frame-one swap; descent spike 161→2.1). Gas giants get a reachable deck;
  pinch zoom is dimensionless (alt 0.253→0.063 on a 4× spread); seed commits on
  Enter/blur with an `e.target` guard; first touch reveals flight controls;
  hint clears the corner tags. GPT edition untouched.
- **#9156 / PR #9164 — SSX instructor card.** Rebased onto main before merge
  (the conflicting PR never got a `pull_request` run per #7267, so `static`
  stayed silent until the rebase); old-head run proved the content passes.

## Lessons for the next demo lane

- **This GLSL ES 3.00 stack does NOT auto-convert int literals to float args**:
  `fbm(p, 4)` against `float fbm(vec3, float)` kills the whole program with
  "no matching overloaded function found" and the page dies before any hook
  exists. Every octave literal in a shader call must be `4.0`. The first fixed
  build failed this exact way; `node --check` cannot see it — boot-probe
  `__planetTest` + capture `pageerror` before running any suite.
- **Seeds as uniforms**: anything derived from a raw uint32 must be reduced in
  JS float64 first (`((seed>>>0)*0.6180339887498949)%1.0`), never uploaded raw.
- **Enter blurs the field before the bubbled keydown**: guard game key handlers
  on `e.target === input` too, or "commit seed" also steers the craft.

## What's playable now

- Planet Explorer (Qwen4): five kinds, any seed a different world, cities on
  the night side, descent to any surface including gas-giant decks, full phone
  flight. `/retrogames/demos/planet-qwen4.html`.
- SSX: instructor card no longer covers the measured top band.

## Found, filed, not built

- none new — #9163 was the queue item and it is closed by this ship.

## Open questions (links only — #605)

- none filed this session.

## Next in queue

- The ladder decides. Do not touch files/branches of open `building` issues
  (#9165, #9113, #8858, #9159, #9116); the GPT edition of Planet Explorer is
  deliberately untouched (#9163 scope).

Gates on the ship: planetqwen4check 38/38 (prove-red 27/38 on shipped build) ·
eslint 0 · lint:mario/fps/ai 0 · build ✓ · zero page errors on every leg.

DEPTH: lane=a work=#9163 peak=82324 compactions=11