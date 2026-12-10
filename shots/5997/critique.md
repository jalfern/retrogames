QA (mini): art & fidelity pass — ranked critique (RETRO bar, docs/ART.md)

Evidence: `shots/5997/before-bootcard.png` (1280×720, scale 1) + `before-phone.png` (390×844, scale 2), both `--no-start` at --settle 1500ms (the boot card is the attract screen for this title), against `src/components/DosShell.jsx` (pad band, verb wall, line ~866). No guest-boot pair — deferred honestly (timing-dependent), same rule as the #5642/#5634 passes.

1. **Phone pad — the verb wall strands a lone "T" on a ragged left-hugging row.** ULTIMA V ships the most bar verbs of any shared-shell title (A B C E J O S T), so the wrap is most likely here: at 390px the wall runs out of width and the 8th key drops to a second row that hugs the left edge while the rest of the pad is centered — the one unfinished-looking row in the frame. Fix: center the verb wall's rows (`justifyContent: 'center'`), so the wrapped line reads as a centered continuation. One attribute, render-only, no gameplay change; desktop is one row and unchanged (byte-identical at 1280).
2. Shared chrome pills (ARCADE/FEEDBACK/PAUSE/PADS) clip at the viewport's top corners on the phone — the corners sit ON the screen's edge instead of beside the glass. Shared #437 chrome, not DosShell; touching it is out of this pass's ownership. Left alone.
3. The verb legend wraps on phones with a "·" separator leading the wrapped line ("· O OPEN…"). Deliberate #4152/#4145 nbsp-law design — only-at-verb-boundary wraps — honestly rendered, not a bug. Left alone.
4. Guest-boot golden shot not taken — the guest boot is timing-dependent and is not the ULTIMA V boot card this pass targets. Noted, not shipped.

Fix for #1: `justifyContent: 'center'` on the verb wall (`data-dos="verbs"`), with a comment recording why. Layout, metrics, palette, glow, keyframes, reduced-motion and every pinned surface (rail #4439, glass alphas #4419/#4573, bar-verb fit #4152, woodgrain laws #4683/#5285) are unchanged; desktop is one row and renders byte-identical.
