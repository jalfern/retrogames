## Art & fidelity critique — King's Quest (RETRO bar, ART.md)

Rubric: readability · palette coherence · motion · stroke language · HUD clarity · detail & fidelity.
Shot evidence: `shots/kq-6035-boot-before.png` (boot view ~4 s after load), `shots/kq-6035-ingame-before.png` (guest frame), reference `shots/kq-5568-boot-after.png` (the card as designed).

### Ranked findings

**#1 — The boot→game handoff is silent: the card dies while the tube is still black.**
`mountDos`'s `onReady` fires on js-dos's `ci-ready` event (wasm parsed — measured ≈4 s locally), so `setLoading(false)` unmounts the boot card almost immediately. But the guest is still 40–150 s from its first drawable frame headless (software GL). The result: a silent, motionless black tube for the majority of the boot — the card's own legend ("THE EMULATOR TAKES A MINUTE OR TWO TO BOOT") describes the void it just uncovered. This is the exact regression DosShell already fixed for Ultima I–V (#4669 + #5662): the card must own the wait and die on the guest's first real frame, not on the emulator's mount event.

**#2 — Palette coherence: fine.** Amber/copper register throughout the card, chrome strips and glass; consistent with the DosShell cabinet language the title's chrome grew from. No drift found.

**#3 — Motion: fine.** Seeded dust motes, caret blink, shimmer bar, title glow, CRT roll + breathe — all deterministic, all in-register, all gated behind `prefers-reduced-motion: no-preference`. No new motion needed.

**#4 — Stroke language: fine.** Monospace, letterspaced caps, `·` separators — reads as the 1984 machine's own voice, not generic web.

**#5 — HUD clarity: fine.** The badge says ARMED / NOT IMPLEMENTED honestly (no fake sensor), the bottom bar is controls-only until stage 6. Honest, not decorative.

**#6 — Detail & fidelity (chrome): fine.** CRT veil on both chrome strips (#4674 law), live glass over the tube (#5246 law), canvas itself untouched (#4384 law). The frame reads as a machine, not a floating rectangle.

### The fix (this PR)

Port the DosShell boot-handoff idiom to this title, unchanged numbers:

- Drop `onReady: () => setLoading(false)`.
- Poll `sampleBuffer` every 350 ms for lit pixels (luma > 24, fraction ≥ 0.02 — DosShell's proven threshold).
- **Measured on this title's first screen** (the AGI copy-protection box): lit fraction **0.0689** at 320×200 and **0.0781** at 32×20 — both ≈3.5× over the threshold, so DosShell's numbers port as-is; no recalibration.
- First lit frame → 500 ms `exiting` linger (reduced-motion → instant hand-off), then unmount.
- 120 s cap falls back to the raw glass — an honest failure, not a greeting forever.
- Card gains `data-kq-boot="card"` (harness selector) and `pointer-events: none` (doscheck's canvas click and player clicks reach the emulator through the card).
- Glass law kept: card stays z-10 over glass z-5, error plate z-11.

Harness: `scripts/doscheck.mjs` gains two new checks (it had none for the handoff):
- pre-boot: while the tube is dark/absent, the card must be mounted and inert (conditional both ways so it never flakes);
- post-boot: once the framebuffer is provably lit, the card must hand off (brief retry for the 500 ms linger).

No gameplay, controls, difficulty or palette changes. Art original, generated in code.