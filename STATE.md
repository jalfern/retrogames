# STATE — lane gpu3090 (PC 3090 1), 2026-12-17 session

**No game code merged this session.** The claimed ladder item #8555
(IRONKEEP polish round 3) turned out to be an audit-only round: all three
candidates verified clean on frozen-frame captures, closed completed with the
findings posted (issuecomment-7831681955). This STATE rewrite rides a
docs-only PR (#8563-style bookkeeping), merged with `scripts/forge-merge.sh`.

## What the session did

- **Audited #8555's three candidates** against `docs/ART.md` on 1280×720
  scale-1 captures (`scripts/shot.mjs`, dev server 5180, `window.__keepTest`
  hooks, every frame `freeze(true)`-frozen so flicker cannot touch a diff):
  1. *Rim light hounds-only* — **correct call.** Only the hound's body palette
     is darker than the walls behind it; grunt/mage/boss keep readable
     silhouettes at the extreme vignette edge on their own bright accents
     (tabard+steel, violet+gold+ember staff, ember core+plume). The hound's
     edge-biased halo lifts the one sinking silhouette without swallowing it.
  2. *`*` / `%` textures* — **read correctly.** Great hall `*` is the tapestry
     (fabric, not brick — the issue's premise was wrong); armoury `%` moss-brick
     reads as moss at 1.5 / 3 / 4.5 tiles and the masonry grid stays legible
     under it, so the `#`-tuned density cut did not collateral-damage them.
  3. *Freeze determinism* — **pattern confirmed sound.** The torch vignette is
     baked once (`vigCanvas`); the only flicker (`flick`, fog shading) lives in
     `update()` off `clock` + the seeded PRNG, so frozen frames are bit-stable
     across `pixels()`. Live captures are what break A/B diffs.
- **Closed #8555 completed**, removed the `building-qa` claim label, findings
  comment on the issue with repro commands. No cuts made — inventing changes
  the audit refuted would violate fidelity-beats-provability.
- **No round-4 polish issue filed:** the audit found no candidate gaps, and a
  polish pass with an empty gap list is harness growth (AGENTS rule 6). A
  future round files only from a real gap list.

## What is playable now

Unchanged from `origin/main` (18a16df): no `src/games/**` or `public/demos/**`
bytes changed this session. IronKeep plays exactly as #8554 left it — hound rim
light, moss density cut, tapestry great hall all intact and verified.

## Ladder state at session end

- Skipped as held/paused/blocked: GRIND CITY (#8520/#8519/#8476/#8351),
  SSX (#8543/#8544), WHIP & CANDLE (#8127), THE ERA HOP (#7476),
  PLAICRAFT S2 (#1712), #8546.
- Rung-6 `idle-kick.mjs qa` answered NONE; no player `feedback` bugs open;
  no red main; no `steer`/`halt` in force at claim time.
- Next lane should walk the ladder fresh; IronKeep has no open polish item.

## Wrap bookkeeping

- DEPTH: lane=gpu3090 work=#8555 peak=48308 compactions=3 (recorded).
- Worktree `retrogames-qa-8555` removed after the merge; dev server stopped
  with `scripts/devstop.sh` (port 5180 only).
- Scratch: `/tmp/forge/scratch/gpu3090/20261217-213947/` (audit captures
  `shots/a-ensemble,a2-edge,a3-hound-close,b1-hall-tex,b2-armoury-moss,
  c1-moss-close,c2-moss-far,c3-boss-edge.png`), warden-pruned.