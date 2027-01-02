// #601: the one table of CI scopes. ci.yml gates each step with
// `contains(scope keys, '<key>')`; ciscope.mjs turns changed files into keys
// from `paths`; run-checks.mjs replays the whole table (with mutants) nightly.
// Every alias here must exist in package.json — ciscope --selftest proves it,
// and any src/games/<Dir> NOT owned by a scope escalates to "all" so a new
// game can never quietly dodge its gates.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

export const CORE = {
  lint: ['lint:ai', 'lint:forge', 'lint:pw'],
  checks: ['aicheck', 'zorkcheck', 'vpadcheck', 'padtypecheck', 'steercheck', 'fitcanvascheck',
    'ciyamlcheck', 'shimcheck', 'forgecheck', 'forgecapcheck', 'dailylogcheck', 'builtbycheck', 'listscheck', 'navcheck', 'visibilitycheck', 'jonqcheck',
    'pulsecheck', 'shiftreportcheck', 'scrubcheck', 'feedbackcheck', 'feedbackreplay', 'nightlyheal', 'padlayoutcheck', 'nightlybotcheck', 'audiocheck', 'devserverracecheck', 'mutecheck',
    // #1667 moved watchcheck to `smoke` (line below) but left its --mutate entry
// here; the rewritten check is browser-only (requireDevServer hard-exits, and no
// --mutate path survives the rewrite), so it froze the browser-free nightly
// static job red every night from 2026-11-06 (#601). Smoke carries it now.
'runwaycheck', 'claimcheck', 'lanelivecheck', 'firelockcheck', 'sessionlivecheck', 'neverbudrycheck', 'gapclosurecheck', 'outcapcheck', 'robokitcheck', 'tpscheck', 'lanecheck', 'statewrapcheck', 'testwindowcheck', 'settledcheck', 'directorcheck', 'scoutcheck', 'squadcheck', 'saturationcheck', 'sleepwatchcheck', 'dnscheck', 'rewritecheck', 'watchsoakcheck', 'watchphonecheck', 'watchpillcheck', 'watchrespawncheck', 'watchlayoutcheck', 'watchbudgetcheck', 'nightlyverdictcheck', 'worktreepurgecheck', 'scratchprunecheck', 'stashsweepcheck', 'mergecheck', 'plumbingcheck', ['muteguardcheck', true], 'reactcheck', ['keycheck', true], 'auditbotcheck',
    // #1711: the take-grader's offline proof (relaysim + synth takes, loopback
    // only, no gh, no browser — verified #601-safe) on the nightly board.
    'gradeselftest'],
  smoke: ['vpadboot', 'tapstartcheck', 'watchcheck'],
  paths: [
    'src/components/', 'src/utils/', 'src/config/', 'src/pages/',
    'src/App.jsx', 'src/main.jsx', 'src/index.css', 'index.html', 'vite.config.js',
    'package.json', 'package-lock.json', 'vercel.json', '.github/workflows/',
    'public/games/', 'public/js-dos/', 'public/icons/', 'public/sw.js',
    'relay/',
  ],
};

