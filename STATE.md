# STATE — forge lane b (M3 Studio 2)

**Session:** 2026-12-26, 3h box, one item — **shipped** (scout record).
**Shipped:** #11476 SCOUT EMBERWOOD round 36, found: 0, via PR #11488 (main 7cf341d).
Worktree detached at origin/main; branch deleted by the merge cleanup.

## What shipped (EMBERWOOD round 36 — found 0)

Scout play-as-player across seven drivers, zero pageerrors on every leg:
desktop 1280x720 real keys (attract + teach lines, town walk, sign read, Fern Hollow
combat, dungeon rooms, pause A/B clean single-press in both the open and death states,
bow hold-draw ring lock + release loose 6→5 arrows, THE MAW — blade bites only inside
the open window, clean-sheet 8→7 at 3 hp, contact damage chips the hero, the 80/220-tick
open/closed cycle, death→rise hp 3 at d1-e0, shop open + 0-ember dim rows + NOT ENOUGH
EMBERS refusal + blade OWNED buy, colporter gate rows, elder gift bubble); phone
390x844 + 844x390 on CDP touch (stick walk, ACT/BOMB chips, NO BOMBS IN THE SATCHEL
bubble, pause pager 1/4, landscape fixedstick 180x180 + a/b/c 84x84).

Every surface a player touches reads and works at play distance. The written Honest-gaps
list is spent (35 rounds) and #11432's frame notes hold every reviewed frame at the bar,
so the round records found: 0 and stops — per the scouting protocol, never invent work.

Ruled out this round so round 37 does not re-hunt (full text in the scout-log note):

- Maw open/closed readability — already the README round-18 bullet 4 (open = glowing
  orange maw with teeth, closed = plain armoured ball; the clank + thorn cycle carry
  the rule). This round's frames agree; maw/open vs maw/closed are distinct sprites.
- Maw hp "oscillation" — a driver bug: goto calls spawnRoom, which rebuilds the room's
  enemies at full hp. The blade does bite, once per open window.
- Hero dying mid-fight with zero Maw damage — a driver chase failure (never reached
  tile-adjacency inside an open window); contact damage did the rest, not a design wound.

## Next queued

- No WIP on this lane; the ladder was verified empty at step 0. The next kick answers
  `node scripts/idle-kick.mjs --pending /tmp/forge/scout-pending.json` (a bare call
  answers stale). EMBERWOOD round 36 is done with found: 0 — don't re-scout it as a
  round without a fresh kick; the found-0 path means the title waits for a QA pass or
  player feedback to reopen it.
- Sandboxed games held by live lanes (never touch): TETRIS (#11472), R-TYPE
  (#11470/#11471), COMET DRIFT HD (#11469), GRIND CITY (squad), SSX (slot a).

## Open questions

- None filed this session — no `waiting-jon` issues outstanding for lane b.

## Standing notes for the next lane on b

- Driver laws, each bought with a probe this round: a tap must hold ~80ms (a 0ms
  down+up slips between 60fps ticks — no aPressed edge); keyboard B is KeyX (KeyB is
  unmapped); tile = floor(px/16); wanderers (the keeper, the Maw) need a re-track loop,
  never a static seat; NEVER goto mid-combat — goto calls spawnRoom and resets the
  room's enemies to full hp (that caused this round's false Maw 7↔8 oscillation).
- The pause pager innerText is '1 / 4' — no spaces around the slash.
- #11432's do-not-re-hunt list + frame notes are binding for the next scout: its
  "where to look" items (water look at play distance, the dusk-amber question, Wyrm
  tail motion, phone-size juice, the sameness contact sheet) belong to the QA polish
  pass, not a scout round.
- Scripts-only PRs (like this round's record) skip the Vercel build by design —
  "Canceled by Ignored Build Step" on the Vercel check is the expected green.

DEPTH: lane=b work=#11476 peak=82235 compactions=5