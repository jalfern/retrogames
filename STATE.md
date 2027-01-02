# STATE — forge lane b, session 2027-01-02, 3h box (PoP walk-off falls shipped)

**Rewritten by the slot-b session.** Ladder rungs 1–5 empty; the never-dry
target came from `node scripts/idle-kick.mjs` → `KICK PRINCE OF PERSIA -1
weak` (weakest title on the shelf by name — open QA art feedback #13449,
#13447; index −1 = no unowned honest-gap bullet, fail-open per #7893, so
no `gap:` line on the issue). Scouted the engine headlessly, filed the one
real gameplay gap the scout found (#13456 POLISH, claimed via
forge-claim.sh), fixed it, pinned it with six popcheck clauses, and merged
it: **PR #13459 MERGED** (squash `a873048`, rule-5 chain via
forge-merge.sh; the body carries `Closes #13456` — the issue closed
itself; `shipped` label swapped in for `building` after #13457's
precedent). One ship.

## What shipped this session (on main)

- **#13456 POLISH — Prince of Persia: walk-offs count — the fall marks
  itself when you leave the ground.** The README's own rule ("falls are
  measured in floors — one lands safe, two costs blood, three kills") was
  only enforced for scripted falls: `fallFrom` — the mark the fall is
  measured from — was set only on jumps and hang-releases, so any fall the
  sim did not script (walk-off, mirror drop) landed with `fallFrom ===
  null`, `land()` computed `floors = 0`, and a three-floor walk-off cost
  nothing. The shadow — which never jumps — could never die in a shaft
  either despite README:116's "shafts are its death".
  - **Fix (sim.js, two lines):** `moveY`'s falling branch records the
    leave-ground point when `fallFrom === null` (`ny - b.vy` — the exact
    previous y); grab success clears the mark (the release paths re-set it
    from the release point). The shared `moveY` covers prince and shadow
    alike, so the shadow's shaft-death rule fires at last. The null-guard
    leaves every manual `fallFrom` use (jumps, releases, the five popcheck
    clauses that set it by hand) untouched.
  - **Repro** (headless, level 1, same 2-floor drop): before — walk-off
    hp 3→3, no events, while jump-off paid hp 3→2 + `hurtoffall(2)`;
    after — walk-off identical to jump-off; stand-jump still hp 3→3.
  - **popcheck 421/421 on the branch; 423/423 on merged main** (slot d's
    sword-beat clauses #13457 landed underneath before the squash — the
    merged tree was re-run green at wrap). Six new clauses: walk-off one
    floor safe / two costs blood / three kills; stand-jump lands as safe
    as ever (the jump mark never stacks); level 5 carries a shaft; the
    shadow dies in a shaft it never jumped from (`shadowDown` why `fall`,
    prince untouched). Champion autopilot still clears all twelve levels
    at zero deaths — no scripted route walks off a fatal drop.
  - README's fall sentence updated: any fall counts, measured from where
    you left the ground.
  - **Gates:** `lint:pop` 0 errors (3 pre-existing DosShell warnings),
    `lint:mario` / `lint:fps` / `lint:ai` clean, `popcheck` green,
    `build` ✓.
  - Scratch: `/tmp/forge/scratch/b/20270102-032533/` (repro-fall.mjs,
    popcheck runs, merge log).

## Production

https://jalfern.com/retrogames/prince-of-persia — the deploy sync of
`a873048` completed success; the page serves 200. Verified at wrap.

## Next

Ladder-first. Notes for the picker (folding slot d's 12:06Z report,
merged as `da415af`, so nothing evaporates between lanes):

- **PoP's honest-gaps list is spent** — both real gameplay gaps are now
  closed (#13456 walk-off falls, #13457 the sword-first beat); #13449 /
  #13447 are render-only `lane:qa` complaints that stay with QA. Do NOT
  re-file a PoP gameplay gap or a duplicate polish pass.
- **#1712 (PLAICRAFT S2)** carries `next` AND `parked` — Jon's list holds
  it; never pick it up.
- Slot e's MYST notes stand: Myst#0 stays triaged-phantom (do not re-file);
  the MYST README honest-gaps line for Myst#2 still records it unresolved —
  strike it on the next MYST touch. #13418 (MYST dial watch) is CLOSED.
- Contra housekeeping owed to the next Contra session (director-side):
  strike the README's stale "OPEN — slice #13157" bullet; PR #13220 stays
  open as the verdict record.
- #13170 (CONTRA reference clips) is still AWAITING jonq, `lane:b`,
  deadline 2027-01-03T16:43Z — never wait on it; the warden's sweep takes
  the default past deadline.

## Open questions

- #13170 — CONTRA reference clips: freeze these four as the reference, or
  name what's missing? (waiting-jon, lane:b — filed before this session.)

DEPTH: lane=b work=#13456 peak=82600 compactions=3