// game dir(s) + owned scripts. checks entries: alias or [alias, mutateOnNightly].
export const SCOPES = {
  mario: { dirs: ['src/games/SuperMario', 'src/games/SuperMarioClassic'], lint: ['lint:mario'], checks: [], smoke: [] },
  fps: { dirs: ['src/games/IronKeep'], lint: ['lint:fps'], checks: [], smoke: [] },
  ai: { dirs: ['src/ai', 'src/games/Zork', 'src/games/KingsQuest'], lint: ['lint:ai'], checks: ['aicheck', 'zorkcheck', 'zorkstatuscheck'], smoke: [] },
  heist: { dirs: ['src/games/RaccoonHeist'], lint: ['lint:heist'], checks: ['heistcheck'], smoke: ['heistsmoke'] },
  robot: { dirs: ['src/games/RobotLab', 'src/utils/robot'], lint: [], checks: ['robokitcheck'], smoke: [] },
  bee: { dirs: ['src/games/Beezee'], lint: ['lint:bee'], checks: ['beecheck'], smoke: [] },
  lem: { dirs: ['src/games/Lemmings'], lint: ['lint:lem'], checks: ['lemcheck', 'recmethods', ['recmethods', true]], smoke: [] },
  zelda: { dirs: ['src/games/Zelda'], lint: ['lint:zelda'], checks: ['zeldacheck'], smoke: ['zeldaplay'] },
  dash: { dirs: ['src/games/BoulderDash'], lint: ['lint:dash'], checks: ['dashcheck'], smoke: [] },
  sonar: { dirs: ['src/games/Sonar'], lint: ['lint:sonar'], checks: ['sonarcheck'], smoke: [] },
  metroid: { dirs: ['src/games/MetroidLite'], lint: ['lint:metroid'], checks: ['metroidcheck'], smoke: [] },
  runner: { dirs: ['src/games/MomentumRunner'], lint: ['lint:runner'], checks: ['runnercheck'], smoke: [] },
  ice: { dirs: ['src/games/IceClimber'], lint: ['lint:ice'], checks: ['icecheck'], smoke: [] },
  galaga: { dirs: ['src/games/Galaga'], lint: ['lint:galaga'], checks: ['galactcheck'], smoke: [] },
  polar: { dirs: ['src/games/Polarity'], lint: ['lint:polar'], checks: ['polarcheck'], smoke: ['polarplay'] },
  missile: { dirs: ['src/games/MissileBattle'], lint: ['lint:missile'], checks: ['missilecheck'], smoke: ['missileplay'] },
  sim: { dirs: ['src/games/SimCityMin'], lint: ['lint:sim'], checks: ['citycheck', 'simcitydemandcheck'], smoke: ['cityplay'] },
  britannia: { dirs: ['src/games/Britannia'], lint: ['lint:britannia'], checks: ['britanniacheck'], smoke: [] },
  outpost: { dirs: ['src/games/Outpost'], lint: ['lint:outpost'], checks: ['outpostcheck'], smoke: ['outpostplay'] },
  papers: { dirs: ['src/games/PapersPleaseMin'], lint: ['lint:papers'], checks: ['paperscheck'], smoke: ['papersplay'] },
  lode: { dirs: ['src/games/LodeRunnerLite'], lint: ['lint:lode'], checks: [['lodecheck', true]], smoke: ['lodeplay'] },
  archery: { dirs: ['src/games/ArenaArchery'], lint: ['lint:archery'], checks: [['archerycheck', true]], smoke: ['archeryplay'] },
  dog: { dirs: ['src/games/Dogfight'], lint: ['lint:dog'], checks: [['dogfightcheck', true]], smoke: ['dogfightplay'] },
  sweep: { dirs: ['src/games/Minesweeper'], lint: ['lint:sweep'], checks: [['sweepcheck', true]], smoke: [] },
  paper: { dirs: ['src/games/Paperboy'], lint: ['lint:paper'], checks: [['papercheck', true]], smoke: ['paperplay'] },
  tendeep: { dirs: ['src/games/TenDeep'], lint: ['lint:tendeep'], checks: [['tendeepcheck', true]], smoke: ['tendeepplay'] },
  // #8091 audit: firecrewcheck carries no mutant suite -- FireCrew's mutants
  // ride attractcheck --mutate; the [alias, true] flag only ever ran plain.
  firecrew: { dirs: ['src/games/FireCrew'], lint: ['lint:firecrew'], checks: ['firecrewcheck'], smoke: ['firecrewplay'] },
  hunter: { dirs: ['src/games/SpyHunter'], lint: ['lint:hunter'], checks: [['huntercheck', true]], smoke: [] },
  excite: { dirs: ['src/games/Excitebike'], lint: ['lint:excite'], checks: [['excitecheck', true]], smoke: ['exciteplay'] },
  kart: { dirs: ['src/games/MarioKart'], lint: ['lint:kart'], checks: ['kartcheck'], smoke: [] },
  tetris: { dirs: ['src/games/Tetris'], lint: ['lint:tetris'], checks: ['tetrischeck', ['tetrischeck', true]], smoke: [] },
  joust: { dirs: ['src/games/Joust'], lint: ['lint:joust'], checks: ['joustcheck', ['joustcheck', true], 'goldentracecheck'], smoke: [] },
  karateka: { dirs: ['src/games/Karateka'], lint: ['lint:karateka'], checks: [['karatekacheck', true]], smoke: [] },
  wwheel: { dirs: ['src/games/WeaknessWheel'], lint: ['lint:wwheel'], checks: [['weaknesswheelcheck', true]], smoke: [] },
  capsule: { dirs: ['src/games/CapsuleChain'], lint: ['lint:capsule'], checks: [['capsulechaincheck', true]], smoke: [] },
  bblur: { dirs: ['src/games/BlueBlur'], lint: ['lint:blueblur'], checks: [['blueblurcheck', true]], smoke: [] },
  // THE SMILEY WALL (#7420): the vector maze — pure sim, one-shot gate, Otto.
  // smileywallcheck is Node-only (laws + mutants in one script), so static
  // carries no browser leg.
  smileywall: { dirs: ['src/games/SmileyWall'], lint: ['lint:smileywall'], checks: [['smileywallcheck', true]], smoke: [] },
  bigloop: { dirs: ['src/games/BigLoop'], lint: ['lint:bigloop'], checks: [['bigloopcheck', true]], smoke: [] },
  // LEAN MACHINE (#7424): the lean-and-weave bike — pure sim, seeded road,
  // pinned traffic, gate clock. leanmachinecheck is Node-only (laws + mutants
  // in one script), so static carries no browser leg.
  leanmachine: { dirs: ['src/games/LeanMachine'], lint: ['lint:leanmachine'], checks: [['leanmachinecheck', true]], smoke: [] },
  // ARMOR OPTIONAL (#7417): the two-hit economy — pure sim + planner, so
  // armorcheck is Node-only and static carries no browser leg.
  // #8091 audit: armorcheck carries no mutant suite (README mutants are
  // hand-proofs); the [alias, true] flag only ever ran plain.
  armoroptional: { dirs: ['src/games/ArmorOptional'], lint: ['lint:armoroptional'], checks: ['armorcheck'], smoke: [] },
  // CRATER HOP (#7423): the Moon Patrol-style side-scroller — pure sim,
  // carvable craters, pod + disc schedules. craterhopcheck is Node-only
  // (laws + traversability solver + mutants in one script).
  craterhop: { dirs: ['src/games/CraterHop'], lint: ['lint:craterhop'], checks: [['craterhopcheck', true]], smoke: [] },
  // SANDSTORM SORTIE (#7428): the fuel-economy heli sim — pure sim + planner,
  // so sandstormcheck is Node-only and static carries no browser leg.
  // #8091 audit: sandstormcheck carries no mutant suite (README mutants are
  // hand-proofs); the [alias, true] flag only ever ran plain.
  sandstormsortie: { dirs: ['src/games/SandstormSortie'], lint: ['lint:sandstormsortie'], checks: ['sandstormcheck'], smoke: [] },
  // TOYBOX GP (#7425): the kitchen-table circuit — pure sim + planner, so
  // toyboxcheck is Node-only and static carries no browser leg.
  toyboxgp: { dirs: ['src/games/ToyboxGP'], lint: ['lint:toybox'], checks: [['toyboxcheck', true]], smoke: [] },
  // CHAIN REACTION (#7426): the falling-pair puzzler — pure sim, pinned chain
  // table, scripted demo waterfall. chainreactioncheck is Node-only (laws +
  // mutants in one script), so static carries no browser leg.
  reaction: { dirs: ['src/games/ChainReaction'], lint: ['lint:reaction'], checks: [['chainreactioncheck', true]], smoke: [] },
  // #2402: golden traces spec the tvOS ports of Joust + Emberwood — any change
  // to the sims, the fold, the traces or the tool stale-checks here (Node-only,
  // browser-free; a port diff names the first differing tick+field).
  golden: { dirs: ['public/traces/', 'src/games/Emberwood'], lint: ['lint:rec'], checks: ['goldentracecheck', ['goldentracecheck', true]], smoke: [] },
  qbert: { dirs: ['src/games/QBert'], lint: ['lint:qbert'], checks: ['qbertcheck', ['qbertcheck', true]], smoke: [] },
  ark: { dirs: ['src/games/Arkanoid'], lint: ['lint:ark'], checks: ['arkcheck'], smoke: [] },
  dug: { dirs: ['src/games/DigDug'], lint: ['lint:dug'], checks: [['dugcheck', true]], smoke: [] },
  bob: { dirs: ['src/games/BubbleBobble'], lint: ['lint:bob'], checks: [['bobcheck', true], 'recmethods', ['recmethods', true]], smoke: [] },
  marble: { dirs: ['src/games/MarbleMadness'], lint: ['lint:marble'], checks: ['marblecheck'], smoke: [] },
  gauntlet: { dirs: ['src/games/Gauntlet', 'src/games/FourHalls'], lint: ['lint:gauntlet', 'lint:net', 'lint:rec'], checks: [['gauntletcheck', true], 'netdemocheck', 'netcheck', 'replaycheck', ['replaycheck', true]], smoke: [] },
  myst: { dirs: ['src/games/Myst'], lint: ['lint:myst'], checks: [['mystcheck', true]], smoke: [] },
  bards: { dirs: ['src/games/BardsTale'], lint: ['lint:bards'], checks: ['bardscheck'], smoke: [] },
  ssx: { dirs: ['src/games/SSX', 'public/models/ssx/'], lint: ['lint:ssx'], checks: ['ssxcheck'], smoke: ['ssxplay'] },
  pop: { dirs: ['src/games/PrinceOfPersia'], lint: ['lint:pop'], checks: ['popcheck'], smoke: [] },
  popex: { dirs: ['src/games/PrinceOfPersiaEx'], lint: [], checks: ['popexcheck'], smoke: [] }, // #7243: the EX fork's own audit
  smash: { dirs: ['src/games/SmashTV'], lint: ['lint:smash'], checks: [['smashcheck', true]], smoke: [] },
  savefam: { dirs: ['src/games/SaveTheFamilies'], lint: [], checks: ['savefamiliescheck'], smoke: [] },
  outrun: { dirs: ['src/games/OutRun'], lint: ['lint:outrun'], checks: [['outruncheck', true]], smoke: [] },
  lander: { dirs: ['src/games/LunarLander'], lint: ['lint:lander'], checks: [['landercheck', true], 'landerpolicy', 'landerheatcheck'], smoke: [] },
  tempest: { dirs: ['src/games/Tempest'], lint: ['lint:tempest'], checks: [['tempestcheck', true]], smoke: [] },
  pacman: { dirs: ['src/games/Pacman'], lint: ['lint:pacman'], checks: [['pacmancheck', true]], smoke: [] },
  pong: { dirs: ['src/games/Pong'], lint: ['lint:pong'], checks: [['pongcheck', true]], smoke: [] },
  frogger: { dirs: ['src/games/Frogger'], lint: ['lint:frogger'], checks: [['froggercheck', true]], smoke: [] },
  // #4894: pitfallcheck drives real Chrome (needs the dev server), so it rides
  // the smoke job like zeldaplay — the browser-check pattern of this table.
  pitfall: { dirs: ['src/games/Pitfall'], lint: ['lint:pitfall'], checks: [], smoke: ['pitfallcheck'] },
  attract: { dirs: [], anyAttract: true, lint: ['lint:attract'], checks: [['attractcheck', true]], smoke: [] },
  // #3102: game dirs own the watch/pad-zone contract. watchphonecheck pins the
  // attract-cluster geometry (`bottom: '24%'`, z-stack, pill anchors) from source,
  // but only lived under `core` — so #3098 (a SuperMario-only diff moving the
  // attract cluster into the pad zone) passed `static` and the regression reached
  // main, surfacing on an unrelated PR. Any src/games/** change now selects this
  // scope; the check is Node-only ~1 s, so every game PR can afford it.
  watchui: { dirs: [], anyGames: true, lint: [], checks: ['watchphonecheck'], smoke: [] },
  comet: { dirs: ['src/games/CometDrift'], lint: ['lint:comet'], checks: ['cometcheck'], smoke: [] },
  // #1502: Rogue dodged its gate since the batch-14 port — the dir was
  // unowned (escalate-to-all ran every OTHER suite but never roguecheck).
  // #8091 audit: roguecheck carries no mutant suite (README mutants are
  // hand-proofs); the [alias, true] flag only ever ran plain.
  rogue: { dirs: ['src/games/Rogue'], lint: ['lint:rogue'], checks: ['roguecheck'], smoke: [] },
  // #8091 audit: rallycheck carries no mutant suite -- rallylinkcheck's do
  // (it parses --mutate); only rallycheck demoted.
  rally: { dirs: ['src/games/RallyCoDriver'], lint: [], checks: ['rallycheck', ['rallylinkcheck', true]], smoke: [] },
  // #3103: PINBALL joins the table. pinballcheck is plain Node (zero DOM,
  // literal expectations), so it runs in the browser-free static job too.
  pinball: { dirs: ['src/games/Pinball'], lint: [], checks: ['pinballcheck', 'pinballdigitscheck'], smoke: [] },
  // #3104: TIDAL RUSH — jet-ski slalom on the forge ocean. tidalcheck is
  // plain Node (the sim is pure); it pins the CPU↔GLSL shared-sea table too.
  tidal: { dirs: ['src/games/TidalRush'], lint: [], checks: ['tidalcheck'], smoke: [] },
  // STOMPTOWN (#3094): pure-seeded city-breaker; Node-only rules gate, no browser.
  stomp: { dirs: ['src/games/Stomptown'], lint: [], checks: ['stompcheck', ['stompcheck', true]], smoke: [] },
  // SKYWARD (#3105): pure-seeded flight school; the rules gate is Node-only (the
  // three.js shell has its own browser lane-run, skywardplay).
  skyward: { dirs: ['src/games/Skyward'], lint: [], checks: ['skywardcheck', ['skywardcheck', true]], smoke: [] },
  // HEXWARDENS (#6167): pure-seeded turn-based hex tactics; the rules gate is
  // Node-only (the sim is pure, no DOM). No mutant leg: FORGE.md step 5 — no
  // mutant suite for a new game; the 57 pins are the gate (can-fail proven by
  // hand-mutation, README "Checks").
  hex: { dirs: ['src/games/Hexwardens'], lint: [], checks: ['hexwardenscheck'], smoke: [] },
  // MARBLE RUSH (#3107): pure-seeded sky-shelf marble roller; the rules gate is
  // Node-only (the three.js shell gets its browser drive on the lane:
  // `npm run rollercheck -- --browser`, harness §8).
  // (key `marbleRush` — the plain `marble` key above is the 2D Marble Madness
  // scope, and a duplicate key in this literal silently deletes it: #3161 CI)
  marbleRush: { dirs: ['src/games/MarbleRush'], lint: [], checks: ['rollercheck', ['rollercheck', true]], smoke: [] },
  // GRIND CITY (#3106): pure-seeded skate park. grindcheck is plain Node — the
  // sim is pure and the planner bot is the winnability witness (it must make
  // every goal inside the clock), so the gate needs no browser; gcdrive.mjs is
  // the browser leg and runs on the lane.
  // railmanualcheck (#10530) — the rail's manual-out verb: pure Node on the
  // same frozen v4 rail stream grindcheck's rail arm rides; fail-proven by
  // hand (the && input.down gate removed → the regression row reddens).
  // grindposedriveab (#4327) — the pop-vs-ease A/B leg at CI shape. Still
  // DIAGNOSTIC: the calibration dispatches have not produced a green clause
  // pass, and the runtime pop knob snaps only the wind-channel composition,
  // not the #4315 clip crossfade that dominates the pixels (see #4327).
  // edgecheck (#10936) — the boundary corner's cabinet-side honesty: pin hold +
  // tell chip + park-box lens, browser leg (dev server), so it rides smoke like
  // rtypecheck; can-fail proven by hand (chip threshold + box broken → 3/5).
  // scorecheck (#10960) — the opening's scoring economy: the trench counts only
  // when the player threw the board over it (the drop-away launch is "terrain,
  // not a player", airTrick.launch), so a no-input coast pays nothing and
  // clears no goal; a thrown ollie / named trick still pays. Plain Node — can-
  // fail proven by hand (the && gapThrown gate removed → the coast rows redden
  // at the old +6100).
  // grindlobbyfit (#12205) — the lobby-fits-its-screen DOM gate: the 1280×720
  // attract column sits inside the viewport (title unclipped, message clear of
  // the footer band, grid 4-up h-10), landscape tier guarded at 900×480.
  // Browser leg (dev server), so it rides smoke like edgecheck; advisory.
  skate: { dirs: ['src/games/GrindCity'], lint: [], checks: ['grindcheck', ['grindcheck', true], 'grinddeathloop', 'scorecheck', 'railmanualcheck', 'grindcamcheck', 'gcwearcheck', ['gcwearcheck', true]], smoke: ['grindposedrive', 'edgecheck', 'grindlobbyfit'] },
  // SKYHOOK SALVAGE (#6166): cargo airship over the storm sea; the sim is pure
  // and the survey loop is its own witness, so skyhookcheck is Node-only —
  // 29 tests pin the field brake, the survey earn, the storm ladder and
  // determinism, plus four mutants on the nightly.
  skyhook: { dirs: ['src/games/SkyhookSalvage'], lint: [], checks: ['skyhookcheck', ['skyhookcheck', true]], smoke: [] },
  // WHIP & CANDLE (#7415): the Vigil hall — pure sim, candle, heart, one
  // bonewright. whipcandlecheck is Node-only (21 audits incl. the sensitivity
  // mutant that proves it can fail), so static carries no browser leg.
  whipcandle: { dirs: ['src/games/WhipAndCandle'], lint: ['lint:whipcandle'], checks: [['whipcandlecheck', true]], smoke: [] },
  // #7197: public/demos/ is the phone front door (#1258) and dvhcheck scans
  // every demo page for the raw large-viewport form. It had no scope key, so
  // a demo-only diff classified docs → keys=[] → dvhcheck never faced the PR
  // (#5463 shipped `height:100vh` with no dvh sibling; nightly caught it and
  // froze main, #7192). Browser-free Node check — it rides static on every
  // demo change; core-path changes fan out to ALL(), which carries this key.
  demos: { dirs: ['public/demos'], lint: [], checks: ['dvhcheck'], smoke: [] },
  // THE ERA HOP (#7422): 360° toroidal arena; the era flight laws are
  // contracts. erahopcheck is plain Node (the sim is pure, the bot is the win
  // witness), so static carries no browser leg. No mutant leg: the new-game
  // rule — can-fail proven by hand-mutation (README "Checks").
  erahop: { dirs: ['src/games/EraHop'], lint: ['lint:erahop'], checks: ['erahopcheck'], smoke: [] },
  // THE AUTOBATTLE (#7427): the Archon-style duel; the knight-jump bijection,
  // the snap and the momentum clash contract are the laws. autobattlecheck is
  // plain Node (the sim spends no randomness — seed + pads own every byte, the
  // bot is the win witness), so static carries no browser leg. No mutant leg:
  // the new-game rule — can-fail proven by hand-mutation (README "Checks").
  autobattle: { dirs: ['src/games/Autobattle'], lint: ['lint:autobattle'], checks: ['autobattlecheck'], smoke: [] },
  // #9864: TIDEBELL — maps, tide rules, replay, save and full playthroughs, Node only.
  tidebell: { dirs: ['src/games/Tidebell'], lint: [], checks: ['tidebellcheck'], smoke: [] },
  inklet: { dirs: ['src/games/Inklet'], lint: [], checks: ['inkletcheck'], smoke: [] },
  // R-TYPE (#8029): the S1 readiness gate rides the browser tier — the sim core
  // is plain Node, but rtypecheck's leg needs the dev server, so it rides smoke
  // like pitfall. Promoted out of MANUAL_CHECKS after #8017 proved the leg
  // deterministic (320/320, ~8 min); its invisibility is why a deterministic red
  // survived on main across two sessions. Rule 5a: the first nightly on the
  // promotion branch is the CI-Chrome calibration.
  rtype: { dirs: ['src/games/RType'], lint: [], checks: [], smoke: ['rtypecheck'] },
  // #8091: DOUBLE DRAGON -- the ~45-mutant suite only ever met a lane's
  // terminal: ddragoncheck parsed '--mutant' where the table speaks
  // '--mutate', so no wiring could ever plant anything (and none existed --
  // it sat in MANUAL_CHECKS). The mutant block is Node-only (zero browser
  // references), so it rides the browser-free nightly; ~12 min, over the
  // ~2-min PR-leg budget, so NOT in PR_MUTATES. Promotion per #1575: the
  // file leaves MANUAL_CHECKS in this same commit. The plain browser leg
  // stays lane-advisory (npm run ddragoncheck) -- static has no dev server.
  ddragon: { dirs: ['src/games/DoubleDragon'], lint: [], checks: [['ddragoncheck', true]], smoke: [] },
};

