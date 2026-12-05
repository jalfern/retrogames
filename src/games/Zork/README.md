# ZORK — the trilogy on one Glk glass

Three Infocom tales, one shared engine component:

```
src/games/Zork/
  index.jsx      — the React terminal: CRT glass, transcript, prompt, AI strip
  GlkAdapter.js  — minimal Glk over the React terminal (windows, streams, input, files)
  scoreDing.js   — the score-chime law (#4886, pure, Node-importable)
  hints.js       — per-title first-play examples (#3951/#3962 law)
  sensors/       — transcript→Percept arm (docs/AI.md)
  agent/         — ZorkExplorer, the proven ZORK I brain (#1637)
```

`ifvms`' ZVM runs the shipped story files (`public/games/zork/zork[1-3].z3`;
zork1.z3 is version 3, score in status **global #1**). `GlkAdapter` renders the
story buffer + the rock-202 TextGrid status line; `io.js`' `v3_status()` repaints
the grid **before every READ**, so a band is only final at the prompt boundary —
per-emit parsing would read partial digits ("Score: 1" mid-way through "10").

## The score chime (#4886)

Original Infocom machines played their `ding!` the instant the score changed.
`scoreDing.js` diffs the score at the prompt boundary:

- silent on the session's first paint (nothing known yet);
- `ding` when the score differs from the last anchored paint (both directions —
  the original chimed on losses too);
- silent when a score arrives with **rewound turns** (RESTORE/RESTART deliver
  state from memory); a typed `restart`/`restore` additionally un-anchors the
  law in `index.jsx`.

Proven against the shipped ROM by `zorkstatuscheck`: `N N CLIMB GET EGG` moves
global #1 0→5 and the band lands `Score: 5` — one ding, exactly there.

## Verify

```
npm run zorkcheck          # the AI gate: story booted in Node, brain seams (no browser)
npm run zorkstatuscheck    # status-line law + hint truth + the #4886 chime law (44 pins)
npm run zorkuicheck        # the browser surface (needs `npm run dev`)
npm run zorkpulse          # (dev) terminal liveness
```

Red proofs live in the law itself: stub `ding` → the two chime pins fall alone;
dead the turns-rewind guard → the reload-silence pin falls alone.

## Honest gaps

- The chime is proven on zork1.z3 only; the sequels ride the same component,
  but no early-scoring route is pinned for zork2/zork3.
- No other story audio: the troll's breathing, the leaky torch, the thief's
  club — the trilogy's soundscape beyond the chime is unwritten.
- The proven WATCH route lives on ZORK I only (#1637); the sequels say so.
- `SAVE` with a file argument saves by name (`zork1-<name>`); a bare `SAVE`
  goes through the by-prompt fileref, which is one implicit slot per title.
