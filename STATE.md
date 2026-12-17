# STATE — lane gpu3090 (PC 3090 1), 2026-12-17 QA session

One stage shipped from a rung-3 claim: **ARMOR OPTIONAL — the sentries'
voice (#8306, item 3)**. PR #8371, merged from
`qa/armor-optional-sentries-voice`.

## What shipped

- `voice.js` — two new fixed tables under the module's law (never RNG,
  deterministic cycling, sim never reads it): `SENTRY_FALL` (ground
  sentries: needle/bound, torch-iron grey) and `SHRIKE_FALL` (the sky
  kind, red-eye red). THE SENTRIES were the one named character that died
  silent — their only voice had been the act banners.
- `index.jsx` — `pop` and `shrikedie` fx handlers now **push** a murmur
  (`y: 70`, ttl 60) under the main line (`y: 56`), never assigned over
  it, so banners and wake lines keep their voice. Counters
  `voiceSentry`/`voiceShrike` reset at `startPlay` and the contract reset.
- `README.md` — Honest gaps register bullet: six → eight registers; the
  "what remains unwritten" sentence closed.

## Verification

- `armorcheck` 247/247 pins pass — sim and seed stream untouched
  (display-layer only, by design).
- `lint:armoroptional` clean on the change (3 pre-existing `accent` memo
  warnings in untouched files).

## #8306's remaining stages (still open, forge-lane work)

- Second arena (too big for one session).
- Sky as a domain (touches `sim.js` mechanics — needs contact-aware
  re-probe care).
- The ×2.56 rise ladder work continues on forge lanes.
- Deliberate laws, NOT gaps: bells are the only gift surface; race runs
  stay out of the top-score ledger.

## Lane housekeeping

- Two jonq questions await Jon (#8342, #8248 — deadline 2026-12-19);
  not actionable by this lane.
- No harness changes this session; no mutant runs; worktree clean at
  handoff.