// #6193 part 1: the mutant legs a PR can afford. A game PR already pays its
// scope's lints + checks in `static`; the legs below ALSO measure under the
// ~2-minute runner budget, so ci.yml's static job re-proves them on the PR
// itself — #6191's art.js mutants only surfaced at the nightly, after the
// change had merged, and the forge froze on a red main. Now the break reds
// the PR.
//
// Timing sweep 2026-12-14 (every mutant leg in the table, run on a lane box
// shared with other lanes — an upper bound; the GH runner is slower per
// core). Marking line, deliberately conservative: green + <= 40 s here,
// which is <= ~100 s on the runner — under the issue's ~2-minute budget with
// room for variance. Nightly-only, measured (the issue's "say so"):
// grindcheck / gauntletcheck / joustcheck / goldentracecheck / smashcheck /
// pacmancheck / froggercheck / stompcheck — >= 75 s (capped, true time
// unknown); tetrischeck 72 s, skywardcheck 67 s, dugcheck 64 s, mystcheck
// 60 s, attractcheck 45 s, bobcheck 42 s — over the line. The platform legs
// (muteguardcheck 2.2 s, keycheck 9.0 s) stay nightly too: the issue asks for
// touched GAMES' legs, and muteguardcheck's unmutated audit already gates
// every PR (#1808). Promote a leg here when a sweep shows room under the
// budget — the selftest below keeps the table honest meanwhile.
// #8091 audit removed the firecrew/rogue/rallycheck legs: those scripts carry
// no mutant suite (the wired legs only ever ran plain -- FireCrew's mutants
// ride attractcheck --mutate; the rest are hand-proofs per README). Promote a
// leg here only when the SCRIPT parses --mutate; run-checks --selftest now
// guards exactly that.
// Keyed by scope key; ciscope --selftest pins every entry to a real
// [alias, true] leg of the named scope, so it cannot rot.
export const PR_MUTATES = {
  lode: ['lodecheck'],
  archery: ['archerycheck'],
  dog: ['dogfightcheck'],
  sweep: ['sweepcheck'],
  paper: ['papercheck'],
  tendeep: ['tendeepcheck'],
  hunter: ['huntercheck'],
  excite: ['excitecheck'],
  qbert: ['qbertcheck'],
  gauntlet: ['replaycheck'],
  tempest: ['tempestcheck'],
  outrun: ['outruncheck'],
  lander: ['landercheck'],
  pong: ['pongcheck'],
  rally: ['rallylinkcheck'],
  marbleRush: ['rollercheck'],
  skyhook: ['skyhookcheck'],
  lem: ['recmethods'],
  bob: ['recmethods'],
};

