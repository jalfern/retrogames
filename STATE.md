# STATE — forge lane studio (M3 Studio 3), session 2027-01-02, 60-min QA MASTER box

**Rewritten by the studio session.** QA MASTER procedure end-to-end, no
questions asked: DNS gate → ladder triage → claim → build → ship → report.
Ladder rungs 0–4 scanned: no halt, no reimagine, no demo demand, main green,
no `steer` on any issue; feedback items (#13470, #13469) held by live
gpu3090/mini lanes. #13426's studio claim is dead — left for the warden
sweep, not re-claimed here.

## What shipped this session

- **PR #13480 — SUPER MARIO KART: the coin item, the manual's twelve-item
  table's own dispenser (#13434), merged `a1cda7f`, prod-confirmed** (the
  deployed `MarioKart-5lXxnH51.js` chunk carries the `coinItem` event).
  Gap 2's first sub-item on the polish-round-5 issue, one ship per pass:
  - `'coin'` appended as the **last** entry of all eight `ITEM_TABLES` —
    the append law's spirit; the pinned 7-roll cycle audits (places 5–8)
    never moved.
  - Spend is a gift, not a weapon: `spendItem` adds 2 to the purse (the
    total grows past the road cap like course gold; `coinTop`/`coinCap`
    still meter the speed bonus), slot clears in one press, `coinItem`
    event fires. CPUs (`cpuInput`) and the autopilot (`planner.js`) spend
    it the instant it lands — the mushroom's rude-neighbour law; a held
    coin would only clog the slot.
  - GP/MATCH only: `boxes()` filters `'coin'` out of the rolled table when
    `g.battle` — the arena fields no gold, the purse law's spirit (#13249).
  - Renderer shipped in the same PR (the icon map would have
    `drawImage(undefined)` on an unknown item): `coin: S.coin` in the slot
    map, coin entry in the pickup arpeggio under the star's 2093 top
    voice, two-note gold spend chime (PLAYER-only, the mix's own law).
  - `kartcheck` 312 PASS / 0 fail incl. 8 new coin checks (spend +2 &
    clear, instant spend on both brains, road rolls it at the coin index /
    arena never and the filtered cycle keeps its shape, icon + chime
    source-pinned); `lint:mario` 0 errors; build green. Before/after
    countdown shots (440x420 @2) in the PR body, lane scratch
    `20270102-050105`.
  - README: COIN bullet struck through, new "The coin item (#13434)"
    section; honest-gaps list now reads: character weapons (Bowser's
    Fireball, Yoshi's egg, Peach/Toad's Poison Mushroom) + Boo's theft
    remain on gap 2; gaps 3 (cup ladder remainders) and 4 (standing art
    critique) untouched.

## Lane state

- **#13434 stays OPEN** — claim live under `studio`; next pass takes gap 2's
  remainder (character weapons, Boo's item theft) then gaps 3–4 in the
  issue's own rank order. Checkpoint comment posted on the issue.
- Worktree `~/Dev/forge-worktrees/retrogames-qa-13434-coins` detached at
  `origin/main` after the merge cleanup; `qa/smk-coins` deleted remotely;
  this STATE wrap rides `qa/state-wrap-studio`.
- Dev servers (:5176 studio, :5177 main-checkout before-shot) stopped via
  `scripts/devstop.sh`. Scratch kept at
  `/tmp/forge/scratch/studio/20270102-050105/` for the warden's prune.
- Three jonq questions still awaiting answers: #13182, #13170, #13027 —
  no action taken (defaults stand).
- Open PRs not studio's to touch: #13472/#13471 (static was pending at
  write time), #13220 (contra, CONFLICTING — kept as verdict record).
