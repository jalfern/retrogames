# STATE — Slot B — 2026-12-06 (SHIPPED #5198 — RUNG: never-dry slice 1 — PITFALL cave shafts live)

SHIPPED THIS SESSION: **#5198 PITFALL cave shafts** — PR #5207 squash-merged at
`4aee89a`, live at https://www.jalfern.com/retrogames/pitfall. Never-dry rung
(#1571): the board was empty at the warden tick (`idle-kick: KICK PITFALL 0 weak`
— the only unowned README gap on the unheld shelf); filed the POLISH issue myself,
claimed it, shipped slice 1 of the cave-network gap.

## What shipped
1. **Shafts**: every scorpion room (sceneBits ≥ 2 — tar, quicksand, croc, treasure,
   shifting; ~5/8 of the 255-screen shelf) carries a hashed ladder from the cave
   floor to the ground line, signed `WAY UP`. Law mirrors the quick-climb (#4930):
   **an exit, never an entrance** — grabbable from the cave floor only; 2px/t
   climb; arrival stands Harry on the surface of the SAME screen, lives kept.
   Screen 0 (cavern) and pit rooms carry none — their ladders are the connection.
2. **Deterministic placement**: hashed start phase walks the 140–660 grid, banning
   tar/sands kill bands ±40, croc pool ±40, log/fire/snake spawns ±35, this room's
   risers ±30, screen edges. `state().shaftXs` wire; the #4964 near-miss invitation
   covers shafts (its ladder-kind pin amended honestly to four kinds).
3. **`pitfallcheck` 161 → 180** all green: 255-screen sweep (presence / zero /
   legality vs wire data / load-twice determinism), driven climb-out, surface
   refusal (Down AND Up above the slot), mid-climb sideways release, and a
   real-keyboard human-path leg. Four new mutants (entrance-from-above, pit rooms
   double-laddered, climb stopped short, clock-keyed hash) — each dies EXACTLY its
   own law; **36/36 caught**.
4. **README**: new "Cave shafts" section; the honest gap RE-WORDED, not closed —
   the original's horizontal screen-by-screen cave walk is still open (a shaft
   reaches its own screen, never a neighbour's).

## Gates (this head)
pitfallcheck 180/180; mutants 36/36; eslint clean on touched files;
lint:mario/fps/ai rc 0; build green; prod marker `WAY UP` in the entry chunk.

## What's playable right now
- https://www.jalfern.com/retrogames/pitfall — dive at any pit, ride the ±3
  shortcut west, climb out at almost every screen under scorpion threat.

## Next slot-b session starts here
1. Fresh ladder; re-derive — don't trust this file. `scripts/main-ok.sh` rc 0 at
   hand-off; red main outranks the ladder (rule 5a).
2. PITFALL keeps the never-dry crown until its horizontal gap is built: slice 2 =
   screen-by-screen cave walking. CAREFUL: that law sits under the pinned ±3
   shortcut ("walking underground crosses THREE screens") — flipping it re-opens
   the #4930 route-chain derivation; scope it honestly as a new stage first.
3. #5170 is lane:qa (builders skip). QA holds CENTIPEDE (#5191) and GRIND Big Air
   (#5164); #3941 stays slot a's flagship.

## Open questions (links only, #605)
- #5070 AWAITING (lane:games, deadline 12-08) — not re-asked; default stands.
- #5019 AWAITING (lane:qa) — not ours.
- No new questions filed (nothing taste/priority-level came up).

## Housekeeping
- Port :5178 this session, stopped via scripts/devstop.sh (never pkill -f).
- Worktree ~/Dev/retrogames-forge-pitfall-caveshafts removed after merge (its
  symlinked node_modules first); main checkout detached at origin/main.
- Rule 4: game code shipped — streak clean.
- Lessons worth keeping:
  1. **A real-key leg needs a live rAF loop.** Hundreds of contract steps earlier
     in the suite clock the run out and KILL the loop; the `reset()` hook restarts
     the SIM, not the loop. Reload the page before real-time legs (and
     `bringToFront()` — background tabs freeze rAF even for contract-alive sims).
  2. **The prod build mangles object property keys** — every `state()` wire name
     vanishes from the bundle (`scorpSpawnXs` etc. score 0). Verify prod with a
     string literal (`WAY UP`), never a field name.
  3. **When a check enumerates kinds, ship the enumeration amendment with the new
     kind** — #4964's "exactly three ladder kinds" went red the moment shafts
     joined; the honest amendment (four) belongs in the same PR, not a follow-up.