// The PR-eligible mutant aliases for a set of scope keys — 'all' (the
// fan-out classify() uses for shared code) takes every table leg. Deduped,
// table order. ci.yml's static job loops this list.
export function prMutatesFor(keys) {
  const out = [];
  const add = (list) => { for (const a of list ?? []) if (!out.includes(a)) out.push(a); };
  if ((keys ?? []).includes('all')) { for (const list of Object.values(PR_MUTATES)) add(list); return out; }
  for (const k of keys ?? []) add(PR_MUTATES[k]);
  return out;
}

// #1575: the explicit manual park. A check script that joins scripts/ with a
// package.json alias must face its own audit — ciscope --selftest fails if an
// aliased scripts/*check.mjs is in NEITHER a scope above (some scope's
// lint/checks/smoke) NOR this list. ws3check sat un-audited since 2ee8b35
// exactly because neither table knew about it (#1387's hole). Parking here is
// the honest way to say "I run this by hand, CI does not"; promote a check by
// moving its file into a scope's `checks` and OUT of this list — a stale
// entry (scoped check still listed, or listed file without an alias) also
// reds the selftest, so the park can never rot silently.
export const MANUAL_CHECKS = [
  "scripts/adventurecheck.mjs",
  "scripts/asteroidscheck.mjs",
  "scripts/audcheck.mjs",
  "scripts/auroracheck.mjs",
  "scripts/autopilotcheck.mjs",
  // #6173: BALLOON DAWN — browser-driven demo gate (needs the dev server);
  // advisory from the lane: npm run ballooncheck.
  "scripts/ballooncheck.mjs",
  "scripts/blackholecheck.mjs",
  "scripts/blobcheck.mjs",
  // #9943: SUPER MARIO BROS 1-4 finale — browser-driven boss regression
  // (needs the dev server); advisory from the lane: npm run bowsercheck.
  "scripts/bowsercheck.mjs",
  // #2770: BRITANNIA readiness gate — browser-driven (route-throttles the map
  // fetch); advisory from the lane: npm run britannreadycheck.
  "scripts/britanniareadycheck.mjs",
  "scripts/bombcheck.mjs",
  // #3763: BONSAI — browser-driven demo gate (needs the dev server);
  // advisory from the lane: npm run bonsaicheck.
  "scripts/bonsaicheck.mjs",
  "scripts/boredomcheck.mjs",
  "scripts/cachecheck.mjs",
  "scripts/campfirecheck.mjs",
  "scripts/carpetcheck.mjs",
  "scripts/chromeguardcheck.mjs",
  // #1622: needs playwright's bundled headless shell installed — CI runners
  // get system Chrome only, so the ladder's shell fallback can't be proven there.
  "scripts/chromesmokecheck.mjs",
  "scripts/citywalkcheck.mjs",
  // #5278: INKSTADT — browser-driven demo gate (Chrome via CDP over file://,
  // no dev server); advisory from the lane: npm run citywalkflashcheck.
  "scripts/citywalkflashcheck.mjs",
  // CITY SKETCH (#5446) — browser-driven WebGL2 demo gate (needs Chrome;
  // no dev server); advisory from the lane: npm run citysketchcheck.
  "scripts/citysketchcheck.mjs",
  // CITY SKETCH (#5445) — browser-driven demo gate (Chrome over CDP; needs
  // the dev server); advisory from the lane: npm run citysketchqwen4check.
  "scripts/citysketchqwen4check.mjs",
  // CITY SKETCH · WEBGL2 (#5676) — browser-driven WebGL2 demo gate (needs
  // the dev server); advisory from the lane: npm run citysketchwebglcheck.
  "scripts/citysketchwebglcheck.mjs",
  // CHRISTMAS FIRE (#5885) — browser-driven hearth-scene demo gate (Chrome
  // via CDP over file://, no dev server); advisory from the lane: npm run xmas-firecheck.
  "scripts/xmas-firecheck.mjs",
  // #5276: INKLING CITY WALK — browser-driven demo gate (Chrome over file://,
  // no dev server); advisory from the lane: npm run citywalkinlingcheck.
  "scripts/citywalkinlingcheck.mjs",
  "scripts/civcheck.mjs",
  // #7781: the critic step's proof — section C needs the local oMLX judge +
  // the #7554 frames, sections A/B run anywhere; advisory from the critic
  // seat: npm run criticcheck. Promote to CORE.checks once it has proven
  // itself on the Studios (the park comment above is the promotion law).
  "scripts/criticcheck.mjs",
  // #8347: the critic key-leak gate — Node builtins only, dead-port fetch,
  // no install or dev server; advisory from the lane: npm run critickeycheck.
  "scripts/critickeycheck.mjs",
  "scripts/cometdrifthdcheck.mjs",
  // #7660: COMET DRIFT HD cup-mode gate (browser-driven; needs the dev
  // server); advisory from the lane: npm run cometdrifthdcupcheck.
  "scripts/cometdrifthdcupcheck.mjs",
  // #7636: COMET DRIFT HD end-screen gate (browser-driven; needs the dev
  // server); advisory from the lane: npm run cometdrifthdendcheck.
  "scripts/cometdrifthdendcheck.mjs",
  // #8227: COMET DRIFT HD dusk-legibility gate (browser-driven; needs the dev
  // server); advisory from the lane: npm run cometdrifthdlegcheck.
  "scripts/cometdrifthdlegcheck.mjs",
  // #11630: COMET DRIFT HD defend-tell gate (browser-driven; needs the dev
  // server); advisory from the lane: npm run cometdrifthddefendcheck.
  "scripts/cometdrifthddefendcheck.mjs",
  "scripts/cometdrifthdphonecheck.mjs",
  "scripts/cometdrifthdsandcheck.mjs",
  "scripts/cometdrifthdscenerycheck.mjs",
  // #8986 item 4: COMET DRIFT HD rival pack identity — Node-only motif /
  // clearance / legibility gate for the rear glyph boards; advisory from the
  // lane: npm run cometdrifthdpackcheck.
  "scripts/cometdrifthdpackcheck.mjs",
  "scripts/contractcheck.mjs",
  // #2779: CONTRA S1 readiness gate — browser-driven (needs the dev server);
  // advisory from the lane: npm run contracheck.
  "scripts/contracheck.mjs",
  // #8091: ddragoncheck left this park -- the ddragon scope runs its mutant
  // leg nightly now (the block is Node-only). The plain browser leg stays
  // lane-advisory: npm run ddragoncheck.
  // #8029: rtypecheck left this list — it owns the `rtype` scope's smoke now.
  "scripts/creditscheck.mjs",
  // ORIZURU — browser-driven demo gate (needs the dev server);
  // advisory from the lane: npm run cranescheck.
  "scripts/cranescheck.mjs",
  "scripts/deepglasscheck.mjs",
  "scripts/defendercheck.mjs",
  "scripts/defusecheck.mjs",
  // #13145: the model-seat witness — Node-only, lane-advisory beside
  // defusecheck: npm run bombdefuseseatcheck.
  "scripts/bombdefuseseatcheck.mjs",
  "scripts/defuselinkcheck.mjs",
  "scripts/doscheck.mjs",
  "scripts/emberwoodcheck.mjs",
  "scripts/evocheck.mjs",
  "scripts/filmstripcheck.mjs",
  "scripts/floorbosscheck.mjs",
  // #11812 scout r1: the phone rail gate — browser-driven (Chrome via CDP over
  // the dev server); advisory from the lane: npm run floorbossrailcheck.
  "scripts/floorbossrailcheck.mjs",
  // #3650: FIREFLY MEADOW — browser-driven demo gate (Chrome via CDP over
  // file://, no dev server); advisory from the lane: npm run fireflymeadowcheck.
  "scripts/fireflymeadowcheck.mjs",
  "scripts/foxgeminicheck.mjs",
  // #2261: RENARD — browser-driven demo gate like foxgeminicheck (needs the
  // dev server); advisory from the lane: npm run foxcheck.
  "scripts/foxcheck.mjs",
  "scripts/fpscheck.mjs",
  // #2182: FURLONG — browser-driven like the other demo gates (needs the dev
  // server); advisory from the lane: npm run furlongcheck.
  "scripts/furlongcheck.mjs",
  "scripts/gardencheck.mjs",
  // #9542: GRIND CITY — the career-ledger DOM-UI gate (browser-driven; needs
  // the dev server): the stats screen's counters hold to sim.stats off the
  // live DOM; advisory from the lane: npm run gcstatscheck.
  "scripts/gcstatscheck.mjs",
  // #5417: GOSSAMER — browser-driven demo gate (Chrome via CDP over file://,
  // no dev server); advisory from the lane: npm run gossamercheck.
  "scripts/gossamercheck.mjs",
  "scripts/gravelcheck.mjs",
  // #7780: GRIND CITY — the baseline determinism gate (browser-driven; needs
  // the dev server, two full sessions); advisory from the lane:
  // npm run grindbaselinecheck.
  "scripts/grindbaselinecheck.mjs",
  // #7402: GRIND CITY — the cold-load attract lighting gate (browser-driven;
  // needs the dev server); advisory from the lane: npm run grindcoldcheck.
  "scripts/grindcoldcheck.mjs",
  // #9113: GRIND CITY — the carve-mist gate (browser-driven; needs the dev
  // server): the spray pool's trail wears a named hue on the page, never a
  // clamped white chip row; advisory from the lane: npm run grindmistcheck.
  "scripts/grindmistcheck.mjs",
  // #8364: GRIND CITY — the phone-controls DOM-UI gate (browser-driven; needs
  // the dev server): the pad faces and coach chips really read at phone size
  // off the live DOM; advisory from the lane: npm run grindphonecheck.
  "scripts/grindphonecheck.mjs",
  // #7950: GRIND CITY — the world-rate gate (browser-driven; needs the dev
  // server): a burning SPECIAL must never slow the world under 90 % of real
  // time; advisory from the lane: npm run grindratecheck.
  "scripts/grindratecheck.mjs",
  // #11578: GRIND CITY's contract truth — browser-driven (needs the dev
  // server; static has none); advisory from the lane: npm run grindrestcheck.
  "scripts/grindrestcheck.mjs",
  // #2147: STRIDELINE — browser-driven like the other demo gates (needs the
  // dev server); advisory from the lane: npm run horsecheck.
  "scripts/homebodyqueuecheck.mjs",
  "scripts/horsecheck.mjs",
  "scripts/horsegeminicheck.mjs",
  "scripts/horsegeminihdcheck.mjs",
  // INK IN WATER (Qwen4, #6174) — browser-driven demo gate (needs the dev
  // server); advisory from the lane: npm run inkwaterqwen4check.
  // #12224: INKLET portrait-furniture audit — browser-driven (the strips are
  // DOM, the gate needs the dev server), so it is lane-advisory here per
  // #6173: npm run inkletportraitcheck. Promotion to the nightly browser tier
  // (a scope's smoke list) is the follow-up once one CI run has been observed
  // — rule 5a demands that pass BEFORE a new nightly gate merges, and ci.yml's
  // smoke job hardcodes its browser steps, so a smoke entry only ever rides
  // the nightly: calibrate first, promote after.
  "scripts/inkletportraitcheck.mjs",
  "scripts/inkwaterqwen4check.mjs",
  "scripts/invaderscheck.mjs",
  "scripts/ironringcheck.mjs",
  "scripts/juicecheck.mjs",
  // kongcheck: the b27 DonkeyKong harness — seeded sim sweep + mutants, run by hand
  // (browser-free, but the lane cadence keeps it out of the static scope).
  "scripts/kongcheck.mjs",
  // #3603: KOI POND — browser-driven demo gate (Chrome via CDP over file://,
  // no dev server); advisory from the lane: npm run koicheck.
  "scripts/koicheck.mjs",
  // NISHIKIGOI (koi-neon.html) — guest Gemini 4 Neon browser-driven demo gate;
  // advisory from the lane: npm run koineoncheck.
  "scripts/koineoncheck.mjs",
  "scripts/landerreplaycheck.mjs",
  "scripts/learnedwalkcheck.mjs",
  "scripts/levelcheck.mjs",
  "scripts/lobbycheck.mjs",
  "scripts/mariocheck.mjs",
  "scripts/missilecmdcheck.mjs",
  "scripts/modelindexcheck.mjs",
  "scripts/mountainscheck.mjs",
  // #4854: MURMURATION — browser-driven demo gate (Chrome via CDP over
  // file://, no dev server); advisory from the lane: npm run murmurationcheck.
  "scripts/murmurationcheck.mjs",
  // #13408: MYST iron-safe dials — browser-driven click gate (needs the dev
  // server); advisory from the lane: DEV_PORT=<p> npm run mystdialcheck.
  "scripts/mystdialcheck.mjs",
  // #10159: MYST phone tap targets — browser-driven pick gate (needs the dev
  // server); advisory from the lane: DEV_PORT=<p> npm run mysttapcheck.
  "scripts/mysttapcheck.mjs",
  "scripts/mystviewcheck.mjs",
  "scripts/neonraincheck.mjs",
  // NIGHT MARKET — browser-driven demo gate (needs the dev server);
  // advisory from the lane: npm run nightmarketcheck.
  "scripts/nightmarketcheck.mjs",
  "scripts/oceancheck.mjs",
  // #6176: SELF-FOLDING ORIGAMI — browser-driven demo gate (Chrome via CDP over
  // file://, no dev server); advisory from the lane: npm run origamiqwen4check.
  "scripts/origamiqwen4check.mjs",
  // #6172: SELF-FOLDING ORIGAMI (inkling) — browser-driven demo gate (Chrome via
  // CDP over file://, no dev server); advisory from the lane: npm run origami-inklingcheck.
  "scripts/origami-inklingcheck.mjs",
  // #3647: ORRERY — browser-driven demo gate (Chrome via CDP over file://,
  // no dev server); advisory from the lane: npm run orrerycheck.
  "scripts/orrerycheck.mjs",
  // #4968: PELICAN ON THE BOARDWALK — browser-driven demo gate (Chrome via
  // CDP over file://, no dev server); advisory from the lane: npm run pelicanboardwalkcheck.
  "scripts/pelicanboardwalkcheck.mjs",
  // #9111: PLANET EXPLORER (Qwen4 edition) — browser-driven demo gate (Chrome
  // over file://, no dev server); advisory from the lane: npm run planetqwen4check.
  "scripts/planetqwen4check.mjs",
  // #9110: Planet Explorer needs a running arcade dev server and WebGL 2.
  "scripts/planetcheck.mjs",
  // #9865: DEEP TIME (Opus 5.6 build) — model laws in Node plus browser legs over
  // file:// (no dev server); advisory from the lane: npm run deeptimecheck.
  "scripts/deeptimecheck.mjs",
  // #3648: SNOW GLOBE — browser-driven demo gate (Chrome via CDP over file://,
  // no dev server); advisory from the lane: npm run snowglobecheck.
  "scripts/snowglobecheck.mjs",
  // #6171: SNOW VIADUCT — browser-driven demo gate (Chrome via CDP over file://,
  // no dev server); advisory from the lane: npm run snowviaductcheck.
  "scripts/snowviaductcheck.mjs",
  // #6175: SNOW VIADUCT (Qwen4 model trial) — browser-driven demo gate (needs
  // the dev server); advisory from the lane: npm run snowviaductqwen4check.
  "scripts/snowviaductqwen4check.mjs",
  // #5886: CHRISTMAS PRESENTS — browser-driven demo gate (Chrome via CDP over
  // file://, no dev server); advisory from the lane: npm run xmaspresentscheck.
  "scripts/xmaspresentscheck.mjs",
  // #5887: CHRISTMAS TREATS — browser-driven demo gate (Chrome via CDP over
  // file://, no dev server); advisory from the lane: npm run xmastreatscheck.
  "scripts/xmastreatscheck.mjs",
  // #3939: the portrait fit gate — browser-driven Chromium AND WebKit against
  // the dev server (WebKit never installs on CI); advisory from the lane: npm run padfitcheck.
  "scripts/padfitcheck.mjs",
  "scripts/padlinkcheck.mjs",
  // #1712: the human-dataset gate — relaysim round-trip of scripted takes,
  // split purity, verbatim audio and determinism; --mutant proves the split
  // line is load-bearing. Pure Node, deterministic, lane-driven
  // (npm run plaicraft:datasetcheck).
  "scripts/plaicraft-datasetcheck.mjs",
  // #1625: the Plaicraft gate regenerates 20 recorded runs and rolls the
  // trained seat — ~40 s per pass; advisory-only, driven from the lane
  // (npm run plaicraftcheck). Deterministic: same commit, same numbers.
  "scripts/plaicraftcheck.mjs",
  "scripts/platecheck.mjs",
  "scripts/peoplecheck.mjs",
  "scripts/physicswalkcheck.mjs",
  "scripts/pickcheck.mjs",
  "scripts/plantcheck.mjs",
  // #8212: PRINCE OF PERSIA EX — the throne room's dressing law (Node-only,
  // recording stub ctx); advisory from the lane: npm run popexdressingcheck.
  "scripts/popexdressingcheck.mjs",
  "scripts/pwacheck.mjs",
  "scripts/reefcheck.mjs",
  // #1711: consent + session-store gate; pure Node with a loopback stub store,
  // driven from the lane (npm run recordcheck), deterministic.
  // #5160: browser-driven shell-geometry gate (needs the dev server + a real
  // page to measure SideRails/--rail-w against); advisory from the lane:
  // npm run railcheck.
  "scripts/railcheck.mjs",
  "scripts/recordcheck.mjs",
  // #1711 S5: runs the PRODUCTION worker.js in Node (cfworkers shim + faithful
  // R2 mock) and grades the store's HTTP surface; --mutate strips the consent
  // door from worker.js SOURCE. Pure Node, deterministic, lane-driven.
  "scripts/relaycheck.mjs",
  "scripts/roomcheck.mjs",
  "scripts/shelfcheck.mjs",
  "scripts/shorecheck.mjs",
  // #6081: SIMCITY-MIN flood waters — browser-driven pixel gate (needs the
  // dev server); advisory from the lane: npm run simcityfloodcheck.
  "scripts/simcityfloodcheck.mjs",
  // #6211: SIMCITY-MIN save/restore — the DEV hook's snapshot round-trips the
  // pure-data city; advisory from the lane: npm run simcitysnapcheck.
  "scripts/simcitysnapcheck.mjs",
  "scripts/slotcheck.mjs",
  // #10428: SMC 1-2's end gap — browser-driven proof (needs the dev server):
  // the island's red guardian turns at its ledges and a rider is carried on
  // the lift through the wrap jump; advisory from the lane: npm run smccheck.
  "scripts/smccheck.mjs",
  // #8338: the champion replay's proof — leg A is the pure machine (runs
  // anywhere, no store/network/Chrome), leg B the CLI end to end through the
  // mock judge (SKIPs without Chrome, criticcheck's precedent), leg C the
  // live store read-only; advisory from the lane: npm run squadchampioncheck.
  // Promote to CORE.checks once it has proven itself on the Studios.
  "scripts/squadchampioncheck.mjs",
  // #3076: STARRY NIGHT — browser-driven demo gate (Chrome via CDP over file://,
  // no dev server); advisory from the lane: npm run starrynightcheck.
  "scripts/starrynightcheck.mjs",
  "scripts/soscheck.mjs",
  "scripts/soslinkcheck.mjs",
  "scripts/ssxmodelcheck.mjs",
  "scripts/ssxmountaincheck.mjs",
  "scripts/ssxterraincheck.mjs",
  // #7238: the floating stick must anchor in the pad bar's bottom band on
  // phone viewports (needs the dev server + CDP touch); advisory from the
  // lane: npm run stickzonecheck.
  "scripts/stickzonecheck.mjs",
  "scripts/stickwalkcheck.mjs",
  "scripts/stormcheck.mjs",
  "scripts/textfitcheck.mjs",
  // #9267: TIDAL RUSH — the bay picker's way back (finish-card BACK TO BAY
  // button + ESC/`, pause sheet CONTINUE / QUIT TO BAY; browser-driven,
  // needs the dev server); advisory from the lane: npm run tidalbaycheck.
  "scripts/tidalbaycheck.mjs",
  // #12432: TIDAL RUSH — the chase-cam framing law (sight ray eye→hull-top
  // clears the sea at cruise; browser-driven, needs the dev server);
  // advisory from the lane: npm run tidalcamcheck.
  "scripts/tidalcamcheck.mjs",
  // #9346: TIDAL RUSH — the couch-split seam audit (centre band + countdown
  // ride the left eye in the split; browser-driven, needs the dev server);
  // advisory from the lane: npm run tidalcouchcheck.
  "scripts/tidalcouchcheck.mjs",
  // #6792 item 3: TIDAL RUSH trick-cue legibility at 420×800 ?lite=1 (browser-
  // driven, needs the dev server); advisory from the lane: npm run tidalcuecheck.
  "scripts/tidalcuecheck.mjs",
  // #13491: TIDAL RUSH — the GO-window lift (the start pack sinks to the
  // bottom sliver on phone aspects at GO while the hero stays composed;
  // browser-driven, needs the dev server); advisory from the lane:
  // npm run tidalgocheck.
  "scripts/tidalgocheck.mjs",
  // #6777: TIDAL RUSH — the DEFAULT touch pad's wire (Chrome via CDP touch,
  // needs the dev server); advisory from the lane: npm run tidalpadcheck.
  "scripts/tidalpadcheck.mjs",
  // #10755: TIDAL RUSH — the phone-landscape chrome audit (the AIR hint box
  // meets no lifted stack chrome on short viewports; browser-driven, needs
  // the dev server); advisory from the lane: npm run tidalphonecheck.
  "scripts/tidalphonecheck.mjs",
  // #6792: TIDAL RUSH — BAY SERIES attract chips on real touch (Chrome via
  // CDP touch, needs the dev server); advisory: npm run tidalseriescheck.
  "scripts/tidalseriescheck.mjs",
  // #9375: TIDAL RUSH — the TT record streak (browser-driven, needs the dev
  // server; proven playlegs brain, real keys); advisory from the lane:
  // npm run tidalstreakcheck.
  "scripts/tidalstreakcheck.mjs",
  // #3645: TIDE POOL — browser-driven demo gate (Chrome via CDP over file://,
  // no dev server); advisory from the lane: npm run tidepoolcheck.
  "scripts/tidepoolcheck.mjs",
  // #4855: TIDE POOL (Qwen4 plate) — browser-driven demo gate (Chrome via CDP
  // over file://, no dev server); advisory from the lane: npm run tidepoolqwen4check.
  "scripts/tidepoolqwen4check.mjs",
  // #3646: LANTERN RIVER — browser-driven demo gate (Chrome via CDP over
  // file://, no dev server); advisory from the lane: npm run lanternrivercheck.
  "scripts/lanternrivercheck.mjs",
  "scripts/tidycheck.mjs",
  "scripts/tmdlinkcheck.mjs",
  // #12100 gap 1: the death moment moves — drawBoom's columns rise, shear and
  // shed debris deterministically, and the boom event arms the shake. Pure
  // Node (recording context), no dev server.
  "scripts/tmdboomcheck.mjs",
  // #2287: phone-viewport drive — needs the dev server + a touch-capable
  // Chrome page, so it runs on the lanes' boxes, not on CI runners
  // (same park as cometdrifthdphonecheck; run it via `npm run tmdphonecheck`).
  "scripts/tmdphonecheck.mjs",
  // #12071: the event→voice contract net (every pushed {k:...} has an
  // audio.js voice; every direct sfx.X call names a real key). Pure Node,
  // but TALK ME DOWN has no scope in SCOPES — it parks with the title's
  // manual family like tmdlinkcheck above; promote by giving TMD a scope
  // and moving this file into its `checks`.
  "scripts/tmdvoicecheck.mjs",
  "scripts/touchselectcheck.mjs",
  "scripts/viperpitcheck.mjs",
  "scripts/voicecheck.mjs",
  "scripts/voicecmdcheck.mjs",
  "scripts/volcanocheck.mjs",
  // #4955: WATCH MOVEMENT (3D) — browser-driven demo gate (Chrome via CDP over
  // file://, no dev server); advisory from the lane: npm run watchmovementcheck.
  "scripts/watchmovementcheck.mjs",
  // #5884: SANTA'S NIGHT — browser-driven demo gate like the other demo
  // gates (Chrome via CDP over file://, no dev server); advisory from the
  // lane: npm run xmas-santacheck.
  "scripts/xmas-santacheck.mjs",
  "scripts/ws2check.mjs",
  "scripts/ws3check.mjs",
  "scripts/zorkuicheck.mjs",
];

