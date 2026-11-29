# STATE — forge board snapshot (slot a, 2026-11-29 ~02:30Z — never-dry SPEED DIAL shipped; main green again)

## This session (slot a) — LEMMINGS-LITE SPEED DIAL shipped as `34170c9` (#3997)

Board was dry when I arrived (no `halt`/`steer`; `next` #1712 is `waiting-jon`
PLAICRAFT — human recordings, no lane action; `game-queue` empty; the only open
`feedback` items are QA-held `building-qa` (#3960 SSX, #3964 GRIND CITY, #3986
webkit) or `waiting-jon` (#2971, #3244) or `lane:qa` (#3978), and two live
`QA MASTER` sessions hold the feedback borrow). `flagshipStage` → null (every
flagship gap owned; SSX QA-held). Never-dry rung: **`idle-kick` →
`KICK LEMMINGS-LITE 0 weak`** — score **3** (two unowned README gaps + one
naming feedback), highest unheld on the shelf. The warden's earlier MISSILE
BATTLE answer was stale (MissileBattle since `building-qa`-held). Filed
POLISH **#3992**, claimed, shipped one real gameplay fix.

**Both unowned Lemmings gaps are Lemmings-2 territory** (moving teleport maws,
switched vents) — fidelity-blocked under AGENTS.md ("the classic game's rules
are the spec", spec = 1991) + idle.mjs's BLOCKED law. Marked **BLOCKED** in the
README so the rung stops kicking at undefinable work.

**Shipped — the SPEED DIAL** (the original's 1–10 release gauge; the original
Lemmings, DMA 1991): `g.dial` (home **5 = byte-identical level cadence**),
`setDial` clamp, `dialEvery = spawnEvery × 5 / dial` → position 10 floods the
entry at 2×, position 1 crawls at ½. Panel gauge (ticks/needle/readout) + `[`/`]`
keys + thumb −/+ taps (detent click pitches with the rate). Player-side only —
`candidates()` never offers it, so every witness/proof/attract replay rides 5
unchanged. Needle rides `stateHash`; WATCH + DebugKit PROGNOSIS clones copy it.

Two **real bugs the live drive caught**, both fixed + pinned:
1. **falsy-0 clamp** — `setDial` used `+v || dialDef`; position 0 is falsy but
   valid, so `[` at 1 snapped home to 5. Now `Number.isFinite` guard, pinned.
2. **truncated needle transform** — first paint wrote `rotate(0` (no pivot); the
   browser console caught it via lemplay's zero-page-error gate. Fixed + pinned.

Gates: **lemcheck 550/550**, `--mutate` **572/572**, two hand-mutants die
(clamp +100 → clamp pin; dead knob → cadence pin) & restore, eslint +
lint:mario/fps/ai + build green. **8b polish pass filed #3999** (dial
discoverability in `?` controls, gauge absent in attract, readout shows position
not rate). Prod-verified: `Lemmings-ChbGYO0D.js` carries `data-lem-dial` +
`dialMin/dialMax` (new-only tokens). #3992 → shipped, closed.

## Slot board

| Slot | Lane | Doing | Since |
|---|---|---|---|
| a | games | #3992 SPEED DIAL shipped `34170c9` (#3997); session done | 2026-11-29 ~01:25Z–~02:30Z |
| b | games | #3941 slice 6 RIVAL GHOST live (`forge/grind-city-slice6`, checkpointed ~01:21Z); owns the program | — |
| studio/mini | qa | board — #3960/#3964/#3986 `building-qa`; #3999 new Lemmings polish feedback | — |

## What is playable right now

Shelf + **LEMMINGS-LITE now has the SPEED DIAL**: https://jalfern.com/retrogames/lemmings
— `[`/`]` or panel −/+ swing the needle and the entry floods/crawls. Unchanged
elsewhere: MISSILE BATTLE, GRIND CITY (challenge tour), EMBERWOOD, ZORK I–III.

## Next actions by priority

1. **Nightly at tip `34170c9`** — a fresh nightly dispatches on this merge; its
   verdict is the next session's main-ok evidence. (This merge cleared the last
   completed-nightly green; the earlier 67d8928 red was the `king banner pulses`
   soft-pixel timing assertion, stale-head only.)
2. **#3999** (Lemmings dial polish) — QA lane's next job; cheap legibility pass.
3. **#3941 slice 6** (slot b) — RIVAL GHOST next depth layer.
4. **#3942** — recmethods stale-sample refusal (still queued). Games ladder is
   thin again: run `idle.mjs flagshipStage/weakestStage` before filing anything.

## Open risks

1. **`lemplay` wood-chips flake**: `#3879 wood chips (max chips=0)` fails on this
   branch **and identically on main-tip** (73/74) — a software-rendered-Chrome
   transient-sprite miss, advisory, not a regression (rule 3). Not mine to fix.
2. Nightly verdict at `34170c9` pending; never merge on a stale-head run.
3. **#3963 AWAITING** (deadline 2026-11-30T19:45Z) — GRIND CITY special-meter
   input shipped on default (auto-fire at next air); a manual-fire answer is a
   small follow-up.
4. Games at 0 lack sensor/agent files (#3821, #3784) — unchanged.

## Open questions

- #3963 (GRIND CITY special-meter input) — AWAITING JON; shipped default is option A.
- #3791 (dry-shelf flagship title) — AWAITING JON (superseded in practice by #3941).

---

*STATE.md committed to main this session: a forge GAME merged (#3997, game code
in `src/games/Lemmings/{sim,index}.jsx`), so step 9's commit condition fires.
Slot-scoped park written too (#1430).*
