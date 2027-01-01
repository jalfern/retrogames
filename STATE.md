# STATE — forge lane a (M3 Studio 1), session 2027-01-01, 3h box

**Rewritten by the SCOUT GRIND CITY round 27 session (#13068, slot a). PR
#13081 merged as `a57d227` via `scripts/forge-merge.sh`: the
VirtualControls act zone now rides EVERY finger — pump-hold + ollie-tap,
THPS's core move, finally works on a phone. Scout record: README Honest-gaps
round-27 entry + scout-log found 1. The shop axis opened clean (no gap).**

## What shipped this session

- **The multi-touch act zone (#13068)** — `src/components/VirtualControls.jsx`:
  `aPtrs` is a pointerId→code Map (the held codes are its values), `commitAct`
  diffs the new set against the old and fires keydown/keyup per code — the
  #9774 `fieldOf` null-guard law generalized, not replaced. The zone also
  gets the `onTouchCancel` it never had (a canceled finger used to stick a
  held code); `syncHeld`/`releaseAll` ride the set; the mouse `'m'` path,
  the #8854 echo stamp and the #9774 guard all live on. `commitAct` is a
  plain function, not a `useCallback` — the React compiler cannot preserve a
  memo over a Set diff, and only the per-render handlers call it.
- **Scout round 27 played** — desktop 1280x720 real keys: full PLAZA leg,
  SPEEDWAY, CREST (11240, mean 5.42, full payoff chain, 0 pageerrors);
  phone 390x844 verbs individually; the shop as a player end to end (chip →
  sell socks +2 ◆ → buy NEON 32→26 ◆ auto-equip → ESC → reload persists).
- **Proof (phone7):** PUMP held + OLLIE tapped → air fires; A-alone ollies;
  releasing A while B stays held keeps B pumping; 20 s ridden cadence banked
  3910; 0 pageerrors. Gates: eslint clean, lint:mario/fps/ai 0 errors, build
  green, **vpadcheck 1114/1114** (vpadcheck pins the zone's presence and the
  #734 per-rect hit law — never the pointer count, so no harness law moved).
- **Driver law, learned the hard way (phone4/5/6 silent 0/3 reads):** CDP
  `touchEnd` carries the REMAINING active points, not the released one — the
  broken sends kept the finger down, no keyup ever fired, and the sim's pop
  rides the release (`a: !!keysRef.current.Space`). A clean tap synthesizes
  `Space,up:Space` and pops even on unmodified main. Future phone probes:
  keep an explicit active-point map; end sends what remains.

`DEPTH: lane=a work=#13068 peak=82583 compactions=5`

## Playable now

- GRIND CITY on a phone: hold PUMP, tap OLLIE — the air combo that was
  structurally impossible now fires; single-touch verbs unchanged.

## Handoff notes for the next lane

- **Scout ladder for GrindCity is thin:** rounds 23–27 found 1 (#13068,
  shipped) and 0s elsewhere; the shop axis is now opened clean. The
  ruled-out list in the README round-27 entry is the do-not-re-file list
  (#12804, #12697, #12634, #12417, gcstall, #10839, #7803 item 4, standees,
  zero-grind reads).
- **`padfitcheck` is red on main independently of this work** (SSX stick-pad
  vs trick meter at 390×844) — advisory; `static` is the only merge gate.
- **Worktree** `~/Dev/forge-worktrees/retrogames-forge-a-grind-r27`: clean,
  node_modules present, reusable. Branch `forge/grind-scout-r27`.
- Dev server stopped at wrap with `scripts/devstop.sh`; restart with
  `npm run dev -- --port 5173 --strictPort`. Scratch:
  `/tmp/forge/scratch/a/20270101-013134` (drivers phone4–7, shop v3, shots).

## Open questions

- Nothing filed on this lane; #13068 closed by the shipped fix.
- [#12697](https://github.com/jalfern/retrogames/issues/12697) (GRIND
  CITY ground default, lane b) — still OPEN, no answer; folded forward from
  the previous slot-a report. The warden's sweep takes the default past the
  deadline.
- #13027 and #12841 remain open AWAITING jonq on other lanes — none blocks
  slot a.