// #887: code that EVERY game page loads. A PR touching any of it pays the
// nightly play-smoke set on the PR itself (ci.yml's `prsmokes` job, advisory),
// so an off-prod break like #868's relay-CORS console.error is seen before
// merge, not in the next morning's freeze. Deliberately NOT CORE.paths:
// the lockfile and workflow files fan out the static gates but a game page
// doesn't load them — game-only PRs keep paying nothing extra.
export const SHARED = [
  'src/components/', 'src/utils/', 'src/pages/', 'src/config/',
  'src/App.jsx', 'src/main.jsx', 'index.html', 'vite.config.js',
  'public/sw.js', 'relay/', 'scripts/lib/',
];

// #1387: scripts/** is docs to isDocs() below (#601), but ~25 harness checks
// pin the RAW TEXT of script files (`read('scripts/telemetry.sh')` & friends).
// A scripts-only PR therefore ran only ciscope --selftest while the checks
// those edits can stale never faced it (#1299 stale-broke the #1269 pin and
// red-shitted main for ~24 h). Fix: derive the pin map from the checks
// themselves — scan every CI-run check script for file-path literals it reads,
// and map each target to the scope keys that execute the reading check (and a
// check script to the scopes that run IT, so editing a check faces its gates).
// Derived, not hand-kept: the list can never go stale itself.
const HERE = dirname(fileURLToPath(import.meta.url));

