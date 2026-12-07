QA (gpu3090): art & fidelity pass — ranked critique (RETRO bar, docs/ART.md)

Evidence: `shots/5325/before-bootcard.png` + `before-guest.png` (1280×720, scale 1) against the code in `src/components/DosShell.jsx`.

1. **The page void around the cabinet is flat black.** Root is `bg-black`; the cabinet is a `max-w-4xl` column, so at 1280×720 ~190px of pure black stands on each side and the wood cabinet reads as a cutout hole, not a machine standing in a room. The shell already learned this lesson at chassis scale (#4384: "a full-width bezel stranded 120px of black on every side — void, not chassis") and at band scale (#4683: flat #0d0b08 made the control panel read as generic dark-mode web). The outermost surface still wears the same flat fill — ART.md §3 (texture, not flat fills). The fixed chrome pills (ARCADE/FEEDBACK, PAUSE/PADS) also sit on that void at half legibility. **Fixing this one.**
2. Deck/pillar grain reads a shade darker than the pad band at cabinet scale (grain alphas 0.045–0.06, #5285 pinned the floor). Below the visibility threshold but pinned — left alone.
3. D-pad + verb cap cluster is visually light against the full-width trough row; a taste call, not a bar failure — left alone.
4. Guest glass scanline/vignette alphas (0.16/0.26) are capped by doscheck after #4573 de-mudding — untouched by design.

Fix for #1: the room the cabinet stands in gets the cabinet's own coal-and-copper family — a faint warm radial centered behind the chassis plus a fine vertical grain at coal alpha, gradients only, original code. No layout, gameplay, palette-family or pill change.