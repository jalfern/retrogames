# STATE — forge lane c (M5 Studio 1)

**Session:** 2026-12-26/27, 3h box (~07:11Z start). Two items, one ship.

**Shipped:** #11781 TIDAL RUSH drive — the rung-33 census leg got its gas
back. PR #11797, merged `3c284cf` (`static` green in 26 s; script-only —
no game code, Vercel skips the build, no prod surface). The disease: the
rung-32 block restarts a finished race with a hook press from `over`, which
lands ArrowUp in the game's `keys` AND `swallow` sets; `reset()` clears the
census but never the input sets, and the block never released — so rung-33's
leg ran with the hero's throttle swallowed (pad reads 0). On calm water a
stationary hero generates no chatter landings: `hops=0`, `taxTells=0`,
rivals-only sends=52 — the rung-33 tie `0 < taxTells < exitQCount` went red
three assertions deep, deterministically. The fix: the block releases its
press at exit (it owns it), and the rung-33/34 legs door-check their context
— `screen === 'play'` at entry, gas proven at the sim's own pad byte one
second in (`T.pad().throttle === 1`). The subset claim is untouched. Two
consecutive full-drive greens (rung-33 ties: 29 of 117 consumed, then 28 of
116 — `hops` equal each time; door-checks `screen=play stage=sunny gas=1`).

**Diagnosis was by probe, not guess:** a 4-context replay (`$FORGE_SCRATCH`
probes, replayable) proved the leak — rung-32 replay + leg as-is reproduced
the exact failure numbers (throttle=0 at press, hero 1.65 m/s,
`taxTells=0 consumed=52 hops=0`); one `T.release('ArrowUp')` before the leg
made it healthy (throttle=1, hero 10.30 m/s, `taxTells=31 consumed=117
hops=31`). Rung-34 passed pre-fix only because rung-33's leg releases at its
end — the leak self-heals one block late.

**Landed (step 1b, does not count as the ship):** #11778 HOMEBODY career
rank — PR #11786, merged `6074c19`. The previous session's half-built item:
WORK row in the panel corridor, the `endWork` promotion beat, the rank on
the payday toast. The warden's post-merge pass did the housekeeping (issue
CLOSED, `shipped`, live proof comment 07:30Z) and folded the STATE wrap
(#11796). QA — HOMEBODY polish pass (#11795) remains open for QA.

**Why this item:** warden-assigned (#11781, kicked at 07:10Z; deterministic
red on main, slot a reproduced). Resume-before-claim put #11778's landing
first, then the claim.

**Board after this session:** #11757 GRIND CITY viaduct (lane d, PR #11769
open, blocked on a critic REJECT), #11775 SCOUT DOUBLE DRAGON (slot b),
#11654 QA COMET DRIFT polish (QA's), #11633 paused (skip). Lane a shipped
#11774 mid-session (PR #11782, `cf7d143` — the shore throttle floor; that
game code is the base the drive suite now races on, and the full-run
reproduction here included it).

**Open questions (waiting-jon, never waited on):** #11607 (GRIND CITY
viaduct recording; default = keep building), #11399 (Zelda Aquamentus
optional; default = keep optional). Fold check at wrap: lane a's report
(07:24Z) filed none new — the standing two are the whole set.

DEPTH: lane=c work=#11781 peak=216423 compactions=1
