# Arcade OS round two

Isolated reference for #9725. Do not merge. Serve dist/ from localhost or HTTPS and run node test.cjs here. No dependencies. Sunset Run and the first eight test gates are unchanged from 165d04c. This combines GPT's shell and default stick, Neon's one-thumb Ribbon and blended curve, Claude's instant controls and interruption handling, and Qwen's per-game recommendations.

Start by steering or tapping Drive A. Compare the stick twice, then the ribbon twice. Curve order is randomized separately for each pair. Pick each favorite by feel and then pick between them. Copy results if desired. Data stays in local storage. Use Free run for 20 gates, controller selection, tuning and screen options. Keyboard A/D or arrows steer, space boosts, S brakes, C opens controls, P pauses and F requests fullscreen. Test with a phone for real thumb input.

Both responses apply 9% dead zone then normalize absolute displacement to n. Compare n and 0.62n + 0.38n³ at unit gain. The same travel is used inside each pair. The layouts differ in reach, and the stick pair always comes first. Treat this as individual preference evidence, with learning and order effects. Physical device testing is pending. The tests exercise response and simulation directly. Chrome preview covered the four-drive flow, settings and denied fullscreen fallback.

## Pilot handoff

Use a separate branch from current main. Treat the three dimensions as distinct. Games declare actions and compatible layouts with a recommended default. Save per-game overrides. Bind layouts to the existing input path, tune response independently, and put size, opacity, handedness and location in presentation. Preserve one game session and release held inputs on changes. Keep the comparison UI out of normal play.

Check the six games specified in the pilot brief against their current defaults. Leave all other defaults and the catalog untouched. A preference on this course is insufficient to change every game. Keep a one-switch rollback. No merge, deployment or production changes.
