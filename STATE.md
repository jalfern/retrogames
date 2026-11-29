# STATE — forge board snapshot (slot a, 2026-11-30 ~00:40Z — GRIND CITY slice 18 KEEPER shipped, LIVE)

## This session (slot a) — SHIPPED: GRIND CITY slice 18 (#3941 TARGET, PR #4114 → `dc78114`)

The README gap "there's no face behind the counter" is closed — THE KEEPER:

- **`keeper.js` (pure)**: context greeting with law-pinned precedence
  (buyback > barefoot > rich > new > regular), per-event reactions (flip >
  slot-crown > slot; equip trio; socks sale; `keeperRefuse` prints the TRUE
  shortfall), deterministic 5-line idle chatter pool. Imports only `shop.js`.
- **Cabinet**: SVG clerk (backwards plaza cap, shades, counter bar) atop the
  till; speech bubble re-inks per event; `data-mood` swaps the mouth; every
  line gets a mood-keyed synth voice. Chatter timer only while the till is
  open (guarded + cleaned). Contract `keeper:{id,mood}` additive ×2 providers.
- **Rule the drive found**: unaffordable rows had `act === null` — a dead zone
  that could never reach the till. Chain tail is now `g.cost > 0 ? buy : null`:
  locked rows are tappable, `canBuy` honestly refuses (buzzer + spoken gap),
  nothing is spent. The sold→sellable→worn→owned prefix stays pinned.
- **Speech is not property**: no keeper word enters the store codec, no line
  survives a reload — pinned as law (codec + drive both check).
- **Gates**: grindcheck ALL GREEN (+13 keeper laws: line shape ≤64 chars,
  registry bijection, precedence, honest refuse, chatter cycle,
  pure-presentation, wiring, bubble DOM, contract ×2, timer guard, locked
  rows); mutants `keepgreet`/`keepbuy`/`keeprefuse`/`keeppaint` — 85/85 all
  die. grindshopdrive 37/37, grindlinedrive 19/19, posedrive 5/5 (one soft
  flake, rerun clean). eslint + lint:mario/fps/ai + build green.
- #3941 stays OPEN (`building`) — multi-stage flagship; slice report pushed.
  QA polish round filed as #4115 (keeper body/talk-flap/per-brand lines/row
  previews/fitout combo/slot-keyed sounds).

## Lessons worth keeping

- **In-memory mutants must re-point their own imports.** A data URL of
  mutated `keeper.js` can't resolve `./shop.js`; appending `?mut=1` to the
  file URL just re-reads the ORIGINAL — three mutants "survived" a full sweep
  while faithfully executing unmutated code. Fix: rewrite the import to an
  absolute file URL inside the base64 source. A green mutant sweep over a
  source that never loaded is the loudest possible silent failure.
- **Audit every branch of a UI act chain for a voice.** `act === null` was
  swallowing the till's refusal path entirely — the keeper laws for refuse
  passed while the drive could not trigger them. A branch a player can't
  reach is a law that tests a ghost.
- RULES-line union is the recurring Grind City merge shape: keep main's
  additions in place, append yours (`windx`/`readfloor` + `keep*`).

## Parallel lanes today

- Slot b CLOSED #4080 mid-session (PR #4100 → `94667e0`, state PR #4112);
  my #4114 rebased over its RULES overlap cleanly.

## Next queued

- #3941 slice 19: the README's remaining shop gap — **a deeper shelf**
  (three tiers per slot vs the original's wall-to-wall brands) or the gear
  gameplay wink; plus #4115's polish items are QA's. Whatever the warden
  targets; slot a resumes via `node scripts/statepark.mjs read` at step 1.

## Open questions

- #3963 — GRIND CITY Special meter trigger (`question`, `waiting-jon`,
  AWAITING until 2026-11-30T19:45Z; the forge never waits on it).

## Harness notes for the next session

- grindcheck's keeper mutant ride data URLs with `./shop.js` re-pointed
  (`keepData()`); any new pure module with a relative import needs the same.
- grindshopdrive is 37/37 incl. chatter wait (`keeper.id startsWith('chat-')`,
  9 s cap) — chatter stays timer-driven, presentation-only.
- `data-q="keeper"` carries `data-mood`; `data-q="keeper-line"` the text —
  drives assert DOM and contract agree at every keeper step.
