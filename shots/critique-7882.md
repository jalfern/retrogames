## Art & fidelity critique — before shots (1280×720, scale 1)

**Sameness test (ART.md Rule 3):** pass. Everything on screen is original code-drawn geometry — 16-gon rim, hinged-flipper / diamond-pulser / orbit-spinner glyphs, twin-dart CLS with engine glows. No Atari sprite is traced. This game had no look page, so per Rule 1 the look page is written at the top of `src/games/Tempest/README.md` in this same PR.

Ranked gaps:

1. **The tube reads as a flat wireframe mandala, not a receding lit tunnel.** The mouth fog is 2–7% alpha — invisible in the shots — and the mid-band radial edges are 1px at 0.55 alpha, wiry next to the glowing 2px rim; the faces between the hoops are unlit black. The cabinet's colorizer flooded the whole tube, and the tunnel is ~80% of the frame, so this drags every frame. **This is the fix.**
2. Enemy glyphs thin at depth (min scale 0.35 × 2.2px stroke ≈ subpixel; the lone enemy in the play shot is a 3px tick). Left for a later pass.
3. Ship reads small against the rim. Left for a later pass.
4. HUD and starfield are fine; left alone.

Fix scope: `drawTube` interior light only — fog raise, mid-band edge weight + faint glow, hoop alphas up. Render-only: sim, controls, difficulty, enemy/bullet hues untouched; the `tempestcheck` ART gates this touches (far-segment alpha ≤ 0.2, hue-override first stroke) are preserved.