// package.json -> Map<'scripts/x.mjs', Set<alias>> of scripts CI can invoke.
export function aliasFiles() {
  const pkg = JSON.parse(readFileSync(join(HERE, '..', 'package.json'), 'utf8'));
  const out = new Map();
  for (const [alias, cmd] of Object.entries(pkg.scripts)) {
    for (const m of cmd.matchAll(/node\s+(?:--\S+\s+)*(scripts\/[\w./-]+\.mjs)/g)) {
      if (!out.has(m[1])) out.set(m[1], new Set());
      out.get(m[1]).add(alias);
    }
  }
  return out;
}

// Map<'scripts/x.mjs', Set<key>> — which CI scopes run each check script.
export function checkScopes() {
  const byAlias = new Map();
  const add = (key, entries) => {
    for (const e of entries) {
      const a = Array.isArray(e) ? e[0] : e;
      if (!byAlias.has(a)) byAlias.set(a, new Set());
      byAlias.get(a).add(key);
    }
  };
  add('core', [...CORE.lint, ...CORE.checks, ...CORE.smoke]);
  for (const [k, s] of Object.entries(SCOPES)) add(k, [...s.lint, ...s.checks, ...s.smoke]);
  const out = new Map();
  for (const [file, aliases] of aliasFiles()) {
    const keys = new Set();
    for (const a of aliases) for (const k of byAlias.get(a) ?? []) keys.add(k);
    if (keys.size) out.set(file, keys);
  }
  return out;
}

// File-path literals a check source reads: repo-relative ('scripts/x.sh'),
// '../'-relative, bare filenames (the local `read` helpers anchor scripts/),
// and all-literal `join(here|ROOT, ...)` forms. Deliberately literal-only:
// variable paths resolve to fixtures/temp dirs, never to pinned repo text.
const READ_PATHS = [
  /(?:readFileSync|readFile|read)\(\s*['"]((?:scripts|docs|public|relay|src)\/[^'"]+)['"]/g,
  /(?:readFileSync|readFile|read)\(\s*['"](\.\.\/[\w./-]+)['"]/g,
  /(?:readFileSync|readFile|read)\(\s*['"]([\w-]+\.(?:sh|mjs|md|tsv))['"]/g,
  /join\(\s*(ROOT|root|HERE|here)\b((?:\s*,\s*'[^']*')+)\s*\)/g,
];

export function derivePins() {
  const scopes = checkScopes();
  const pins = {};
  const put = (f, keys) => {
    const rel = normalize(f).replace(/^\.\//, '');
    if (!existsSync(join(HERE, '..', rel))) return;  // fixtures/typos: no pin
    (pins[rel] ??= new Set());
    for (const k of keys) pins[rel].add(k);
  };
  for (const [file, keys] of scopes) {
    put(file, keys);                      // a check script faces its own gates
    const src = readFileSync(join(HERE, '..', file), 'utf8');
    for (const re of READ_PATHS) {
      for (const m of src.matchAll(re)) {
        const target = m[2] !== undefined
          ? [m[1].toLowerCase().startsWith('root') ? '' : 'scripts',
             ...m[2].match(/'([^']*)'/g).map((s) => s.slice(1, -1))].filter(Boolean).join('/')
          : (m[1].startsWith('..') ? join('scripts', m[1])
            : (m[1].includes('/') ? m[1] : join('scripts', m[1])));
        const rel = normalize(target);
        if (isDocs(rel) && !scopes.has(rel)) put(rel, keys);  // docs-swallowed only
      }
    }
  }
  return Object.fromEntries(Object.entries(pins).map(([f, k]) => [f, [...k].sort()]));
}

// computed at the bottom of this file: derivePins() consults DOCS/isDocs.
export let PINS = {};

export function touchesShared(files) {
  return files.some((f) => SHARED.some((p) => f === p || f.startsWith(p)));
}

// changed files -> { docs, keys } ; keys is the expanded gate list — 'all'
// fans out to every scope so ci.yml's contains() conditions stay uniform.
export function classify(files) {
  const ALL = () => ['all', 'core', ...Object.keys(SCOPES)];
  const keys = new Set();
  let docs = true;
  for (const f of files) {
    if (isDocs(f)) {
      // #1387: docs-shaped but pinned — some CI check reads this file's raw
      // text, so a change here can stale that pin. Not docs: run its checks.
      const pk = PINS[f];
      if (pk) { docs = false; for (const k of pk) keys.add(k); }
      else continue;
    } else {
      docs = false;
      let hit = false;
      for (const p of CORE.paths) if (f.startsWith(p)) { hit = true; keys.add('core'); break; }
      if (hit) continue;
      if (/^src\/games\/[^/]+\/attract\.js$/.test(f)) keys.add('attract');
      // #3102: any game-dir change faces the phone-watch contract — the pins read
      // src/games/<dir>/index.jsx source, so game code owns whether they hold.
      if (/^src\/games\//.test(f)) keys.add('watchui');
      const ownedDir = (d) => f === d || f.startsWith(d.replace(/\/$/, '') + '/');
      for (const [k, s] of Object.entries(SCOPES)) {
        if (s.dirs.some(ownedDir)) keys.add(k);
      }
      // an unknown game dir must never dodge its gates — escalate.
      if (/^src\/games\//.test(f) && !keys.has('core')) {
        const owned = Object.values(SCOPES).some((s) => s.dirs.some(ownedDir));
        if (!owned) return { docs: false, keys: ALL() };
      }
    }
  }
  if (keys.has('core')) return { docs: false, keys: ALL() };
  return { docs, keys: [...keys] };
}

// #7197: public/demos/ is NOT docs — dvhcheck scans every demo page, and a
// docs classification meant keys=[] so demo-only PRs never faced it (#5463
// shipped a raw 100vh; the first nightly to see it reddened and froze main).
// Demos own the `demos` scope below instead.
const DOCS = [/^docs\//, /\.md$/i, /^scripts\//, /^\.github\/ISSUE_TEMPLATE\//, /^patches\//];
function isDocs(f) {
  if (f.startsWith('.github/workflows/')) return false;
  return DOCS.some((r) => r.test(f));
}

// PINS must exist before classify() runs, but derivePins() needs isDocs —
// initialize here, at module bottom, where both exist. (#1387)
PINS = derivePins();
