import PongGame from '../games/Pong'
import { WATCH_HELP } from '../utils/watch'
import SpaceInvadersGame from '../games/SpaceInvaders'
import PacmanGame from '../games/Pacman'
import AsteroidsGame from '../games/Asteroids'
import DonkeyKongGame from '../games/DonkeyKong'
import CentipedeGame from '../games/Centipede'
import DefenderGame from '../games/Defender'
import PitfallGame from '../games/Pitfall'
import FroggerGame from '../games/Frogger'
import MissileCommandGame from '../games/MissileCommand'
import AdventureGame from '../games/Adventure'
import SuperMarioGame from '../games/SuperMario'
import SuperMarioClassicGame from '../games/SuperMarioClassic'
import IronKeepGame from '../games/IronKeep'
import { ZorkI, ZorkII, ZorkIII } from '../games/Zork'
import KingsQuestGame from '../games/KingsQuest'
import RogueGame from '../games/Rogue'
import Ultima1Game from '../games/Ultima1'
import Ultima2Game from '../games/Ultima2'
import Ultima3Game from '../games/Ultima3'
import Ultima4Game from '../games/Ultima4'
import Ultima5Game from '../games/Ultima5'
import { lazy } from 'react'

// RACCOON HEIST is lazy-loaded, and that is the js-dos lesson applied to a bundle
// instead of a <script>: three.js is ~150 KB gzip and Pong has no business
// downloading it. A `lazy()` route component means Vite emits a separate chunk that
// only fetches when someone actually opens the 3D title.
const RaccoonHeistGame = lazy(() => import('../games/RaccoonHeist'))
// Same lesson, second pupil: BEEZEE is the other three.js title, and Pong is
// still not paying for a 3D engine.
const BeeGame = lazy(() => import('../games/Beezee'))
// Third pupil of the same lesson: Lemmings is 2D canvas but its solver runs in
// the tab for the attract replay, so keep it out of the main chunk too.
const LemmingsGame = lazy(() => import('../games/Lemmings'))
// Boulder Dash too: the planner runs in the tab to drive the attract demo, and
// the caves are a compiled grid, so it earns its own chunk.
const BoulderDashGame = lazy(() => import('../games/BoulderDash'))
// Marble Madness too: the autopilot scripts the attract demo in-tab (a full
// six-race plan run), so it earns its own chunk.
const MarbleMadnessGame = lazy(() => import('../games/MarbleMadness'))
// Pinball: its own chunk — the table engine, table data and look ride together.
const PinballGame = lazy(() => import('../games/Pinball'))
const TidalRushGame = lazy(() => import('../games/TidalRush'))
const SkyhookSalvageGame = lazy(() => import('../games/SkyhookSalvage'))
// Fourth pupil: MARBLE RUSH rides three.js too — its own chunk, Pong stays light.
const MarbleRushGame = lazy(() => import('../games/MarbleRush'))
// Grind City: same lesson — its three.js park mesh, rules sim and the
// autopilot that scripts the attract line ride together in one chunk.
const GrindCityGame = lazy(() => import('../games/GrindCity'))
// Sonar Abyss: same lesson — its planner scripts the attract demo and the
// caves are generated at load, so it keeps its own chunk.
const SonarGame = lazy(() => import('../games/Sonar'))
// MetroidLite: same lesson — the attract demo is the flow machine's own
// proven route, so the planner ships in its chunk.
const MetroidLiteGame = lazy(() => import('../games/MetroidLite'))
// Momentum Runner: the attract demo is the autopilot's own proven route and
// the angle-physics sim is its own chunk, so it lazy-loads like the others.
const MomentumRunnerGame = lazy(() => import('../games/MomentumRunner'))
// Ice Climber Co-op: same lesson — the attract demo is the co-op autopilot's
// own proven three-mountain route, so the planner rides in its chunk.
const IceClimberGame = lazy(() => import('../games/IceClimber'))
// Galaga: same lesson again — the attract demo is the autopilot's own proven
// run, and the path library it shares with the harness rides in its chunk.
const GalagaGame = lazy(() => import('../games/Galaga'))
// TIDEBELL (built by Claude Opus 5.6, #9864): its own chunk — three.js renderer,
// the pure sim and the bot that proves it winnable ride together.
const TidebellGame = lazy(() => import('../games/Tidebell'))
// EMBERWOOD: its own chunk — three.js HD-2D renderer, solver and sim ride together.
const EmberwoodGame = lazy(() => import('../games/Emberwood'))
// Polarity: same lesson — the attract demo is the autopilot's own proven run,
// and the fairness scanner it shares with the harness IS the autopilot.
const PolarityGame = lazy(() => import('../games/Polarity'))
// Missile Battle: same lane again — pure step(state,input), zero Math.random,
// the attract demo is the autopilot's proven run, and the slack rule grades it.
const MissileBattleGame = lazy(() => import('../games/MissileBattle'))
const SimCityMinGame = lazy(() => import('../games/SimCityMin'))
const OutpostGame = lazy(() => import('../games/Outpost'))
// Papers-Please-Min: same lesson — the fairness prover it shares with the
// harness (rules.js/gen.js are the SAME code the booth plays with) rides
// in its own chunk.
const PapersPleaseMinGame = lazy(() => import('../games/PapersPleaseMin'))
// Lode Runner-Lite: same lesson — the solver that scripts the attract demo and
// the deterministic sim it shares with the harness ride in its own chunk.
const LodeRunnerLiteGame = lazy(() => import('../games/LodeRunnerLite'))
// Arena Archery: same lesson again — the autopilot that proves the attract
// demo's match rides in the chunk, together with the pure sim the harness
// imports unchanged in Node.
const ArenaArcheryGame = lazy(() => import('../games/ArenaArchery'))
// Minesweeper: same lesson — the fairness referee that certifies every board
// guess-free is the SAME module the Node harness audits and the attract
// autopilot plays through, so it rides in its own chunk.
const MinesweeperGame = lazy(() => import('../games/Minesweeper'))
// WWI Dogfight: third three.js pupil of the same lesson — Pong is still not
// paying for a 3D engine, and the autopilot that scripts the attract patrol
// (plus the pure flight sim the Node harness audits) rides in its chunk.
const DogfightGame = lazy(() => import('../games/Dogfight'))
// PAPERBOY: same lesson — the route solver that scripts the attract demo is
// the SAME module the Node harness audits, so it rides in its own chunk.
const PaperboyGame = lazy(() => import('../games/Paperboy'))
// TEN-DEEP: same lesson — the seeded floors and the solver that proves them
// winnable (and re-proves them with slack supplies deleted) ride in the
// game's own chunk; tendeepcheck imports those modules unchanged in Node.
const TenDeepGame = lazy(() => import('../games/TenDeep'))
// SPY HUNTER: same lesson — the scripted stages and the simulative autopilot
// that proves them (and scripts/huntercheck.mjs audits) ride in their own
// chunk; the harness imports sim/script/planner unchanged in Node.
const SpyHunterGame = lazy(() => import('../games/SpyHunter'))
const ZeldaGame = lazy(() => import('../games/Zelda'))
// EXCITEBIKE: same lesson — the heightmap, the pure sim and the rolling autopilot
// that scripts the attract demo (and scripts/excitecheck.mjs audits tick-for-tick)
// ride in their own chunk; the harness imports levels/sim/planner unchanged in Node.
const ExcitebikeGame = lazy(() => import('../games/Excitebike'))
// SUPER MARIO KART: same lesson — the track data, pure sim and the autopilot
// that proves the 5-lap GP win (and scripts/kartcheck.mjs audits) ride in
// their own chunk; the harness imports track/sim/planner unchanged in Node.
const MarioKartGame = lazy(() => import('../games/MarioKart'))
const CometDriftGame = lazy(() => import('../games/CometDrift'))
// COMET DRIFT HD: the same certified sim and track data (#419) under a modern
// three.js WebGPU renderer — real geometry, lighting and GPU particles.
const CometDriftHDGame = lazy(() => import('../games/CometDriftHD'))
// TETRIS: same lesson — the pure sim and the autopilot that scripts the attract
// demo (and scripts/tetrischeck.mjs audits: gravity, DAS, the score ledger)
// ride in their own chunk; the harness imports sim/planner unchanged in Node.
const TetrisGame = lazy(() => import('../games/Tetris'))
// JOUST: same lesson — the pure sim, the terrain data and the autopilot that
// scripts/joustcheck.mjs audits (joust rule, egg chain, wave ledger) ride in
// their own chunk; the harness imports sim/waves/planner unchanged in Node.
const JoustGame = lazy(() => import('../games/Joust'))

// Q*BERT: the pyramid, the snake and the disc lure are data + a pure step(), so
// scripts/qbertcheck.mjs audits the round the player actually gets in Node.
const QBertGame = lazy(() => import('../games/QBert'))

// ARKANOID: the wall, the capsules and DOH are data + a pure step(), so
// scripts/arkanoidcheck.mjs audits geometry, rules and a proven full clear in Node.
const ArkanoidGame = lazy(() => import('../games/Arkanoid'))

// DIG DUG: layered dirt, pump chain, rocks and the fleeing last enemy are all
// a pure step(state,input), so scripts/dugcheck.mjs audits rules, ledger and a
// proven deathless clear in Node; the attract demo replays that same pilot run.
const DigDugGame = lazy(() => import('../games/DigDug'))
// GAUNTLET (Atari 1985) and FOUR HALLS share one camera-agnostic engine
// (src/games/Gauntlet/{sim,levels,planner,art}.js): GAUNTLET renders it
// overhead, FOUR HALLS in first person. The autopilot that proves the
// ten-maze quest (scripts/gauntletcheck.mjs audits) rides in the chunk too.
const GauntletGame = lazy(() => import('../games/Gauntlet'))
const FourHallsGame = lazy(() => import('../games/FourHalls'))
// MYST: the biggest chunk yet — three.js plus four procedurally built Ages —
// so it earns its lazy route more than anyone: the island loads only when
// someone actually opens it, and the pure rules spine it shares with
// scripts/mystcheck.mjs rides along in the same chunk.
const MystGame = lazy(() => import('../games/Myst'))
// BUBBLE BOBBLE (Taito 1986): blow bubbles, trap, pop for escalating chains.
// The sim is a pure step(state,inputs), so scripts/bobcheck.mjs audits all 100
// generated caves, the trap/pop/chain ledger, letters, water, lightning, the
// boss and Blubba in Node; the attract demo replays the pilot's proven run.
const BubbleBobbleGame = lazy(() => import('../games/BubbleBobble'))

// SMASH TV: same lesson — the autopilot that proves the nine-room arena chain
// (and scripts/smashcheck.mjs audits) rides in the chunk with the pure sim.
const SmashTVGame = lazy(() => import('../games/SmashTV'))
// Magic Carpet too: its planner drives the attract demo and the terrain field is seeded at load.
const MagicCarpetGame = lazy(() => import('../games/MagicCarpet'))

// LUNAR LANDER: same lesson — the pure sim, the seeded terrain and the
// powered-descent autopilot that scripts the attract campaign (and
// scripts/landercheck.mjs audits) ride in their own chunk; the harness imports
// sim/terrain/planner unchanged in Node.
const LunarLanderGame = lazy(() => import('../games/LunarLander'))
const TempestGame = lazy(() => import('../games/Tempest'))

// OUT RUN: same lesson — the pure segment-projected sim and the autopilot that
// proves the five-stage fork route (and scripts/outruncheck.mjs audits) ride in
// the chunk; the harness imports road/sim/planner unchanged in Node.
const OutRunGame = lazy(() => import('../games/OutRun'))

// THE BARD'S TALE: the seeded floors, the ledger sim, and the solver that
// proves every depth reachable/replenished (and scripts/bardscheck.mjs audits)
// ride in the chunk; the harness imports sim/dungeons/solver unchanged in Node.
const BardsTaleGame = lazy(() => import('../games/BardsTale'))

// SSX: same lesson — the seeded mountains, the pure riding sim and the
// autopilot that IS the CPU field (and scripts/ssxcheck.mjs audits: trick
// ledger, boost economy, three proven heats, slack, determinism) ride in the
// chunk; the harness imports course/sim/planner unchanged in Node.
const SSXGame = lazy(() => import('../games/SSX'))
// BLOB BATTLE: same lesson — planner + sim ride in its own chunk.
const BlobBattleGame = lazy(() => import('../games/BlobBattle'))

// PRINCE OF PERSIA: same lesson — the pure platform/duel sim and the autopilot
// that wins all five screens (and scripts/popcheck.mjs audits: movement, traps,
// ports, the three-height duel, the hour, slack and determinism) ride in their
// own chunk; the harness imports sim/levels/planner unchanged in Node.
const PrinceOfPersiaGame = lazy(() => import('../games/PrinceOfPersia'))
// PRINCE OF PERSIA EX (#7243): the massive-upgrade fork — a new shaft from
// scratch, the 1989 rules taken further with recent-PoP-grade presentation.
// The original stays live and untouched until this reaches playable parity.
const PrinceOfPersiaExGame = lazy(() => import('../games/PrinceOfPersiaEx'))

// CIVILIZATION V: the biggest lazy chunk of all — three.js plus a hex-map
// generator, fog, city/economy sim and the autopilot that founds and grows a
// capital (scripts/civcheck.mjs audits) ride in its own chunk; the harness
// imports sim/planner unchanged in Node.
const CivilizationVGame = lazy(() => import('../games/CivilizationV'))
// GARDEN GUARD: its own chunk — the autopilot scripts the attract demo and the
// lane-defense sim audits in Node (gardencheck), so planner and sim ride together.
const GardenGuardGame = lazy(() => import('../games/GardenGuard'))
const HomebodyGame = lazy(() => import('../games/Homebody'))
// IRON RING: three.js fighter — Pong is not paying for a 3D engine.
const IronRingGame = lazy(() => import('../games/IronRing'))
const ViperPitGame = lazy(() => import('../games/ViperPit'))
// BRITANNIA: its own chunk — the jsdos reader + inflate + star detection ride with it, and the
// 558 KB map bundle is fetched only when someone actually opens the land.
const BritanniaGame = lazy(() => import('../games/Britannia'))
// PICK RUSH: its own chunk — the deterministic sorter sim and the foreman
// autopilot (shared with the attract demo and pickcheck) ride together.
const PickRushGame = lazy(() => import('../games/PickRush'))
const TidyBotGame = lazy(() => import('../games/TidyBot'))
const RobotLabGame = lazy(() => import('../games/RobotLab'))
// Floor Boss: its planner (the CPU floor manager) and the whole dispatch sim
// ride in their own chunk, same lesson as Lemmings.
const FloorBossGame = lazy(() => import('../games/FloorBoss'))

// Short Order Shout: the co-op kitchen sim chunks with the game (#1248).
const ShortOrderShoutGame = lazy(() => import('../games/ShortOrderShout'))
const GravelYardGame = lazy(() => import('../games/GravelYard'))

// Talk Me Down: the split-info bomb sim chunks with the game (#1252).
const TalkMeDownGame = lazy(() => import('../games/TalkMeDown'))

// Fire Crew: the seed, rules, look and autopilot all chunk with the game (#1254).
const FireCrewGame = lazy(() => import('../games/FireCrew'))

// Rally Co-Driver: the night-rally sim chunks with the game (#1251).
const RallyCoDriverGame = lazy(() => import('../games/RallyCoDriver'))

// Bomb Defuse: the simultaneous two-hand co-op sim chunks with the game (#1800).
const BombDefuseGame = lazy(() => import('../games/BombDefuse'))
const ContraGame = lazy(() => import('../games/Contra'))
const DoubleDragonGame = lazy(() => import('../games/DoubleDragon'))
// HEXWARDENS (#6167): turn-based hex tactics — its own chunk, sim is pure.
const HexwardensGame = lazy(() => import('../games/Hexwardens'))
// R-TYPE too: its own chunk, like every canvas title since the js-dos lesson.
const RTypeGame = lazy(() => import('../games/RType'))
// STOMPTOWN (#3094): Jon's city-breaker prototype, promoted to a full title.
const StomptownGame = lazy(() => import('../games/Stomptown'))
// SKYWARD: its own chunk — three.js renderer, seeded island and pure sim ride together.
const SkywardGame = lazy(() => import('../games/Skyward'))
// KARATEKA: pure sim + data-driven art + planner ride with the game (#7241).
const KaratekaGame = lazy(() => import('../games/Karateka'))
// WEAKNESS WHEEL: the run-and-gun body, slice 1 — pure sim + planner + art (#7414).
const WeaknessWheelGame = lazy(() => import('../games/WeaknessWheel'))
// CAPSULE CHAIN: the side-scrolling flight body, slice 1 — pure sim + planner + art (#7418).
const CapsuleChainGame = lazy(() => import('../games/CapsuleChain'))
const WhipAndCandleGame = lazy(() => import('../games/WhipAndCandle'))
// BLUE BLUR: momentum sim + hills art + attract planner ride with the game (#7416).
const BlueBlurGame = lazy(() => import('../games/BlueBlur'))
// THE SMILEY WALL: the vector maze, slice 1 — pure sim + planner + art (#7420).
const SmileyWallGame = lazy(() => import('../games/SmileyWall'))
// BIG LOOP: pseudo-3D rail flight + loop-the-loop + THE LONG boss (#7421).
const BigLoopGame = lazy(() => import('../games/BigLoop'))
// THE ERA HOP: pure torus sim + era flight-law contracts + the bot that is
// the win proof ride with the game (#7422).
const EraHopGame = lazy(() => import('../games/EraHop'))
// SAVE THE FAMILIES: twin-stick horde, slice 1 — pure sim + autopilot ride with the game (#7419).
const SaveTheFamiliesGame = lazy(() => import('../games/SaveTheFamilies'))
// LEAN MACHINE: the lean-and-weave bike, slice 1 — pure sim + art (#7424).
const LeanMachineGame = lazy(() => import('../games/LeanMachine'))
// ARMOR OPTIONAL: the two-hit economy, slice 1 — pure sim + planner + pixel art (#7417).
const ArmorOptionalGame = lazy(() => import('../games/ArmorOptional'))
// CRATER HOP: the Moon Patrol-style side-scroller, slice 1 — pure sim + planner (#7423).
const CraterHopGame = lazy(() => import('../games/CraterHop'))
// TOYBOX GP: the kitchen-table circuit, slice 1 — pure sim + planner + art (#7425).
const ToyboxGPGame = lazy(() => import('../games/ToyboxGP'))
// CHAIN REACTION: the falling-pair puzzler, slice 1 — pure sim + jelly art (#7426).
const ChainReactionGame = lazy(() => import('../games/ChainReaction'))
// THE AUTOBATTLE: the Archon-style duel, slice 1 — pure sim + bot + art (#7427).
const AutobattleGame = lazy(() => import('../games/Autobattle'))

// SANDSTORM SORTIE: the fuel-economy heli sim, slice 1 — fly, shoot, refuel (#7428).
const SandstormSortieGame = lazy(() => import('../games/SandstormSortie'))
const InkletGame = lazy(() => import('../games/Inklet'))

// Game Registry
// Theme 'dark' = white text (background is black)
// Theme 'light' = black text (background is white)
// Visibility (#379): an entry may carry `visibility: 'public' | 'private'`;
// missing means 'private'. This is prep for the site's public/private split —
// nothing reads the field yet (no hiding, no routes, no auth). New games
// register `visibility: 'private'`; only Jon promotes a title to 'public',
// and existing entries stay untagged until he decides each one.
// Jon's decisions: #2846 (answered 2026-11-22, "promote all 3") promotes
// CONTRA, DOUBLE DRAGON and R-TYPE to 'public'. visibilitycheck pins the exact
// approved set — a 'public' flag on any other title dies there, so promotion
// stays Jon's call.
// `added`: date the entry was first registered (from git history).
// The games list groups titles by `builtBy` and sorts each section newest
// first by this date.
export const GAMES = [
    {
        path: '/mario',
        tapStart: true,
        pad: { layout: 'stick', aLabel: 'JUMP', buttons: [{ label: 'FIRE', code: 'KeyF' }], analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes. #9893: A face = JUMP, B = FIRE — faceLayout defaults the A label to FIRE and the old letter F broke the verb law, so the phone jump face read FIRE'},
        builtBy: 'qwen',
        genre: 'platform',
        added: '2026-09-13',
        component: SuperMarioGame,
        label: 'SUPER MARIO BROS',
        theme: 'light',
        // #5492 art pass — the shared shell footer (JALFERN.COM + label) painted
        // over the in-canvas brick-ground strip at every frame: the watermark sat
        // ON the ground, text-over-text at every size. The in-canvas bottom strip
        // owns its band (magic-carpet #5443 / BardsTale / Frogger precedent), so
        // the entry opts the footer out.
        footer: 'none',
        description: "The platformer that defined a genre. Run, jump and stomp your way through World 1-1 (overworld) and World 1-2 (underground). Grab the fire flower to become Fire Mario and throw fireballs, kick Koopa shells, and raise the flag.",
        controls: ['Arrow Left/Right: Move', 'Arrow Up / Shift / X: Run', 'Space / Z: Jump (hold for higher)', 'F / B: Throw fireball (when Fire Mario)', 'Reach the flagpole to clear 1-1, take the pipe to clear 1-2', WATCH_HELP + ' — the machine that clears 1-1 perfectly (all lives, zero deaths) takes the overalls; the seat lives in 1-1, the certified sector']
    },
    {
        path: '/mario-classic',
        tapStart: true,
        pad: { layout: 'stick', aLabel: 'JUMP', buttons: [{ label: 'RUN', code: 'KeyX' }], analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes. #10371: the A face dispatched Space (jump) but faceLayout defaulted its label to FIRE — fire lives on the RUN face (KeyX), so the A face reads JUMP'},
        builtBy: 'qwen',
        genre: 'platform',
        added: '2026-09-13',
        component: SuperMarioClassicGame,
        label: 'SUPER MARIO BROS (ORIGINAL)',
        theme: 'light',
        // #6684 art pass — the shared shell footer (JALFERN.COM + label) painted
        // over the in-canvas brick ground strip in every frame, above the game's
        // own in-canvas chip ("ORIGINAL ONE-SHOT BUILD · PRESS ? FOR MENU"), the
        // same text-over-texture pattern SUPER MARIO solved in #5492: the in-canvas
        // bottom band owns the bottom, so the entry opts the footer out.
        footer: 'none',
        // #4715 mechanism (#6264 precedent): this game paints its own black HUD
        // band inside the canvas top (MARIO/score, WORLD, lives, TIME), exactly
        // where the fixed shell pills sit — the pills recede to a ghost so the
        // band's corners read clean. Band layout and chrome untouched.
        topHud: true,
        hidden: true,
        description: "The original 'one-shot' build — the pristine first-pass engine generated in a single prompt by local Qwen 3.8, before any iteration. Reachable from the Options menu on the main Mario title screen (?).",
        controls: ['Arrow Left/Right: Move', 'Arrow Up / Shift / X: Run', 'Space / Z: Jump', '?: Options menu']
    },
    {
        path: '/ironkeep',
        pad: { layout: 'stick', buttons: [{ label: 'RUN', code: 'ShiftLeft' }], analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes. #12456: the B face read the letter B while dispatching ShiftLeft = run (the #11970/#11974 verb-law family, Frogger HOP precedent) -> RUN; the automap rides the game-side thirdAction MAP face (the stick layout renders only pad.buttons[0] as B)'},
        builtBy: 'qwen',
        genre: 'shooter',
        added: '2026-09-13',
        component: IronKeepGame,
        label: 'IRONKEEP',
        theme: 'dark',
        description: 'A first-person dungeon shooter on a hand-written raycaster, in the spirit of Wolfenstein 3D. Three halls of a cursed keep stand between you and the open gate — crossbow bolts, repeater, and an occult lancer, against legionaries, hounds, occultists and the Warden. Every texture, sprite and note is generated at runtime; there are no assets.',
        controls: ['Arrow Keys / W: Move, Left/Right turn', 'A/D or Mouse: Strafe / look', 'Space / Click: Loose a bolt', 'Shift / B: Run', 'E: Open doors (gold + iron keys)', 'M / Tab: Map of the keep', '1 2 3 / Q: Change weapon', '?: Pause and read the controls']
    },
    {
        path: '/raccoon-heist',
        // #4331: no registry pad — the component ships its own analog HeistPad
        // (README: analog thumb, camera-relative), a discrete registry pad
        // cannot carry it; see SWEEP_NO_PAD in vpadcheck for the machine check.
        builtBy: 'qwen',
        genre: 'adventure',
        added: '2026-09-16',
        component: RaccoonHeistGame,
        label: 'RACCOON HEIST',
        theme: 'dark',
        // #6613 art pass — the shared shell footer (JALFERN.COM + RACCOON HEIST)
        // painted over the street band and the game's own gradient floor during
        // play; the game owns its bottom band (HeistPad, HUD copy, readable-floor
        // gradient), so the entry opts the footer out (Frogger #3436 / pacman
        // #6594 precedent).
        footer: 'none',
        description: 'A 3D stealth caper. You run a crew of trash pandas through three night jobs — the corner bank, the museum of shiny things, and the manor of moonstone. Slip past torchlight, grab the loot one sack at a time, drop it in the getaway cart, and be over the gate before the heat peaks. Thunder masks your footsteps; the watchman never expects a raccoon to wait for lightning.',
        controls: ['Left stick / WASD: Move (the stick is camera-relative — pull back to retreat)', 'Drag right half / G: Orbit the camera · pinch or wheel: zoom · G recentres it behind you', 'E / Space / Z: Take loot, hide in a bin or the hedge, chew a lock — HOLD to keep chewing', 'F / B: Fling a shiny to lure a guard off your route', 'Q / X: Switch raccoon — the heat chases whoever it last saw', 'Shift / R: Sprint. Faster than a guard, and much louder', 'C: Crouch. Slower, nearly silent, and cover counts double', '?: Pause and read the controls', 'Touch: SNEAK stick moves · SPRINT toggles the dash · CROUCH · LURE · CREW · HOLD works · drag right side to look · pinch to zoom · CAM recentres']
    },
    {
        path: '/beezee',
        pad: { layout: 'stick', aLabel: 'THRUST', buttons: [{ label: 'UV', code: 'KeyV' }], analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes. #12060: the A face dispatches Space — the bee\'s THRUST ("Space / Z / A button: Thrust, hold to fly") — but the pad declared no aLabel and faceLayout defaulted its label to FIRE; fire lives nowhere in this game, so the phone A face read a verb the game does not have (the #11970/#11974 family, lemmings aLabel ACT precedent)'},
        builtBy: 'forge',
        genre: 'adventure',
        added: '2026-10-09',
        component: BeeGame,
        label: 'BEEZEE',
        theme: 'light',
        // #6872 art pass — the shared shell footer (JALFERN.COM + BEEZEE)
        // paints its dark watermark directly over the bee's brown thorax
        // at every frame/resolution, illegible and colliding with the
        // bee's own silhouette; the game owns its bottom band, so the entry
        // opts the footer out (Mario #5492 / RaccoonHeist #6613 precedent).
        footer: 'none',
        description: 'A first-person honeybee flier. Magic Carpet meets Bug\u2019s Life: drop into a summer meadow at knee-height for a bee, hover flower centers to drink nectar and dust pollen, and fly the load home to the hive before the sun sets. Some flowers only show their landing ring in ULTRAVIOLET — flip on your UV eyes and aim dead-center, because the wind absolutely will not aim for you. Webs, wasps, a bird, and the landlord\u2019s pet gecko all have opinions about your flight path.',
        controls: ['Arrows: Yaw left/right, climb/diving pitch', 'Space / Z / A button: Thrust (hold to fly — bees do not idle)', 'Shift / R / SPRINT button: Sprint (faster, and wasps respect it)', 'V / UV button: Ultraviolet eyes — deep-cup flowers only answer to UV', 'Fly into the hive mouth to bank your nectar before sundown', WATCH_HELP + ' — the forager that banks the meadows flies you', '?: Pause and read the controls']
    },
    {
        path: '/lemmings',
        pad: { method: 'pointer', reads: ['pointer', 'a', 'b'], aLabel: 'ACT', buttons: [{ label: 'BLOCK', code: 'Digit1' }, { label: 'BOMB', code: 'Digit2', pad: 2 }, { label: 'CLIMB', code: 'Digit3', pad: 3 }, { label: 'DIG', code: 'Digit4', pad: 5 }, { label: 'FLOAT', code: 'Digit5', pad: 4 }], supports: ['pointer', 'full'], reason: 'pointer default — the pick is a tap on the canvas; full (#3132 chrome audit: skill panel moved to the top edge, clear of the pad zone) = d-pad moves the cursor · ✕ ACT assigns · ○ BLOCK · □ BOMB · △ CLIMB · R DIG · L FLOAT', },
        builtBy: 'forge',
        genre: 'puzzle',
        added: '2026-10-10',
        component: LemmingsGame,
        label: 'LEMMINGS-LITE',
        theme: 'dark',
        // #4258 art pass — the attract copy, the static SPEED DIAL and the
        // in-canvas bottom band all live on the playfield's own band; the
        // shell footer (JALFERN.COM + label) painted over the road band in
        // both attract and live, and piled into the top chrome row on phones
        // (Frogger #3436 / asteroids #4203 precedent), so the game owns its
        // bottom band and the shell footer opts out.
        footer: 'none',
        description: 'They walk, they fall, you decide otherwise. A stream of mindless lemmings shuffles out of a cave toward cliffs, voids and plugged steel doors — one key press assigns a skill to the nearest one: blocker, bomber, climber, digger or floater. Four hand-carved levels, each proven solvable (and each skill proven load-bearing) by a solver that ships in the repo; the attract demo is that solution, replayed move for move. Fatal falls are the killer, and a tunnelling digger or an open parachute is the way down alive.',
        controls: ['Press and hold a lemming: a ring previews the pick, release assigns the selected skill (release on nothing does nothing)', 'Tap a skill on the bottom panel (or 1 2 3 4 5) to pick BLOCKER / BOMBER / CLIMBER / DIGGER / FLOATER', 'Arrows move the assignment cursor, Space assigns (keyboard)', 'PAUSE pauses; hold FF to fast-forward', '[ / ] (or the − / + buttons) turn the SPEED DIAL — release lemmings faster (toward 10) or slower (toward 1); dial 5 is the level’s own release rate', 'M mutes the sound (or SOUND on the pause screen)', 'Get at least the OUT quota of lemmings into the door before the clock runs out', WATCH_HELP + ' — the solver that audits every level assigns the skills', '?: Pause and read the controls']
    },
    {
        path: '/boulder-dash',
        pad: { layout: 'stick', buttons: [], analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes'},
        builtBy: 'forge',
        genre: 'puzzle',
        added: '2026-10-10',
        component: BoulderDashGame,
        label: 'BOULDER DASH',
        theme: 'dark',
        // #9537: the game owns the top band — its DOM HUD dock (level/clock/
        // gems/score) paints there at every width, so the chrome pills ghost
        // (#4715) and, on padBand phones where the JALFERN.COM mark would ride
        // the same band, the footer yields (#7040 law, extended).
        topHud: true,
        description: 'Dig deep, grab the gems, and do not be under the rock when it drops. A cellular-automata cave: boulders and diamonds fall through the dirt you carve, a boulder crushes you while a dropped gem gives up and turns to dirt, and a firefly wanders its steel cell turning everything it touches into a chain of flame that steel alone respects. Four hand-carved caves, each proven winnable by a planner that ships in the repo (the attract demo is its route, replayed move for move); gather the gem quota, then reach the exit before the clock runs out.',
        controls: ['Arrow Keys / D-pad: Dig dirt and move (one cell per tap, hold to keep going)', 'Collect the GEM quota, then dig to the exit door', 'Boulders fall and crush you — read which rocks are actually moving', 'A gem that falls turns to dirt — do not cut the paydirt out from under it', 'The firefly burns everything but steel — the wall is your strategy', WATCH_HELP + ' — the solver that proves every cave winnable digs its own route', '?: Pause and read the controls']
    },
    {
        path: '/sonar',
        // #8296: the A key IS the PING — the pad face says so (aLabel law).
        pad: { layout: 'stick', buttons: [], aLabel: 'PING', analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes'},
        builtBy: 'forge',
        genre: 'adventure',
        added: '2026-10-10',
        component: SonarGame,
        label: 'SONAR ABYSS',
        theme: 'dark',
        description: 'You only see what sound reveals. Pitch-black seeded sea caves: every PING sends a wavefront through the water, lighting rock and pearl exactly as it reaches them — sound does not cross stone, so pockets behind walls stay dark until the echo walks in through the door. The light fades in seconds; the map lives in your head. Pearls score, the teal swirl is the vent to the next, darker depth, and the eels out there are real whether or not you just heard one. Die, and the abyss reshuffles its seed.',
        controls: ['Arrow Keys / D-pad: Swim (one stroke per tap, hold to keep going)', 'Space / A button / tap: PING — see with sound', 'Lit cells FADE — remember the cave, then swim to the vent', 'Pearls score; the swirl marks the way down', 'Eels only show as fading sonar contacts — a remembered eel is not where it is', WATCH_HELP + ' — the wavefront planner that maps the dark swims its own route', '?: Pause and read the controls'],
        // #8296: phone form — what the ON-SCREEN buttons do. The pause sheet
        // shows these on a touch device; the keyboard rows stay for the keyboard.
        touchControls: ['Stick / D-pad: Swim — one stroke per tap, hold to keep going', 'A button: PING — see with sound (tapping the water works too)', 'Lit cells FADE — remember the cave, then swim to the vent', 'Pearls score; the swirl marks the way down', 'Eels only show as fading sonar contacts — a remembered eel is not where it is'],
    },
    {
        path: '/metroid',
        pad: { layout: 'stick', buttons: [{ label: 'B', code: 'KeyX' }], analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes'},
        // #4269: the shared footer (JALFERN.COM + METROID-LITE) printed over the
        // floor row the hunter walks — the game owns its bottom band
        // (Frogger #3436 precedent; lemmings #4258, asteroids #4203)
        footer: 'none',
        builtBy: 'forge',
        genre: 'adventure',
        added: '2026-10-10',
        component: MetroidLiteGame,
        label: 'METROID-LITE',
        theme: 'dark',
        description: 'One hand-carved cave, three upgrades, and the way back is the way forward. The POWER BEAM melts cracked blocks, a dropped BOMB brings down green bulkheads, and the SPACE JUMP — a second push in mid-air — is the only thing that clears the two-jump shafts to the relic. Get strong in the order the cave allows: a ledge hop buys the beam, a shelf climb buys the bombs, and the beam pries open the bulkhead that hides the jump boots. Touch a beacon and the cave remembers you; die and it does not forget the doors you opened. The attract demo is the flow machine hunting its own proven route, tick for tick, behind three layers of parallax.',
        controls: ['Arrow Keys / D-pad: Move', 'Space / A: Jump — press it again in mid-air once you own the SPACE JUMP', 'X / B: FIRE the beam (once acquired) · hold DOWN + FIRE: drop a BOMB', 'Cracked orange blocks melt to beams; green bulkheads fall to bombs', 'Beacons save your progress and recharge your energy', WATCH_HELP + ' — the zero-hit route the attract demo self-drives, now on the live cave (fresh runs only)', '?: Pause and read the controls']
    },
    {
        path: '/momentum',
        pad: { layout: 'stick', buttons: [], aLabel: 'JUMP', analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes'},
        // #3851: the attract copy and the shared bottom footer are two bottom-centre texts — the
        // footer paints straight over the PRESS line (Frogger #3436 precedent: the game owns its bottom band)
        footer: 'none',
        builtBy: 'forge',
        genre: 'platform',
        added: '2026-10-10',
        component: MomentumRunnerGame,
        label: 'MOMENTUM RUNNER',
        theme: 'dark',
        description: 'Hold right and never stop. A hand-carved slope-runner where speed is the only currency: gravity pulls you faster downhill (angle-based collision projects your landing onto the slope), you jump the pits, and springs loft you over the wide ones. The vertical loop only holds you if you enter FAST — and the only rings that survive the far spike hang on its apex, so skimp on momentum and you fall. Three zones, every slope and loop proven clearable by an autopilot that ships in the repo; the attract demo is its own winning route, replayed tick for tick.',
        // scout r2 (#12913): the pause pager packs greedily, so page 1 used to
        // hold ONLY run + brake — the two verbs you actually work with (jump the
        // pits, roll the drones) sat behind a swipe on the page a mid-run player
        // opens. The operated verbs ride first; brake (the safety valve) third.
        controls: ['Arrow Right / D-pad right: Build speed (flat running is too slow for the loop)', 'Space / Z / Up / A: Jump pits — release early to land short, hold to fly far', 'Arrow Down / D-pad down: Roll — curl into a ball: keeps your speed, no steering, and the only grounded way to blow a patrol drone away', 'Arrow Left: Brake', 'Hit a hazard WITH rings: you stagger and lose them; WITHOUT: you fall back to the totem', 'Enter the loop fast enough (v² ≥ 5·g·r) or you peel off at the apex', WATCH_HELP + ' — the autopilot that proves every gap clears runs the sector', '?: Pause and read the controls']
    },
    {
        path: '/ice-climber',
        showcase: 'coop',
        // #4331: P1's floating stick + ✕ JUMP — co-op: the second thumb pad
        // (P2, bottom-center) owns the middle of the bottom band, so this
        // title sticks to the stick type only (no full-pad switch — the full
        // pad paints over the P2 pad, never over a co-op second thumb).
        pad: { layout: 'stick', buttons: [], aLabel: 'JUMP', analog: false, supports: ['stick'], reason: '#4331 — the P2 pad is bottom-center and co-op is the point; a full pad paints over it' },
        // #3856: the attract copy and the shared bottom footer are two bottom-centre texts — the
        // footer paints straight over the PRESS line inside the shaft (Frogger #3436 precedent: the game owns its bottom band)
        footer: 'none',
        builtBy: 'forge',
        genre: 'platform',
        added: '2026-10-10',
        component: IceClimberGame,
        label: 'ICE CLIMBER CO-OP',
        theme: 'dark',
        description: "Two climbers, one frozen massif, and every tile punched is gone forever. Hold UP under the ice and bore a shaft straight to the summit shelf, dodge the condor that owns the middle mountain's ledge (the ice column keeps a pocket it cannot reach), and take the carrot. But the last carrot hangs a head taller than any jump in the game: the only way up is one climber standing still while the other jumps onto their shoulders and jumps again — and a climber downed by the condor is only revived by a partner's touch. Alone, the summit is impossible. The attract demo is the autopilot's own proven co-op route, tick for tick.",
        controls: ['P1 (red): Arrow Left/Right: move · UP: punch upward through the ice · SPACE: jump', 'P2 (blue): A / D: move · W: punch upward · F: jump (the second pad on the screen drives P2)', 'Punching deletes ice FOREVER — the shaft you bore is your shaft', 'The condor owns its shelf: wait in the ice pocket, dash when its back is turned', 'The top carrot needs a climber-shaped stepladder — jump on your partner, then jump again', 'Touch a downed partner to revive them; lives are shared, the summit is not winnable solo', WATCH_HELP + ' — the route runs BOTH climbers', '?: Pause and read the controls'],
    },
    {
        path: '/galaga',
        pad: { layout: 'stick', buttons: [], analog: false, supports: ['stick', 'full'], reason: '#3118 rollout — chrome audit clean (top-right chip + pointer-events-none banner); full = d-pad+stick left, ✕ FIRE right for the one-verb shooter' },
        // #4445: the attract copy and the shell's shared bottom footer both land
        // on the playfield's bottom band — the fighter flies exactly where
        // "JALFERN.COM — GALAGA" paints (canvas 560×720 centered at 1280×720,
        // fighter y≈268/288 → footer band y≈652–686, fighter screen-y≈670).
        // The game owns its bottom band (Frogger #3436 precedent).
        footer: 'none',
        // #4940 — the canvas HUD (1UP score, ★/ x2, HIGH SCORE + wave pill) paints
        // in the top band exactly where the fixed pills sit: at cabinet scale the
        // ARCADE pill lands on the 1UP line and PAUSE rides the HIGH SCORE. The
        // game owns its top band the way Q*BERT / Smash TV / Tempest do; the shell
        // recedes the pills to ghosts on this route.
        topHud: true,
        builtBy: 'forge',
        genre: 'shooter',
        added: '2026-10-10',
        component: GalagaGame,
        label: 'GALAGA',
        theme: 'dark',
        description: 'The fighting formation of the bee species. Every dive is a SCRIPTED flight path — readable, dodgeable, and audited tick by tick by the harness that ships with this repo. The red Flagship drops a tractor beam: dodge it or lose a fighter. A captured fighter flies the next stage as an escort — shoot your own escort down and CATCH the falling fighter to win a DOUBLE fighter. Three challenging stages; the attract demo is the autopilot\'s own proven run, tick for tick.',
        controls: ['Arrow Keys / D-pad: Fly (you own the bottom band — the walls are death traps)', 'Space / A: Fire (two shots — a DOUBLE fighter fires two PAIRS)', 'Divers hunt your lane: read the path, dodge early, not last-second', 'The Flagship\'s tractor beam captures you — dodge it, or let it take you and win the fighter back', WATCH_HELP, '?: Pause and read the controls'],
        // #8296: phone form — what the ON-SCREEN buttons do.
        touchControls: ['Stick: Fly — you own the bottom band; the walls are death traps', 'A button: FIRE — two shots; a DOUBLE fighter fires two PAIRS', 'Divers hunt your lane: read the path, dodge early, not last-second', "The Flagship's tractor beam captures you — dodge it, or let it take you and win the fighter back"],
    },
    {
        path: '/polarity',
        pad: { layout: 'stick', buttons: [{ label: 'X', code: 'KeyX' }], analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes'},
        // #6623 art pass — the shared shell footer (JALFERN.COM + POLARITY) painted
        // over the play field's bottom strip: the attract demo ship hid under the
        // print and the player's flight band (the controls say "Fly the bottom
        // band") shared it. The game owns its bottom band (Frogger #3436 law,
        // pacman #6594 / raccoon-heist #6613 precedent), so the entry opts out.
        footer: 'none',
        builtBy: 'forge',
        genre: 'shooter',
        added: '2026-10-10',
        component: PolarityGame,
        label: 'POLARITY',
        theme: 'dark',
        description: 'Two colors, one pilot. An Ikaruga-like shooter where the constant decision is which color to BE: bullets of your color are absorbed and charge the flux meter (a full charge plus a flip = FLUX NOVA), the opposite color kills you — and your shots only kill the opposite color. The flip changes your gun too: the LIGHT pole fires homing missiles, the DARK pole a piercing lance (Ikaruga\'s two weapons), so the constant decision is which color to BE on both sides of the fight. Walls and storms are telegraphed by the script and audited tick-by-tick by the fairness scanner that ships in the repo: every telegraph has BOTH a position answer and a polarity answer. The REACTOR core answers only to shots opposite its spinning shell, one color per quota, so the flip is the win condition. The attract demo is the autopilot\'s own proven run, tick for tick.',
        controls: ['Arrow Keys / D-pad: Fly the bottom band', 'Space / A: Fire — LIGHT shots HOME in on the next hostile, DARK shots PIERCE the column (both kill only the OPPOSITE color)', 'X / B button: FLIP POLARITY — the whole game is this one decision: it changes what kills you AND what you shoot with', 'Same-color fire is absorbed and charges FLUX — a full charge plus a flip nukes everything except the core shell', 'Telegraph lines mark incoming walls (find the gap) and storms (colorless — move)', 'The clock never wipes a stage: stall it and you pay a fighter and run it again', WATCH_HELP, '?: Pause and read the controls'],
    },
    {
        // #5878: the ground band below groundY is part of the 256×224 play field — the
        // shared JALFERN.COM footer painted over it (#3882 simcity-min precedent;
        // Frogger #3436 law: the game owns its bottom band)
        footer: 'none',
        path: '/missile-battle',
        showcase: 'coop',
        pad: { layout: 'stick', buttons: [], analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes'},
        builtBy: 'forge',
        genre: 'shooter',
        added: '2026-10-11',
        component: MissileBattleGame,
        label: 'MISSILE BATTLE',
        theme: 'dark',
        description: 'Missile Command done honestly: every warhead that ever falls is named in a SCRIPT — tick, column, target, split — audited offline by a Node harness that also re-solves every wave with one fewer interceptor in every battery (the slack rule) and freezes Math.random to prove nothing here is luck. ICBMs MIRV into siblings that converge on one crater, bombers drop on the run, smart bombs weave; your blast chains, so the answer to saturation is geometry. Three barrages; between waves the cities rebuild; lose all six and the map goes dark. The attract demo is the autopilot\'s own proven run, tick for tick. Two-player relives the arcade\'s alternating batteries on a six-wave square set — two scripts per barrage, parity even, so each defender mans one script of every class — waves switch whose sector burns, cyan west, amber east — each defender mans two tubes on the shared-reserve law, kills and bonuses ride the defender\'s ledger, a fallen sector hands its tubes to the survivor, and the war ends when both sectors go dark. The autopilot can hold seat 2.',
        controls: ['TAP the sky / arrows + Space: put an interceptor exactly there — the nearest battery in range fires it', 'The blast kills anything it touches and every kill chains a smaller blast — clusters die together', 'Warheads SPLIT, bombers DROP, smart bombs WEAVE — all scripted, all readable, never random', '10 interceptors per battery per wave; the outer batteries have limited arcs, the center covers the map', 'M at the title: SOLO · YOU + CPU SEAT · 2 HUMAN — waves alternate sectors, one keyboard between you (the arcade\'s alternating batteries; no second pad)', WATCH_HELP, '?: Pause and read the controls'],
    },
    {
        path: '/simcity-min',
        // #3882: the tool strip owns the canvas bottom band — the shared JALFERN.COM footer painted over PARK/POWER/ZONE (Frogger #3436 precedent)
        footer: 'none',
        pad: { layout: 'dpad', buttons: [{ label: 'TOOL', code: 'KeyT' }], analog: false, reason: 'grid city builder — place the tool on the cursor · full pad offered #4323 sweep' , supports: ['dpad', 'full']},
        builtBy: 'forge',
        genre: 'sim',
        added: '2026-10-11',
        component: SimCityMinGame,
        label: 'SIMCITY-MIN',
        theme: 'dark',
        description: 'A city on a fixed-timestep ledger: power travels the ROAD graph (a plant with no wire to your block lights nothing), residents follow JOBS (zone housing without factories and the census stays empty), and the yearly budget must balance with no random bumps to save you. Three maps — a green field, a strip mine with a dead grid, a town the script torches twice and then walks a tornado through. Reach the charter population before the deadline. Every fire, every spread, every dollar is audited offline by a Node harness that also replays each map with one fewer plant, one fewer station and $150 less — the slack rule — and Math.random is banned at import time. The attract demo is the autopilot\'s own proven run, tick for tick.',
        controls: ['Arrows / D-pad: move the cursor', 'Space / A: place the selected tool on the cursor (streets first — power rides the wires)', 'T / B: cycle tool — ROAD, PLANT, RES, COM, IND, PARK, FIRE, LEVEE, DOZE', '[ and ]: nudge the tax — 7% pays best, greed empties the blocks', 'Tap the map to place; ? pauses. 1·2·3 on the title pick a map', WATCH_HELP + ' (a city that still matches the witness)'],
    },
    {
        path: '/outpost',
        pad: { layout: 'dpad', aLabel: 'POST', buttons: [{ label: 'T', code: 'KeyT' }], analog: false, reason: 'grid colony builder — designate a job on the cursor · full pad offered #4323 sweep · #12766: the A face posts the selected job and nothing ever fires, so it reads POST instead of faceLayout\'s FIRE default (#11970/#12060 family)' , supports: ['dpad', 'full']},
        builtBy: 'forge',
        genre: 'sim',
        added: '2026-10-11',
        component: OutpostGame,
        label: 'OUTPOST',
        theme: 'dark',
        description: 'A dwarf-style colony in ASCII, three procedurally-carved depths deep. You are the foreman — you never touch a dwarf: you designate DIG / FARM / RALLY / FORGE jobs, and idle colonists claim them off a priority queue and A-star to them across the walk graph. Plots ripen, bushes fall to the pick, hauls feed the depot, and every dwarf eats on a hunger clock — an unfed dwarf dies and their job returns to the queue. The mined ore is a currency, not a score: the FORGE tool spends 4 units from the depot on an anvil for the dug ground, and while an anvil stands on a depth every pick is sharpened — the tunnel bites faster. The beacon stairs sleep in a SEALED rock room: the tunnel front is computed by a 0-1 BFS through stone, and the shortest dig is provable. Every seed is audited offline by a Node harness: generator reachability, A* path-optimality against BFS, job-claim conservation (deaths return claims), a food ledger exact to the unit — and the slack rule: each seed still clears with one fewer dwarf and one fewer ration. The attract demo is the autopilot\'s own proven run, tick for tick.',
        controls: ['Arrows / D-pad: move the foreman\'s cursor', 'Space / A: post the selected job on the cursor — re-tap a tile its own tool already marked to take the designation back (pending or claimed; RALLY re-taps the beacon to call it off)', 'T / B: cycle tool — DIG the rock, FARM the soil, RALLY the beacon stairs, FORGE an anvil (4 depot ore, sharpens every pick on the depth)', 'Rally stands every living dwarf on the stairs — that is the one state that descends', 'Keep the depot fed: ripe o-plots and bushes * are jobs the world posts for you', WATCH_HELP, 'Tap to designate — re-tap to clear; ? pauses. 1-4 on the title pick a depth seed'],
    },
    {
        path: '/papers-please',
        // #13316 polish — the booth's own testimony sits under the shared
        // footer: the evidence strip ("NO PASSPORT PRESENTED"), the week-end
        // plate's closing lines, "TAP / PRESS ANY KEY" and the landscape top
        // band all read text-over-texture with "JALFERN.COM / PAPERS,
        // PLEASE-MIN" painted across them. The canvas owns the band (Frogger
        // #3436 / SUPER MARIO #5492 / LODE RUNNER #4413 precedent), so the
        // entry opts the footer out.
        footer: 'none',
        pad: { layout: 'dpad', aLabel: 'ADMIT', buttons: [{ label: 'D', code: 'KeyD' }], analog: false, reason: 'menu — ADMIT / DENY / DETAIN (pad up calls the guards), SEARCH on the free left leg, TAKE on the free right leg; no directional play · #13311: the A face dispatches Space — ADMIT, the booth\'s own verb (the canvas strip reads "A: ADMIT") — so it wears ADMIT, not faceLayout\'s FIRE default (#11970/#12060 family)' },
        builtBy: 'forge',
        genre: 'sim',
        added: '2026-10-11',
        component: PapersPleaseMinGame,
        label: 'PAPERS, PLEASE-MIN',
        theme: 'dark',
        description: 'Seven days at the border gate of a small gray country. Each entrant slides papers under the glass; the wall carries the law of the day — entry list, wanted sheet, calendar, a scale that reads the truth under their feet, and a clock: the shift runs to 18:00 and the gate slams on whoever is left in line. ADMIT, DENY or DETAIN: the booth never hides its evidence, and every generated paper in the game is PROVEN decidable by a Node harness that re-judges each applicant twice (booth vs truth) and proves a careless eye still clears every day — the six traps (expires-TODAY, same-name-on-the-sheet, foreign-looking city, ID height, child without ID, ID weight) are placed on purpose. From day 5 the desk gains its third paper: a VESKOLE entrant must carry an ENTRY PERMIT whose printed country matches the passport\'s and is not void — the violators slide money like every other trap. The guard button never costs a strike, but the bounty pays only on an earned witness — a name on the WANTED sheet, or contraband a frisk (F) reveals on the body — double a stamped head. ASK (Q) puts a question to the head — watch the answer, the hesitation, the lie. One new rule wakes every morning; three mistakes demote you, and the day-7 finale must finish before the clock does.',
        controls: ['A / SPACE / tap left: ADMIT the entrant', 'D / tap right: DENY the entrant', 'S / up on the pad / tap the red plate: DETAIN — the guards take the head; a wanted name pays a bounty, nobody is ever cited for calling them', 'F / left on the pad: SEARCH — the guards frisk the head; a revealed item pays the bounty on the detain, and only an EARNED frisk reveals it', 'Q / down on the pad: ASK — put the question to the head; a head with something to hide hesitates, then lies', 'B / right on the pad: TAKE — pocket the offered notes; the purse rises and the head stays at the counter, but the Ministry counts: the third accept draws the warning, the fourth the arrest', 'Read the wall first: date, RULEBOOK, ENTRY LIST, WANTED sheet, SCALE', 'Expired BEFORE today is void — expiring TODAY is still valid', 'Wanted means name AND passport number; children are exempt from the ID rule', 'Day 7 wakes the CURFEW: a passport needs seven days of grace', 'Day 5 wakes the PERMIT: a VESKOLE head needs an entry permit — its country must match the passport\'s, and it must not be void', 'The shift clock closes the gate at 18:00 — a turned-away line docks the record, and the finale must finish', WATCH_HELP + ' — the perfect inspector paperscheck survives the week with takes the stamp', '?: Pause and read the rules'],
    },
    {
        path: '/lode-runner',
        // #4413 art pass — the bottom band is the game's own surface (the
        // brick floor the runner stands on); the shared JALFERN.COM footer
        // painted semi-transparent over it in both attract and play, so the
        // entry opts the footer out (Frogger #3436 precedent).
        footer: 'none',
        // #11207 scout: the game hears arrows only — the 1983 vocabulary has no
        // fire action — so reads: ['b'] hides the legacy FIRE face (#906 law: the
        // pad shows only the verbs the game hears). DIG rides B, unchanged.
        pad: { layout: 'stick', reads: ['b'], buttons: [{ label: 'DIG', code: 'ArrowDown' }], analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes'},
        builtBy: 'forge',
        genre: 'platform',
        added: '2026-10-11',
        component: LodeRunnerLiteGame,
        label: 'LODE RUNNER-LITE',
        theme: 'dark',
        description: 'Three hand-carved vaults of concrete, brick and rope, in the 1983 rules. There is no jump: you run, climb, hang on ropes and fall. Dig diagonally into the floor and a hole opens — it lasts about five seconds, then the brick grows back and whatever is inside it when it closes dies. The ground is three diggable strata thick: from a pit bottom, dig straight down again and again, and the three-cell shaft becomes a paid grave — a guard the refill catches is worth 500, and the original\'s trap ladder pays it richer: one closing brick catching two guards doubles the score, three is worth more than double, and every stratum the grave sits below the surface adds another 500. Guards hunt you over the same physics graph you move on, fall into your holes, sit it out and climb back out, and lift the gold you must win back. Take every gold and the hidden ladder appears at the top of the screen: climb off to clear the vault. Every vault is proven winnable by the real no-jump solver with guards live, and the sim is pure (level, input-script): the attract demo is that proven witness replayed tick-for-tick, your last run haunts the next one as a ghost, and a Node harness replays your commands down to the state hash.',
        controls: ['Arrows / D-pad: run, climb ladders, swing under rope', 'Face a way and push DOWN: dig the brick diagonally below you', 'In a pit, push DOWN again: the shaft deepens — three strata down is the deepest grave', 'No jump — lure a guard into the shaft; it refills in 5s, buries what is inside, and pays 500 — doubled if one closing brick catches two, more for three, plus 500 per stratum of depth', 'Guards fall in your holes, climb out, and lift gold you must win back', 'Take every gold * to reveal the hidden ladder at the top; climb off to clear', WATCH_HELP + ' — the solver runs the vault and never digs', '?: pause · R on the end screen replays that vault beside your ghost'],
    },
    {
        path: '/dogfight',
        pad: { layout: 'stick', buttons: [{ label: 'TH', code: 'KeyE' }], analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes'},
        builtBy: 'forge',
        genre: 'shooter',
        added: '2026-10-12',
        component: DogfightGame,
        label: 'WWI DOGFIGHT',
        theme: 'dark',
        description: 'A fixed-wing scout over the line: altitude is ammunition and speed is the coin you pay it in. The energy model is the game — thrust minus drag minus gravity along the flight path; bank to turn (there is no rudder miracle), and below the ASI\u2019s white arc the wing quits and the nose drops itself. The synchronized Vickers is belt-fed and finite, tracers drop at 400 m/s, and the autopilot that scripts the attract demo only fires rounds its own bullet integrator PROVES will arrive. Two patrols, one honest sky: a Node harness pins trim to the closed form, the stall contract, the zoom ledger, the round count every tick, and re-fights both patrols with 20 fewer rounds and 40 fewer metres of altitude (the slack rule) \u2014 and wins anyway.',
        controls: ['\u2191/\u2193: pull and push (pulling spends AIRSPEED to buy ALTITUDE \u2014 watch the ASI)', '\u2190/\u2192: bank the wings \u2014 the bank turns you; tighter and slower turns bite harder', 'SPACE: fire the synchronized Vickers \u2014 lead the bandit, the tracers drop', 'Q/E: throttle up/down — on the phone pad TH raises and the LO button lowers. Full throttle is not always the fast way home', 'Below the stall arc the nose falls by itself \u2014 push over before the deck does it for you', WATCH_HELP + ' — the autopilot that scripts the attract demo flies it for real', '?: pause and read the instruments']
    },
    {
        path: '/paperboy',
        showcase: 'flagship',
        pad: { layout: 'stick', buttons: [{ label: 'F', code: 'KeyF' }], analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes'},
        builtBy: 'forge',
        genre: 'action',
        added: '2026-10-12',
        component: PaperboyGame,
        label: 'PAPERBOY',
        theme: 'light',
        // #4238 art pass — the road's bottom band is the game's own surface
        // (the 256x224 canvas owns the lane where the player rides); the shared
        // JALFERN.COM footer painted semi-transparent over it in both attract and
        // play, so the entry opts the footer out (Frogger #3436 precedent).
        footer: 'none',
        description: 'The paper round, rebuilt like an NES cartridge that never existed — pseudo-3D road, runtime art and audio, and a route the SOLVER has proven. Steer with the handlebars, pedal up and down, and hurl papers at the doorsteps: a paper only counts if you are LEANED toward it when you cross its door, and the door window is the one consumable — the harness re-proves every route at full throttle AND at a crawl with the windows tighter and zero spare papers. Carts sweep the crossings behind their noses (you cannot out-steer one), dogs lunge from the kerb past centre, and the attract demo is the autopilot\'s own proven ride, tick for tick. Three routes, 77 doors.',
        controls: ['Arrows / D-pad: steer the handlebars; UP mashes the pedals, DOWN crawls', 'SPACE / A: throw a paper toward your lean (you must be leaned that way at the door!)', 'F / B button: hurl one down the lane — the only answer to a lunging dog', 'Cross carts only AHEAD of their nose, and hug a dog\'s own kerb after it launches', WATCH_HELP + ' (at a fresh street)', '?: pause and read the rules'],
    },
    {
        path: '/ten-deep',
        pad: { layout: 'dpad', buttons: [{ label: 'F', code: 'KeyF' }], aLabel: 'USE', analog: false, reason: 'turn-based battle — the arrows pick the target; A is mode-aware (padA in the sim): ATTACK/ACCEPT/OPEN/BUY/ENTER/USE — never the arcade FIRE default (#11092) · B is mode-aware (padB in the sim): DESCEND/LEAVE/DRINK/fire-or-GUARD · full pad offered #4323 sweep' , supports: ['dpad', 'full']},
        builtBy: 'forge',
        genre: 'adventure',
        added: '2026-10-26',
        component: TenDeepGame,
        label: 'TEN-DEEP',
        // #1351: the party strip is the game's own bottom surface — the site
        // footer paints over its middle cards on short viewports (MYST precedent)
        footer: 'none',
        theme: 'dark',
        description: 'A ten-floor dungeon crawl in the spirit of the 1981 classic, with our own world and its rules intact: a party of six sinks through TEN DEEPS below a fallen keep — seeded mazes in torch-lit WebGL first person (the shared #1129 renderer), turn-based ledger combat where every point of damage is booked and recomputed by the harness that ships with this repo. Heroes are people: five races with gifts and bans, five classes with entry requirements, and alignments that move steel. Spellbooks are earned by class and level — a level-1 MAGUS throws FIREBOLT, FIRESTORM comes at five, HEEL (subdue — the King refuses) at nine — and fighters never learn a letter. At the tavern bench you roll candidates and shift their way before you pay. Firebolt, heal, potions and MP springs are the resource puzzle; the bestiary climbs from Cave Rats and Mire Adders through Grave Ghouls, Bog Trolls and Minotauros to the Deep Wyrms who ward THE HOLLOW KING on DEEP 10. The whole campaign is PROVEN winnable by the autopilot (the thing demoing on this title screen is that proof, live), and re-proven with one fewer potion and one fewer spring than the proof consumes. Death is real; every run reshuffles nothing — the Deep is the same maze the harness audited.',
        controls: ['THE RIM first: ←→ pick a door · SPACE enters · F descends the well', 'In town: ↑↓ pick a hero · ←→ pick a service · SPACE buys · L leaves — tavern hires and creates, temple resurrects, grounds train, alchemist sells', 'At the creation bench: ↑↓ pick a paper · ←→ shift its way (OATH/WANDER/RUIN) · R rerolls · SPACE accepts — gates that read FAIL stay FAIL', 'Arrows / D-pad: walk and turn in the corridor', 'SPACE / A: USE — stairs down, drink at a spring, touch the throne (that wakes the King)', 'On phones B follows the mode: DESCEND at the well, LEAVE inside a building, DRINK in the corridor, GUARD in battle when the company holds no fire', 'On phones A follows the mode too (#11092): ATTACK in battle · ENTER at a door · BUY/OPEN inside a building · ACCEPT on an open bench · USE at the stairs, spring and throne', 'In battle: SPACE attack · G guard (held shields halve what they eat) · F / B: your mightiest fire · H heal the most wounded · P drink a potion · L flee (not from the King)', 'In battle the arrows pick your TARGET — burn the caster first', WATCH_HELP, '?: pause and read the rules'],
    },
    {
        path: '/spy-hunter',
        pad: { layout: 'stick', buttons: [{ label: 'MSL', code: 'KeyX' }], analog: false, supports: ['stick', 'full'], reason: '#3118 rollout — chrome audit clean (top-right chip + pointer-events-none banner); full = d-pad+stick steer, ✕ machine-gun · ○ MSL' },
        component: SpyHunterGame,
        label: 'SPY HUNTER',
        theme: 'dark',
        // #11820: the HUD strip owns the top of the canvas box — at full-bleed
        // widths the chrome pills land on the stage chip and the score digits.
        // #4715 law: a game that declares its band recedes the pills to a ghost.
        topHud: true,
        builtBy: 'forge',
        genre: 'racing',
        added: '2026-10-12',
        description: 'The G-6155 against two hand-scripted stages of the original arcade highway — every spawn is a named event a Node harness audits BEFORE you drive on it, so "readable" is a proof, not a vibe — with a weapons-factory intermission between them: the enemy builds rockets, tanks, choppers and speedboats on a conveyor, and every weapon that reaches the chute is one more enemy on the road. Three lanes of Killers that match your speed and fire back, Road Lakers painting oil that spins you, a Sweeper that shoves you into the oil, a helicopter walking bombs down your lane, and the gunboat in the river the road cannon can never reach — that one is the missiles\' job. Shoot the Supporter to drop GUN/MISSILE/repair crates and catch the drop; every road stage ends with the 2000-point bonus car. The attract demo is the autopilot\'s own proven run, tick for tick — and the campaign is re-proven with one fewer missile, one fewer life, and with no missiles at all.',
        controls: ['Arrows / D-pad: steer across three lanes — grass kills slowly, the wall kills fast (the factory floor is safe — it is the breather)', 'SPACE / A: machine gun — watch the HEAT gauge, an overheated gun is a parked car; in the intermission it chews the armor off the factory line', 'X / B: homing MISSILE — the gunboat in the river only answers to these', 'Shoot the white SUPPORTER, then catch its crate: GUN, MISSILE or repair', 'Oil spins you; Sweepers push you toward it — never sit in the oil lane with traffic coming', 'Factory intermission: shoot weapons BEFORE they ship — the clock is the threat', WATCH_HELP, '?: pause and read the rules'],
    },
    {
        path: '/excitebike',
        pad: { layout: 'stick', aLabel: 'JUMP', buttons: [{ label: 'GEAR', code: 'KeyG' }], analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes. #11418: the A face dispatches Space — the legend in index.jsx reads "A JUMP" — but faceLayout defaulted its label to FIRE; fire lives nowhere in this game, so the phone A face reads JUMP'},
        builtBy: 'forge',
        genre: 'racing',
        added: '2026-10-13',
        component: ExcitebikeGame,
        label: 'EXCITEBIKE',
        theme: 'dark',
        description: 'The 1984 motocross, rebuilt as an NES cartridge that leans on physics, not sprites. The throttle is the whole game: hold it and you go faster, hold it too long and the engine BOILS and drops you to a limp. Every jump is a ramp off a hand-carved heightmap — go airborne and the bike answers only to your weight, so you must lean it to meet the slope you are about to land on, or eat dirt. Mud and water holes suck the speed out and can stall you outright (pump the throttle to walk it back to life); the boost arrows throw you clear over the far one. Six hand-carved circuits against rival pace lines, picked at the splash like the original; the attract demo is the autopilot\'s own proven lap — it rolls the same pure sim every tick to pick its lean — replayed tick for tick, and a Node harness audits the terrain, the ledger and the whole race offline.',
        controls: ['At the splash: ↑/↓ (or digits 1-6) walk the six-track roster, ENTER rides — G still switches gear', '0 or the EDIT row: DESIGN TRACK — stamp ramps, steps, whoops, mud, water and boost on a blank lap, save up to three, and they enter the roster at TRACK 7', '★ Riding YOUR design (a TEST lap or a saved CUSTOM): the pad shows EXIT — or press Esc — and the race walks back to the bay with your design loaded; league tracks 1-6 keep the full race', '↑ / D-pad up: the GAS on the ground — and while airborne this LEANS the nose UP', '↓ / D-pad down: the BRAKE on the ground — and while airborne this LEANS the nose DOWN', 'Space / A-button: hop off a ramp · pump a stalled bike back to life in mud or water', '← / → on the D-pad or stick: steer across the track — pass on the open line; matched speed in the SAME line is a RUB', 'G / GEAR button: high gear for the long straights, low gear will not boil as fast', 'Land flat: the bike self-tracks the slope it sees, but a big air needs YOU on the lean', '?: pause and read the engine gauges', WATCH_HELP + ' — the autopilot discovers the jumps by driving them'],
    },
    {
        path: '/mario-kart',
        pad: { method: 'stick', buttons: [{ label: 'DRIFT', code: 'KeyR' }], aLabel: 'ITEM', reads: ['x', 'y', 'a', 'b'], analog: true, supports: ['stick', 'tilt', 'full'], reason: 'analog — steer on stick x / y, pedals on stick y, DRIFT + ITEM on buttons; full offered #3118 (diamond B=DRIFT, A=ITEM, R shoulder alias; chrome audit clean — top-right corner chip only); tilt offered #3131 — the lean rides the same onePad vector steerPedals already consumes (roll steers, lean forward = throttle, lean back = brake, the SSX/conet-drift sign law), DRIFT + ITEM stay chips' },
        builtBy: 'forge',
        genre: 'racing',
        added: '2026-10-13',
        component: MarioKartGame,
        label: 'SUPER MARIO KART',
        theme: 'light',
        // #6856 QA art pass — the shared shell footer (JALFERN.COM + label)
        // painted grey text-over-text on the game's own bottom HUD band (the
        // speed/boost strip and the place chip) in attract AND play. The
        // in-canvas HUD owns its band (SuperMario #5492 / magic-carpet #5443 /
        // Frogger #3436 precedent), so the entry opts the footer out.
        footer: 'none',
        description: 'The SNES classic rebuilt on its own trick: the whole circuit is ONE textured plane rotated and scaled under your kart scanline by scanline — real Mode 7, in canvas, no assets. Three circuits to pick from at the course select — MARIO CIRCUIT, DONUT PLAINS 1 with its river crossed on two bridges, and GHOST VALLEY 1 under the moon — then your driver from the cart\'s eight, and on any of them, five laps from LAST on the grid against seven CPU karts: clip the apex, hold the drift through the hairpin, catch the dash panels on the straight, and take what the ? boxes hand you — a Shell to spin the leader, a Banana for the corner behind you, a Mushroom when the road goes straight. Standing last buys the best items, and the whole GP is proven winnable by the autopilot that scripts the attract demo, tick for tick (it even wins with every item box deleted).',
        controls: ['X: GAS · S: BRAKE · ← → : steer (you cannot turn standing still — the karts work on speed)', 'R / B button: DRIFT — hold through a corner for a tighter arc, and expect the slide', 'Z / A button: use your ITEM — Shell fires forward, Banana drops behind, Mushroom launches', 'HOLD X during the 3-2-1 countdown for a ROCKET START', 'Hit a ? box for an item: last place gets the good ones, and Lap 5 is chaos', 'Hold the dashed DASH PANELS on the straights — they throw you forward', 'Pad (TILT): roll left/right to steer — lean forward is GAS, lean back the BRAKE; DRIFT + ITEM keep their buttons', WATCH_HELP, '?: pause and read the rules of the circuit'],
    },
    {
        path: '/comet-drift',
        pad: { layout: 'stick', buttons: [{ label: 'DRIFT', code: 'KeyR' }], aLabel: 'DRIFT', reads: ['x', 'y', 'a'], analog: true, supports: ['stick', 'tilt', 'full'], reason: '#906 — the A key IS the drift here, so the pad shows one DRIFT button; R stays the gamepad alias; full offered #3118 (R shoulder = DRIFT; chrome audit clean); tilt offered #3129 — lean steers and leans throttle through the same analog vector, DRIFT stays a chip' },
        builtBy: 'forge',
        genre: 'racing',
        added: '2026-10-17',
        visibility: 'private',
        component: CometDriftGame,
        label: 'COMET DRIFT GP',
        theme: 'dark',
        description: 'The arcade\'s ORIGINAL kart racer. SUNSET GULCH at dusk: a canyon toll-road with layered sandstone strata closing in on both sides, flat-topped mesas on an ember horizon, the sun bleeding out behind them. The whole course is ONE textured plane rotated and scaled under your dune buggy scanline by scanline (real Mode 7, in canvas, no assets) — and it fills whatever screen you open it on: full-bleed landscape, full-width portrait. Four laps from last on the grid against six rivals that brake into apexes, defend the inside when you close, draft on the straights, and make seeded mistakes when you breathe on them. The whole economy is the DRIFT: hold it through a bend and the charge climbs blue, violet, GOLD — release for a mini-turbo, and the Comet engine drinks deeper than any kit in the field. The attract demo is the autopilot\'s own proven win, replayed tick for tick; a Node harness (cometcheck) audits the circuit geometry, the canyon look, the deterministic machine and the win itself.',
        controls: ['X / stick up: GAS · S / brake: slow — you cannot steer standing still', '← → / stick: steer (grip grows with speed)', 'TAP ←/→ for a soft nudge — hold to reach full lock (a short flick steers at just over half lock)', 'SPACE / Z / R / B-button: DRIFT — hold it through a bend; the longer the hold, the bigger the turbo on release (blue, violet, GOLD pips)', 'Line matters: clip the inside, power the exit, bank a turbo down every straight', 'Rivals defend: they shuffle to the inside when you close within two lengths — set them up, then strike', '← → on the attract screen: pick the circuit — SUNSET GULCH at dusk or SANDBANK SPEED BOWL at noon', WATCH_HELP + ' — the certified autopilot the harness races to victory takes the wheel', '?: pause and read the rules of the Gulch'],
    },
    {
        path: '/comet-drift-hd',
        pad: { layout: 'stick', buttons: [{ label: 'DRIFT', code: 'KeyR' }], aLabel: 'DRIFT', reads: ['x', 'y', 'a'], analog: true, supports: ['stick', 'tilt', 'full'], reason: '#906 — the A key IS the drift here, so the pad shows one DRIFT button; R stays the gamepad alias; full offered #3118 (R shoulder = DRIFT; chrome audit clean); tilt offered #3129 — lean steers and leans throttle through the same analog vector, DRIFT stays a chip' },
        builtBy: 'forge',
        genre: 'racing',
        added: '2026-10-18',
        visibility: 'private',
        component: CometDriftHDGame,
        label: 'COMET DRIFT HD',
        footer: 'none',
        theme: 'dark',
        // #11094: the cheek boards paint dusk wood — the cabinet frames the
        // sunset canyon instead of bordering it with coal (SideRails palette).
        railPalette: 'dusk',
        description: 'The arcade\'s ORIGINAL kart racer, rendered for today. The same certified SUNSET GULCH machine — same track data, same deterministic sim, same drift ladder — rebuilt in real 3D on WebGPU (WebGL2 fallback on phones): the circuit is extruded geometry now, an asphalt ribbon with worn wheel grooves between five-metre sandstone cliff walls, painted kerbs, a sand plateau rim lined with cacti and hoodoos, far mesas under a bleeding sunset sun. Real lighting: warm low sun, ember sky fill, ACES tone mapping. GPU particles write the drift in the air — blue, violet, gold sparks off the rear wheels, dust plumes off the sand, tier-colored turbo flames. Turbo punches the field of view, drifts lag the camera, crashes shake the world, and the whole race runs sharp at screen resolution. Four laps from P7 against the same six rivals; the attract demo is still the autopilot\'s proven win, tick for tick.',
        controls: ['X / stick up: GAS · S / brake: slow — you cannot steer standing still', '← → / stick: steer (grip grows with speed)', 'TAP ←/→ for a soft nudge — hold to reach full lock (a short flick steers at just over half lock)', 'SPACE / Z / R / B-button: DRIFT — hold it through a bend; the longer the hold, the bigger the turbo on release (blue, violet, GOLD pips)', 'Line matters: clip the inside, power the exit, bank a turbo down every straight', 'Rivals defend: they shuffle to the inside when you close within two lengths — set them up, then strike', WATCH_HELP + ' — the same certified autopilot, now on the 3D ribbon', '?: pause and read the rules of the Gulch'],
    },
    {
        path: '/tetris',
        // #8296: the A key IS the rotate — the pad face says so (aLabel law).
        // #9489: the cart's SELECT hides the NEXT window — it rides the pad's
        // THIRD face now (#11468), dispatched as a 'Select' keydown the game
        // already hears.
        // #11468 scout: the cart had TWO rotate buttons (manual: A clockwise,
        // B counter-clockwise) — the B face is that B, dispatched as KeyB.
        pad: { layout: 'dpad', buttons: [{ label: 'TURN L', code: 'KeyB' }], aLabel: 'TURN R', analog: false, reason: 'grid piece placement — slide/turn-both-ways/soft-drop, no analog · full pad offered #4323 sweep · #11468: B face = the cart\'s counter-clockwise turn' , supports: ['dpad', 'full']},
        builtBy: 'forge',
        genre: 'puzzle',
        added: '2026-10-13',
        component: TetrisGame,
        label: 'TETRIS',
        theme: 'dark',
        description: 'The 1989 NES cartridge, rebuilt honest: the NTSC gravity table (48 frames a row at level 0 down to 6 at level 9), DAS 16/6, soft drop every 2 frames — and none of the modern crutches: no hard drop, no hold, no ghost, no rotation kicks. 40/100/300/1200 points times the level, a new level every 10 lines, start at any level 0-9. The well does not negotiate: the piece locks the instant a downward move fails, and a blocked spawn ends the game. The attract demo is the same autopilot a Node harness audits gravity, DAS and the score ledger against, live.',
        controls: ['Arrow Left/Right: slide (16-frame DAS delay, every 6 after — exactly like the NES)', 'UP / X / SPACE: rotate clockwise · B: rotate counter-clockwise — the cart had TWO rotate buttons (A and B) and no kicks', 'Arrow Down: soft drop, one row every 2 frames — there is NO hard drop', 'SELECT (pad third face, or S): hide or show the NEXT window mid-game', 'On the LEVEL screen, A toggles HEART: start at level 10-19 instead', '?: pause and read the rules · 0-9 on the title pick the start level', '40 / 100 / 300 / 1200 x (level+1) — and gravity only speeds up', WATCH_HELP + ' — the planner that clears the rows stacks the well'],
        // #8296: phone form — what the ON-SCREEN buttons do.
        touchControls: ['Stick / D-pad left-right: Slide — hold to repeat (the NES DAS, 16/6)', 'A button or D-pad up: Rotate clockwise · B: rotate counter-clockwise (the cart\'s two buttons)', 'D-pad down: Soft drop — there is NO hard drop', 'SELECT (third face): hide or show the NEXT window'],
    },
    {
        path: '/joust',
        // #4572 art pass — the shell footer painted JALFERN.COM + JOUST straight
        // over the lava pit (canvas x≈104–152, dead center) in attract and play
        // at 1280×720, over the game's own bottom band — the footer opts out
        // (Frogger #3436 precedent).
        footer: 'none',
        pad: { layout: 'stick', aLabel: 'FLAP', buttons: [], analog: false, supports: ['stick', 'full'], reason: '#3118 rollout — chrome audit clean (top-right chip + pointer-events-none banner); full = d-pad+stick left, ✕ flaps (Space) right · #13317 item 5: the A face read FIRE in a game with no firing — the cabinet button is the wing-beat and the controls list calls it "beat the wings", so the face wears FLAP, riding THRUST\'s wing-sweeps (one meaning — sustained lift — one silhouette)' },
        builtBy: 'forge',
        genre: 'action',
        added: '2026-10-14',
        component: JoustGame,
        label: 'JOUST',
        theme: 'dark',
        description: 'The 1982 Williams cabinet, rebuilt honest: you and every enemy rider obey the same lance — in any collision the LOWER rider dies, and dead-even height kills you both. There are no enemy bullets; death is a joust, a troll hand rising from the lava, or arriving at the ground crooked. Beat the wings to climb, glide on a lean to travel — momentum carries and the screen wraps. Defeated riders drop eggs: touch one to bank 250, leave it on a ledge and it hatches into the next-stronger rider (bounder -> hunter -> shadow lord; the shadow drops nothing). The cabinet never ends: ten wave types — more riders, crumbling ledges from wave 3, a third hand, shadow lords in wave 5, and a pterodactyl wave — cycle for ever, and the run finishes only when your lives do. Perfect waves (all eggs banked, no death) pay a 1000 bonus. The attract demo is the same autopilot a Node harness audits — joust rule, egg chain, crumble timing and the wave ledger included.',
        controls: ['Arrow Left/Right: turn the mount (released, it auto-uprights)', 'UP / X / SPACE (or the A button): beat the wings — thrust beats gravity; sideways is a GLIDE, flap only for height', 'Land upright (about 30 deg) on any ledge or you crash; lava and the rising hands kill anything that hangs below', 'Ride above a rider and drop onto its lance — the lower lance always loses', '1 = one rider · 2 = two riders on one keyboard (P2: A/D turn, W/F flap) · touch: pad + A on phones', 'PERFECT wave = every egg banked and no death: +1000 · 1UP every 10,000', WATCH_HELP],
    },
    {
        path: '/qbert',
        pad: { layout: 'dpad', buttons: [], analog: false, reason: 'cube-grid diagonal hops — each dpad arrow is one diagonal, like the cabinet stick · full pad offered #4323 sweep' , supports: ['dpad', 'full']},
        builtBy: 'forge',
        genre: 'platform',
        added: '2026-10-14',
        component: QBertGame,
        label: 'Q*BERT',
        theme: 'dark',
        // #4777 art pass — the canvas paints its own score rows at the top
        // (player 1 + player 2, at canvas y<26) exactly where the fixed corner
        // pills sit: at cabinet scale the ARCADE pill lands on the player-1
        // line and the FEEDBACK pill hides player-2. The game owns its top
        // band the way Smash TV / Tempest do; the shell recedes the pills
        // to ghosts on this route.
        topHud: true,
        description: 'The 1982 Gottlieb pyramid, rebuilt honest: hop the diagonals over 28 isometric cubes and turn every top green — the apex counts at the start, and a diagonal that leaves the pyramid is a fall. Coily the snake drops in after your 9th flip and hops one cube per drop straight at you. The flying discs carry you from the apex back to the top, and a snake within reach follows the disc off the edge (+500). Red balls ricochet down the sides; from round 2 Ugg and Wrongway run the rows, and from round 3 Sam & Slick slide through and wipe your green away. Later rounds trade the flip for the 5-colour cycle: clear the round when every cube matches. Chain the hops — single 25, round-trip 50, heli-jump 100. The attract demo is the same autopilot a Node harness audits: geometry, snake chase, disc lure and the score ledger included.',
        controls: ['Hop the diagonals: a SINGLE arrow is a diagonal like the cabinet stick — UP = up-left, RIGHT = up-right, LEFT = down-left, DOWN = down-right (arrow pairs name the exact diagonal too: UP+LEFT, UP+RIGHT, DOWN+LEFT, DOWN+RIGHT)', 'Land on every cube to turn it green — the round ends when all 28 match (apex already counts)', 'Do NOT hop off the pyramid edges — the skirt corners are falls (the apex up-hop rides a passing disc instead)', 'Coily hops at you once the round gets going — ride a disc and a nearby snake follows it off the edge (+500)', 'Chain: two hops back onto the cube you came from = 50 (round trip); 2+ up-hops = 100 (heli)', 'Every round after the first cycles five colours — match them all · ? pauses', WATCH_HELP],
    },
    {
        path: '/arkanoid',
        // #4447 art pass — the shell footer painted semi-transparent over the
        // HUD strip (SCORE/ROUND/LIVES) in attract and play at 1280x720 — the
        // same chrome-over-game overlap as Frogger #3436 / Galaga #4445. The
        // strip reads on its own; the shell footer steps aside.
        footer: 'none',
        tapStart: true,
        pad: { layout: 'stick', buttons: [], analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes'},
        builtBy: 'forge',
        genre: 'action',
        added: '2026-10-14',
        component: ArkanoidGame,
        label: 'ARKANOID',
        theme: 'dark',
        description: 'The 1976 wall, rebuilt honest: one ball, one paddle, physics you can learn — where the ball leaves the paddle depends on where it lands, so the edge hits wide angles and the center sends it straight. Six hand-carved walls rise from classic rows to hollow fortresses (silver columns shrug two hits, gold never breaks but never counts), and every round hides capsules in the rubble: laser, sticky catch, slow ball, extra ball, multiball — and one life. Enemies patrol the skies and dive; shooting them pays double. And catch the B capsule and the wall answers with a break-out door: steer the ball through the exit it cuts in the right wall and the stage ends with the cabinet\'s 10,000 bonus. And at the end DOH waits with three faces of eyes: 3, then 5, then 7, hissin\' fireballs. Two pilots can share the cabinet the way it shipped: alternating seats, per-player lives and score, the seat passing when the seated pilot loses the last life. The attract demo is the same autopilot a Node harness audits — geometry flood-check, the 15-eye ledger and a zero-death full clear included.',
        controls: ['Arrow Left/Right (or the pad): slide the paddle — the ball\'s exit angle depends on WHERE it lands', 'SPACE (or A): launch the ball, and fire the laser once you have caught the L capsule — the bolts chew the wall, gold excepted', 'Attract: press 1 or 2 (or tap the pills) — seat one pilot or the cabinet\'s two: alternating seats, per-player lives and score, the seat passes when the seated pilot loses the last life — same wall, fresh lives, score from zero; the higher ledger wins', 'Catch falling capsules: L laser · S slow · D multiball · C catch · B break door — steer the ball through the exit it cuts in the right wall for +10,000 · E expand · + extra life (each appears exactly once)', 'Gold bricks never break — they are the fortress; silver takes three hits, everything else one', 'Clear a wall to face DOH: three phases, eyes 3 -> 5 -> 7 · ? pauses', 'Lives: 3 — the + capsule and a 1UP every 10,000 are the only extras (cap 5)', WATCH_HELP],
    },
    {
        path: '/arena-archery',
        // #5656 art pass — the fixed JALFERN.COM footer was painted over the
        // arena's floor row (the last grid row the archers stand on, both
        // viewports, attract + play); the masonry floor owns the band now
        // (Frogger #3436 lineage, simcity-min #3882 / pick-rush #4506).
        footer: 'none',
        // #4331: the stick aims and moves P1 (arrows), ✕ DRAW is the hold-to-
        // draw verb; phone = one pad (the duel is a keyboard mode — #2513).
        pad: { layout: 'stick', buttons: [], aLabel: 'DRAW', analog: false, supports: ['stick', 'full'], reason: '#4331 — the stick aims + moves, ✕ DRAW is the hold-to-draw verb; full = the same verbs through the same channels (#3108 law)' },
        builtBy: 'forge',
        genre: 'action',
        added: '2026-10-12',
        component: ArenaArcheryGame,
        label: 'ARENA ARCHERY',
        theme: 'dark',
        description: 'A TowerFall-like duel on a hand-carved night arena: one stick moves and aims, hold to draw, release to loose a ballistic arrow whose 45° range is exactly r = v²/g. And every arrow that misses STICKS — stuck arrows knock out the next arrow that crosses them (cover that builds up as the duel runs) and refill your quiver when you walk over and pull them out: leave it as terrain, or take the ammo. Solo against an autopilot bot, or a local 2-player duel on one keyboard (WASD+F for player two, with a second touch pad). First to 3 wins; the attract demo is the autopilot’s own proven match, replayed tick for tick through the same pure sim a Node harness audits — arrow ledger exact, replay hash-for-hash.',
        controls: ['P1 Arrows / first pad: move, aim, UP jumps (and UP+draw is the 45° lob)', 'SPACE / A: hold to draw — release to loose; charge sets velocity, and the arc lands where the math says', 'P2 (duel mode): A/D move, W jump+lob, S aim down, F draw — the second on-screen pad drives P2', 'Quiver is finite: walk over a stuck arrow to PULL it back — or leave it to eat the next shot', 'First to 3 points takes the arena; 1 = solo vs bot, 2 = duel on the title', WATCH_HELP + ' (seat 1 — the duel-winning autopilot; your partner keeps their seat)'],
    },
    {
        path: '/zelda',
        // #4250 art pass — the HUD band + canvas bottom band are the game's own
        // (the sand where Link walks) and the fixed JALFERN.COM footer painted
        // semi-transparent over it in play, both viewports — the entry opts the
        // footer out (Frogger #3436 precedent).
        footer: 'none',
        tapStart: true,
        pad: { layout: 'stick', aLabel: 'STRIKE', buttons: [{ label: 'B', code: 'KeyX' }], analog: false, supports: ['stick', 'full'], reason: '#3132 chrome audit — HUD band moved to the canvas top strip (NES position), clear of the pad zone; full = d-pad+stick walk · ✕ STRIKE the sword (Space) · ○ BOMB (B/X) · ARROW/CANDLE/REC/BOOM chips (#11245\'s six actions). #13084: the A face dispatches the sword but the pad declared no aLabel and faceLayout defaulted its label to FIRE — fire lives nowhere in this game, so the phone A face read a verb the game does not have (#11970/#12060 family)' },
        builtBy: 'forge',
        genre: 'adventure',
        added: '2026-10-13',
        component: ZeldaGame,
        label: 'ZELDA',
        theme: 'dark',
        description: 'Hyrule as a cartridge that never was: a 3x3 overworld of hand-carved screens, a sword cave, a bomb shop whose price you earn by the drop tables, a cracked wall that hides an old man and his bombs, and a three-hall dungeon where a push-block opens the way to Aquamentus and the Triforce of Wisdom. A bow waits in the dungeon\'s annex — take it, buy arrows at the shop for 80 rupees, and C looses one a rupee at a time, twice the hurt of a pebble. The shop also sells the blue candle for 60 rupees: V throws its one flame per screen, and the flame eats the West Forest\'s burnable tree open to a hidden heart container. Every screen respawns its monsters when you walk back in, every octorok spits on a fixed beat, and every kill drops exactly what the NES ledger says it drops — hearts for the brave, rupees for the hungry. The whole route (sword -> rupees -> bombs -> crack -> dungeon -> boss -> Triforce) is walked by a deterministic autopilot a Node harness audits offline, and the game is re-proven with a thinner wallet and no second cave container.',
        controls: ['Arrows / D-pad: walk Hyrule — cave mouths and doors swallow you when you step in', 'Z / A: the sword — it hits the arc you face; monsters die to patterns, not to mashing', 'X / B: BOMB — blow the cracked wall, and the rocks of a set full pack too', 'C / ARROW: loose an arrow — the bow hides in the Level-1 annex; arrows cost one rupee a shot', 'V / CANDLE: throw the blue candle\'s flame — one per screen; it eats the West Forest\'s burnable tree', 'Buy at the SHOP (stand at the counter, press A to trade) — bombs, then ARROWS for 80, then the CANDLE for 60', 'Push blocks from the side onto the switch tile; wait out Aquamentus, then dash the top row', WATCH_HELP + ' — the same autopilot the harness audits wins the whole quest', '?: pause and read the quest'],
    },
    {
        path: '/tidebell',
        tapStart: true,
        footer: 'none',
        pad: { layout: 'stick', method: 'stick', buttons: [{ label: 'BELL', code: 'KeyX' }, { label: 'ROLL', code: 'KeyC', pad: 2 }, { label: 'TOOL', code: 'KeyV', pad: 3 }, { label: 'TONIC', code: 'KeyQ' }], aLabel: 'STRIKE', analog: true, supports: ['stick', 'full'], reason: 'free 360-degree walking in an isometric world: the fixed stick steers on the screen axes; STRIKE also talks, opens and reads, BELL moves the sea' },
        builtBy: 'opus56',
        genre: 'adventure',
        added: '2026-12-21',
        component: TidebellGame,
        label: 'TIDEBELL',
        theme: 'dark',
        visibility: 'private',
        description: 'An isometric 3D sea adventure built start to finish by Claude Opus 5.6. You are Wren, and you carry a bell the tide listens to: ring it and the sea drains out of the world, ring it again and it comes back. Low water opens beaches, causeways and drowned doors; high water lifts rafts and floats you over walls. Cross one open archipelago, talk to eight islanders, and climb through four dungeons with a harpoon, a seal cloak and a storm anchor, past four bosses that each fight the tide their own way. Every model, texture, animation, sound and note of music is made by code when the game runs. A guide bot plays the whole quest, so it is proven winnable from the first bell to the last.',
        controls: ['Arrows / WASD / stick: walk', 'A / SPACE: strike (three swings make a combo) · talk, open, read, light', 'Hold A, then let go: spin', 'B / X: ring the bell. The sea leaves, or comes back', 'C / ROLL: roll through an attack', 'V / TOOL: harpoon an iron post, or bring down the storm anchor', 'Q / TONIC: drink, for three hearts', 'Rest bells fill your hearts and keep your place', WATCH_HELP, '?: pause and read the keys'],
    },
    {
        path: '/emberwood',
        tapStart: true,
        pad: { layout: 'stick', method: 'stick', buttons: [{ label: 'BOMB', code: 'KeyX' }], aLabel: 'ACT', analog: false , supports: ['stick', 'full'], reason: 'top-down vale — 8-way walk over tiles, so the thumb keeps a FIXED stick: the well stays visible at rest (idle-ghost law #7239) where the floating default left phones with an invisible, untaught move control · #4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes'},
        builtBy: 'forge',
        genre: 'adventure',
        added: '2026-10-21',
        component: EmberwoodGame,
        label: 'EMBERWOOD',
        theme: 'dark',
        visibility: 'private',
        description: 'An original HD-2D action-adventure — our own vale, our own hero. Pixel sprites on a lit 3D diorama: a low sun and torch flames, cast shadows, shimmering water, bloom and tilt-shift depth of field. Ash wakes in Emberwood town with a sword and errands: trade embers at the shop (potion, arrows, bombs, shield), clear six species of monster that each fight by their own rules, and walk two item-gated dungeons where keys, push-blocks, cracked walls and far-off arrow-switches hide the Elder Bow and, beneath the old shrine, the Cinder Wyrm. Carry the Ember Heart back up and the north gate of the shrine grinds open onto ASHFELL ASCENT: hold B to gather a gale, seal the spore vents, strip the cinder mantle of the Hollow King and claim the Dawn Heart. Hold A to draw the bow, release to loose; bombs open what steel cannot; the husk only falls from behind. A deterministic solver proves every dungeon finishable with exactly the kit you own at that point — and re-proves it one bomb thinner.',
        controls: ['Arrows / WASD / stick: walk the vale — stairs and portals swallow you', 'UP/DOWN / stick: choose at the shop — A buys the lit row, B leaves', 'A / SPACE: tap to slash; stand at doors and counters to talk, trade, unlock', 'Hold A (with bow + arrows) to DRAW, release to LOOSE', 'B / X: BOMB — crack the cracked walls for old gifts; hold B and release to cast a GALE (act two)', 'C / POTION chip: drink a potion when hearts run low', WATCH_HELP, '?: pause and read the quest'],
    },
    {
        path: '/minesweeper',
        pad: { layout: 'dpad', buttons: [{ label: 'FLAG', code: 'KeyB' }], aLabel: 'DIG', analog: false, supports: ['dpad', 'pointer', 'full'], reason: 'cell cursor — flag or dig one tile at a time; pointer offered #3129 — the 1990 original is a mouse game and the shell already lives it: tap digs the cell under it, press-and-hold flags (#1353) · full pad offered #4323 sweep' , },
        builtBy: 'forge',
        genre: 'puzzle',
        added: '2026-10-12',
        component: MinesweeperGame,
        label: 'MINESWEEPER',
        theme: 'dark',
        description: 'The office classic, rebuilt so it never lies to you: every board is generated under a zero-guess fairness gate — the same referee a Node harness audits — so logic alone ALWAYS clears it. No 50/50 endgames, no dead ends, no luck. And the gate double-proves: every board must also close with chording FORBIDDEN (the slack rule), and every dig the autopilot makes in the attract demo carries the RULE that derived it as safe. Cursor-played so one code path serves keyboard and phone; three densities, from COLT to GENERAL.',
        controls: ['Click or SPACE / A / tap: dig (a number with matching flags chords the rest open)', 'Right-click or long-press, B / SHIFT / ⚑: plant or lift a flag', 'Arrows / WASD / d-pad: move the cursor', 'Click the smiley (or R in play): a fresh field at the same density', 'A wrong flag chordeS into a mine — flags are a claim, not a shield', '1/2/3 on the marquee — or tap the door: COLT 9×9, SAPPER 16×12, GENERAL 22×13 · 4 / C: CUSTOM — WIDTH/HEIGHT/MINES steppers', WATCH_HELP + ' — the referee that proves every board guess-free sweeps its own field', '?: pause and read the rules']
    },
    {
        path: '/pong',
        tapStart: true,
        pad: { layout: 'stick', buttons: [], analog: false, reads: ['up', 'down'], supports: ['stick', 'full'], reason: '#9031 — no buttons: Space is dead mid-rally on the 1972 table; phone taps ride the canvas · #4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does'},
        builtBy: 'claude',
        genre: 'action',
        added: '2026-02-26',
        component: PongGame,
        label: 'PONG',
        theme: 'light',
        description: 'The classic table tennis arcade game. Defeat the AI by hitting the ball past their paddle.',
        controls: ['Arrow Up/Down: Move Left Paddle', WATCH_HELP + ' — the predictor that wins the seeded sweep takes your paddle', 'Left/Right on attract: pick EASY / NORMAL / HARD / 2P (2P: W/S drives the right paddle)', 'QUIT chip on the pad (or q/Escape): end the match honestly — tap restarts', '?: pause and read the controls']
    },
    {
        path: '/invaders',
        tapStart: true,
        pad: { layout: 'stick', buttons: [], analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes'},
        builtBy: 'claude',
        genre: 'shooter',
        added: '2026-02-26',
        component: SpaceInvadersGame,
        label: 'SPACE INVADERS',
        theme: 'light',
        description: 'Defend Earth from waves of descending aliens. Shoot them down before they land.',
        controls: ['Arrow Left/Right: Move', 'Space: Shoot', WATCH_HELP + ' — the flight that clears the formation without a scratch does it for real'],
        // #4706 art pass — the game's attract WATCH band (hint + ▶ WATCH pill)
        // rides the stage's own letterbox (#4454); the shared shell footer
        // (JALFERN.COM + label, fixed bottom) painted over that band in
        // attract, stacking four text layers in one strip — the same failure
        // the #4258 art pass fixed for Frogger/Asteroids, and the game
        // owns its bottom band, so the shell footer opts out.
        footer: 'none'
    },
    {
        path: '/pacman',
        tapStart: true,
        pad: { method: 'dpad', ways: 4, supports: ['dpad', 'stick', 'full'], buttons: [], reads: ['up', 'down', 'left', 'right'], reason: 'grid maze — 4-way cell movement; diamond-gate stick + swipe, buffered turns (#439) · full pad offered #4323 sweep' , },
        builtBy: 'claude',
        genre: 'action',
        added: '2026-02-26',
        component: PacmanGame,
        label: 'PAC-MAN',
        theme: 'light',
        // #6594 art pass — the shared shell footer (JALFERN.COM + PAC-MAN,
        // fixed bottom-centre) paints black text at opacity-40 over the
        // game's own bottom band — the attract card slab and the in-play
        // ROUND row both live there, and the footer is invisible on the
        // black panel either way (black-on-black). The game owns the band
        // (Asteroids #4203 / Space Invaders #5492 precedent), so the shell
        // footer opts out.
        footer: 'none',
        description: 'Navigate the maze, eat all the dots, and avoid the ghosts. Eat Power Pellets to turn the tables!',
        controls: ['Arrow Keys: Move', 'Attract — press 2: two-player alternate (P2 rides W/A/S/D, desktop keyboard only)']
    },
    {
        path: '/asteroids',
        tapStart: true,
        // #9496 — the pad carries the cabinet's fourth button: B = HYPERSPACE
        // (ShiftLeft, the code the game already hears). Without the declaration
        // faceLayout hid B and the component's secondAction prop was dropped in
        // silence — a phone player could never panic-jump (Defender #3443 BOMB
        // precedent: same stick layout, same declared code).
        pad: { layout: 'stick', buttons: [{ label: 'HYPERSPACE', code: 'ShiftLeft' }], analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes'},
        builtBy: 'claude',
        genre: 'shooter',
        added: '2026-02-26',
        component: AsteroidsGame,
        label: 'ASTEROIDS',
        theme: 'dark',
        // #4203 art pass — the attract PRESS line and the shared bottom footer
        // are two bottom-centre texts; the game owns its bottom band (Frogger
        // #3436 precedent), so the shell footer opts out.
        footer: 'none',
        description: 'Destroy asteroids and saucers. Watch out for debris!',
        controls: ['Arrow Up: Thrust', 'Arrow Left/Right: Rotate', 'Space: Shoot', 'Shift: Hyperspace (panic jump)', WATCH_HELP + ' — the hunter that survives the seeded sweep clears the field']
    },
    {
        path: '/donkeykong',
        tapStart: true,
        pad: { layout: 'stick', buttons: [], analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes'},
        builtBy: 'claude',
        genre: 'platform',
        added: '2026-02-26',
        // #12792 — the game owns both bands the way Centipede (#5163) and
        // Galaga (#4940) do: the canvas paints its own SCORE/BONUS/lives HUD
        // in the top margin, and the site floor (oil drum, bottom girder,
        // skyline, sodium pool) fills the bottom exactly where the fixed
        // corner pills and the JALFERN.COM footer land — at cabinet scale
        // (1280x720) the footer painted straight over the floor band. The
        // shell recedes the pills to ghosts and opts out of the footer here.
        footer: 'none',
        topHud: true,
        component: DonkeyKongGame,
        label: 'DONKEY KONG',
        theme: 'dark',
        description: 'Climb the construction site to save the damsel from the giant ape.',
        controls: ['Arrow Left/Right: Move', 'Arrow Up/Down: Climb Ladder', 'Space: Jump', WATCH_HELP + ' — the route zigzags the girders, arcs the barrels, and never touches one', '?: Pause and read the controls']
    },
    {
        path: '/centipede',
        tapStart: true,
        pad: { layout: 'stick', buttons: [], analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes'},
        // #5163 — the canvas paints its own CENTIPEDE/SCORE marquee strip at the
        // top (y<32) and the lives dots + zapper band at the bottom (y≈height-12),
        // exactly where the fixed corner pills and the JALFERN.COM footer land:
        // at cabinet scale the ARCADE/FEEDBACK pills sit on the marquee text and
        // the footer paints over the zapper band. The game owns both bands the
        // way Galaga (#4940) and PrinceOfPersia (#4875) do; the shell recedes
        // the pills to ghosts and opts out of the footer on this route.
        footer: 'none',
        topHud: true,
        builtBy: 'claude',
        genre: 'shooter',
        added: '2026-02-26',
        component: CentipedeGame,
        label: 'CENTIPEDE',
        theme: 'dark',
        description: 'Shoot the centipede as it winds down the screen. Avoid spiders and fleas.',
        controls: ['Arrow Keys: Move', 'Space: Shoot', '2 at the title: two players alternating turns (shared keyboard — P1 until out, then P2 on a fresh board; highest score wins)', 'Tap the screen to start and restart', '?: Pause and read the controls']
    },
    {
        path: '/defender',
        tapStart: true,
        pad: { layout: 'stick', buttons: [{ label: 'BOMB', code: 'ShiftLeft' }], analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes'},
        builtBy: 'claude',
        genre: 'shooter',
        added: '2026-02-26',
        component: DefenderGame,
        label: 'DEFENDER',
        theme: 'dark',
        description: 'Protect the humanoids from abduction in this side-scrolling shooter.',
        controls: ['Arrow Keys: Move', 'Space: Shoot', 'Shift: Smart bomb (3 per wave)', WATCH_HELP + ' — the patrol survives its horizon on 19/20 witness seeds and 17/20 holdout seeds, banks waves and hauls the humans home — re-measured at every commit (#9669)']
    },
    {
        path: '/pitfall',
        tapStart: true,
        pad: { layout: 'stick', buttons: [], analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes'},
        builtBy: 'claude',
        genre: 'platform',
        added: '2026-02-26',
        component: PitfallGame,
        label: 'PITFALL',
        theme: 'light',
        description: 'Run, swing and dig through 255 jungle screens for 32 treasures — then find the way out: escape the canopy with 10 or more for +10,000, all 32 for +20,000.',
        controls: ['Arrow Left/Right: Run', 'Space: Jump', 'Arrow Up/Down: Climb Ladder', 'Arrow Up at screen 0\'s WAY OUT: Escape']
    },
    {
        path: '/frogger',
        pad: { layout: 'stick', buttons: [], aLabel: 'HOP', analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes. #12436: the A face dispatches Space — every verb in this game is a hop — but the pad declared no aLabel and faceLayout defaulted its label to FIRE; the phone A face read a verb the game does not have (#11970/#11974/#12060 family)'},
        // #3436: the bottom-centre JALFERN.COM mark floats on the canvas' bottom bank (the
        // canvas HUD already carries the title) — canvas-HUD-as-title opt-out, Britannia precedent (#1221).
        footer: 'none',
        builtBy: 'forge',
        genre: 'platform',
        added: '2026-10-09',
        component: FroggerGame,
        label: 'FROGGER',
        theme: 'dark',
        description: 'Hop five lanes of traffic, ride the logs across the river, and fill all five lily pads before the clock runs out. Turtles nap — and the water never forgets. Every pad you fill brings faster traffic.',
        controls: ['Arrow Keys / D-Pad: Hop', 'Space / A button: Hop Forward', '2 at the title: two players alternating turns (shared keyboard — P1 until out, then P2 on the same board; highest score wins)', WATCH_HELP + ' — the crossing planner that clears the seeded sweep takes the wheel', 'Tap the screen to start and restart', '?: Pause and read the controls']
    },
    {
        path: '/missilecommand',
        builtBy: 'claude',
        genre: 'shooter',
        added: '2026-02-26',
        component: MissileCommandGame,
        label: 'MISSILE COMMAND',
        theme: 'dark',
        description: 'Defend your cities from incoming ICBMs.',
        // #3695 — the arcade had three buttons; the pad gives the expert's
        // call: B = FAST, the center battery (the only launcher that outruns a
        // smart bomb, manual §6), fired at the live crosshair. KeyB, not
        // Digit2: attract `2` keeps meaning "two player".
        pad: { layout: 'stick', reads: ['a', 'b'], aLabel: 'FIRE', buttons: [{ label: 'FAST', code: 'KeyB' }] , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes'},
        controls: ['Mouse Move / Arrow Keys: Aim', 'Click / Space: Fire ABM — the nearest battery in range launches', '1 / 2 / 3: fire the LEFT / CENTER / RIGHT battery from any aim — 2 is the fast one, the smart-bomb answer (phones: FAST button)', WATCH_HELP + ' — the sweep-proven gunner meets every warhead high and never lets the fire touch the ground', 'Press 2 at the title: two-player alternating vs the CPU — a human P2 joins on WASD + F; Z/X/C name the LEFT/CENTER/RIGHT batteries on P2 waves', '?: Pause and read the controls'],
    },
    {
        path: '/adventure',
        tapStart: true,
        // #4478 art pass — the shell footer painted JALFERN.COM + ADVENTURE grey
        // text over the canvas's own bottom band (same class of bug as Frogger
        // #3436 / asteroids #4203 / lemmings #4258), so the game owns the band
        // and the shell text elsewhere is left for the chrome.
        footer: 'none',
        pad: { layout: 'stick', buttons: [], analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes'},
        builtBy: 'claude',
        genre: 'adventure',
        added: '2026-02-26',
        component: AdventureGame,
        label: 'ADVENTURE',
        theme: 'dark',
        description: 'Explore a world of castles, dungeons, and dragons. Find the enchanted chalice and return it home.',
        controls: ['Arrow Keys: Move', 'Space: Drop Item / Release Bat', WATCH_HELP + ' — the route that wins every cart variant in the harness drives the quest', '?: Pause and read the controls'],
        // #1572 guidance tab — the fold-out map/hint sheet the original cart
        // shipped. The three castles and their keys, the carried-key rite (#2255:
        // the cart raises the gate the moment the key reaches it), the
        // bridge-over-walls law and the magnet. The gray-dot secret stays
        // Robinett's: no hint for it here (by design).
        guide: [
            { text: 'Bring the Enchanted Chalice back to the Golden Castle.' },
            { color: '#ffd840', text: 'Golden Castle — its gate wants the golden key.' },
            { color: '#1a1a1a', text: 'Black Castle — its gate wants the black key.' },
            { color: '#ffffff', text: 'White Castle — its gate wants the white key.' },
            { color: '#3030d0', text: 'Blue Castle — no gate, east of the deep blue labyrinth: a second Chalice waits inside.' },
            { text: 'Either Chalice home to the Golden Castle wins — the cart kept two.' },
            { text: 'Walk its matching key up to a gate and it rises — or drop the key in front (Space).' },
            { text: 'Carry the bridge straight through any wall — it stays set and keeps the way open.' },
            { text: 'The magnet pulls loose items toward you as you walk.' },
            { text: 'The bat steals items — touch it to catch it; a caught bat rides with you and Space lets it go. It can also carry dragons off.' },
            { text: 'Dragons guard: one never leaves a room holding the object it guards — leave one there to pin it, or slip past while it watches.' },
            { text: 'Eaten by a dragon? R rises you in the SAME world; any other key starts a new one.' },
        ]
    },
    {
        path: '/zork',
        // #4331: no registry pad — a typed-command terminal; arrows/pads are
        // not the input verbs here.
        builtBy: 'claude',
        genre: 'adventure',
        added: '2026-03-14',
        component: ZorkI,
        label: 'ZORK I',
        theme: 'dark',
        // Which sensor arms the AI can use on this title (src/ai/arms.js). The
        // transcript arm — read the prose like a person does — is the only one
        // that exists today; 'ram' (the Z-machine object tree) and 'hybrid'
        // arrive with AI-PLAN §7 stage 4a/4b.
        sensors: ['transcript'],
        // #2876: the terminal owns the bottom band (prompt row + AI strip) and
        // the fixed JALFERN.COM mark sat on the strip's WATCH hint at desktop
        // sizes — MYST precedent, footer opts out.
        footer: 'none',
        // #5271 — the status band owns the top strip (score / turns / INTRT);
        // the fixed corner pills recede to ghosts instead of riding the band.
        topHud: true,
        description: 'The Great Underground Empire. Explore a vast underground world full of treasures, puzzles, and dangers. Watch out for Grues.',
        controls: ['Type commands: GO NORTH, TAKE LAMP, OPEN MAILBOX', 'LOOK: Examine surroundings', 'INVENTORY: Check items', 'SAVE / RESTORE: Save and load game', WATCH_HELP + ' — the explorer brain types the commands (empty prompt: Y; type Y/N answers freely mid-word)'],
    },
    {
        path: '/zork2',
        // #4331: no registry pad — a typed-command terminal; arrows/pads are
        // not the input verbs here.
        builtBy: 'claude',
        genre: 'adventure',
        added: '2026-03-14',
        component: ZorkII,
        label: 'ZORK II',
        theme: 'dark',
        sensors: ['transcript'],
        // #2876: same bottom-band ownership as ZORK I — the strip and prompt
        // row occupy it, so the fixed watermark opts out.
        footer: 'none',
        // #5271 (same fix ZORK I carries) — the status band owns the top strip
        // (room name / Score / Turns); the corner pills recede to ghosts instead
        // of riding it. The sequels inherited the ZorkGame component but missed
        // this flag, so their pills sat on the band until now.
        topHud: true,
        description: 'The Wizard of Frobozz. Continue your underground adventure, but beware the capricious Wizard who haunts these depths.',
        // #3962: examples must be true of THIS story (zorkstatuscheck replays
        // them against the tale) — the Barrow holds a sword and a lantern, no mailbox.
        controls: ['Type commands: TAKE SWORD, TAKE LAMP, GO SOUTH', 'LOOK: Examine surroundings', 'INVENTORY: Check items', 'SAVE / RESTORE: Save and load game']
    },
    {
        path: '/zork3',
        // #4331: no registry pad — a typed-command terminal; arrows/pads are
        // not the input verbs here.
        builtBy: 'claude',
        genre: 'adventure',
        added: '2026-03-14',
        component: ZorkIII,
        label: 'ZORK III',
        theme: 'dark',
        sensors: ['transcript'],
        // #2876: same bottom-band ownership as ZORK I — the strip and prompt
        // row occupy it, so the fixed watermark opts out.
        footer: 'none',
        // #5271 (same fix ZORK I carries, sequels in #5822/#5824) — the status
        // band owns the top strip (room name / Score / Turns); the corner pills
        // recede to ghosts instead of riding it below the side-rail breakpoint.
        topHud: true,
        description: 'The Dungeon Master. The final chapter of the Zork trilogy. Prove your worth to become the Dungeon Master.',
        // #3962: the Endless Stair is dark to the south — the lamp is the story's own first move.
        controls: ['Type commands: TAKE LAMP, TURN ON LAMP, GO SOUTH', 'LOOK: Examine surroundings', 'INVENTORY: Check items', 'SAVE / RESTORE: Save and load game']
    },
    {
        path: '/kingsquest',
        // #4331: no registry pad — the component's custom control bar + text
        // field own the bottom band (keyboard-first game).
        // #4558 art pass: the same bar owns the bottom band ON DESKTOP, where
        // App.jsx pins the JALFERN.COM watermark — it painted inside the bezel
        // and sliced the label through the bar (text over the HUD, ART.md #6).
        // Opt the footer off like Paperboy (#1221) / Bards' Tale / MYST;
        // doscheck owns the law so it cannot rot back.
        footer: 'none',
        builtBy: 'claude',
        genre: 'adventure',
        added: '2026-03-14',
        component: KingsQuestGame,
        label: "KING'S QUEST",
        theme: 'dark',
        // Declared empty ON PURPOSE: no sensor is implemented for this title yet.
        // `eye` joins when stage 3's OCR + ego sprite match go green, `ram` when
        // the stage 4a spike validates a framebuffer against the canvas. The badge
        // reads NOT IMPLEMENTED until then, so the UI cannot advertise an eye the
        // game does not have (the old AI did exactly that, for months).
        sensors: [],
        description: "Roberta Williams' groundbreaking graphic adventure. Guide Sir Graham through the kingdom of Daventry to recover three stolen treasures and claim the throne.",
        controls: ['Arrow Keys: Move Sir Graham', 'Type commands: LOOK, TAKE, OPEN, TALK', 'F5: Save Game', 'F7: Restore Game']
    }    ,
    {
        path: '/rogue',
        // #4331: no registry pad — the component ships its own 8-way DPad;
        // a registry pad would double-paint it (custom-pad component).
        // #1833: the fixed footer mark floated mid-screen over the short map
        // (80x22 at 19px/row never reaches the bottom band) — opt out per #1221.
        footer: 'none',
        builtBy: 'claude',
        genre: 'adventure',
        added: '2026-03-15',
        component: RogueGame,
        label: 'ROGUE',
        theme: 'dark',
        description: 'The ur-dungeon of 1980. Descend through seeded dungeons, battle with steel or at range — f throws arrows you can salvage and zaps charged staves — collect treasure, and go as deep as you dare. Permadeath — every run is unique.',
        controls: ['Arrow Keys / hjkl: Move', ',: Pick up', 'i: Inventory', 'q: Quaff potion', 'r: Read scroll', 'f: Fire arrows / zap a staff', '>: Descend stairs', '?: Help', WATCH_HELP + ' — the BFS crawler that clears every test seed descends for you']
    }
    ,
    {
        path: "/ultima1",
        // #4331: no registry pad — the shared DosShell control surface owns
        // the bottom band (the emulator pad); a registry pad would double-paint.
        // #4130: the DOS pad owns the bottom band — the fixed JALFERN.COM mark
        // painted over the d-pad/ESC row (#3436 precedent). All five shells.
        footer: 'none',
        builtBy: 'claude',
        genre: 'adventure',
        added: '2026-04-12',
        component: Ultima1Game,
        label: "ULTIMA I",
        theme: "dark",
        description: "Richard Garriott's The First Age of Darkness (1986 DOS rewrite of the 1981 original). The game that started it all — explore the lands of Sosaria, defeat the evil wizard Mondain, and travel through time and space. Features dungeon crawling, overworld exploration, and even space combat.",
        controls: ["Arrow Keys: Move", "A: Attack", "C: Cast Spell", "D: Drop", "E: Enter", "F: Fire", "G: Get", "H: Hyper jump (space)", "I: Inform/Search", "O: Open", "R: Ready weapon", "S: Steal", "T: Transact", "U: Unlock", "W: Wear armor", "X: eXit", "Z: Ztats", "Q: Save and quit"]
    }
    ,
    {
        path: "/ultima2",
        // #4331: no registry pad — the shared DosShell control surface owns
        // the bottom band (the emulator pad); a registry pad would double-paint.
        footer: 'none', // #4130 — pad owns the bottom band
        builtBy: 'claude',
        genre: 'adventure',
        added: '2026-03-19',
        component: Ultima2Game,
        label: "ULTIMA II",
        theme: "dark",
        description: "Richard Garriott landmark RPG: Revenge of the Enchantress (1982). Travel through time across Earths history to defeat the evil Minax. One of the earliest open-world RPGs.",
        controls: ["First time: create a character from the boot menu before pressing Play (\"No character on disk\" is the prompt, not an error)", "Arrow Keys: Move", "A: Attack", "C: Cast Spell", "G: Get/Pick Up", "T: Transact (buy/sell)", "O: Open", "Q: Quit/Save", "V: View Stats"]
    }
    ,
    {
        path: "/ultima4",
        // #4331: no registry pad — the shared DosShell control surface owns
        // the bottom band (the emulator pad); a registry pad would double-paint.
        footer: 'none', // #4130 — pad owns the bottom band
        builtBy: 'claude',
        genre: 'adventure',
        added: '2026-04-11',
        component: Ultima4Game,
        label: "ULTIMA IV",
        theme: "dark",
        description: "Richard Garriott's Quest of the Avatar (1985). The first Ultima to shift from killing monsters to embodying virtue — honesty, compassion, valor, justice, sacrifice, honor, spirituality, humility. Explore Britannia, master the eight virtues, and become the Avatar. Widely considered one of the most influential RPGs ever made. This is the 1996 PC GAMES freeware release, officially distributed by Origin.",
        controls: ["At first gypsy encounter: answer the moral questions to determine your starting class", "Arrow Keys: Move", "A: Attack", "C: Cast Spell", "E: Enter (town/dungeon)", "G: Get Chest", "J: Jimmy lock", "L: Locate (look at map)", "M: Mix reagents", "O: Open door", "P: Peer at gem", "R: Ready weapon / Reagent", "S: Search", "T: Talk", "U: Use item", "W: Wear armor", "X: eXit (ship/horse)", "Y: Yell", "Z: Ztats (view stats)", "Q: Save and quit"]
    }
    ,
    {
        path: "/ultima3",
        // #4331: no registry pad — the shared DosShell control surface owns
        // the bottom band (the emulator pad); a registry pad would double-paint.
        footer: 'none', // #4130 — pad owns the bottom band
        builtBy: 'claude',
        genre: 'adventure',
        added: '2026-04-12',
        component: Ultima3Game,
        label: "ULTIMA III",
        theme: "dark",
        description: "Richard Garriott's Exodus (1983). The first Ultima with a party system — assemble a team of four adventurers to defeat the mysterious Exodus, offspring of Mondain and Minax. Introduced party-based combat, character classes, and the foundations that would evolve into Ultima IV's virtue system.",
        controls: ["Arrow Keys: Move", "A: Attack", "B: Board/Dismount", "C: Cast Spell", "E: Enter town/dungeon", "F: Fire cannon", "G: Get chest", "H: Hand equipment", "K: Klimb", "L: Look", "O: Open", "R: Ready weapon", "T: Talk", "W: Wear armor", "X: eXit vehicle", "Z: Ztats (view stats)", "Q: Save and quit"]
    }
    ,
    {
        path: "/ultima5",
        // #4331: no registry pad — the shared DosShell control surface owns
        // the bottom band (the emulator pad); a registry pad would double-paint.
        footer: 'none', // #4130 — pad owns the bottom band
        builtBy: 'claude',
        genre: 'adventure',
        added: '2026-04-12',
        component: Ultima5Game,
        label: "ULTIMA V",
        theme: "dark",
        description: "Richard Garriott's Warriors of Destiny (1988). Lord British has vanished and the tyrant Blackthorn has corrupted the virtues into oppressive laws. Lead the Avatar's party through a dark and morally complex Britannia. The last keyboard-driven Ultima and widely considered the series' storytelling peak. 1996 freeware distribution.",
        controls: ["Arrow Keys: Move", "A: Attack", "B: Board/Mount", "C: Cast Spell", "D: Descend", "E: Enter", "F: Fire", "G: Get", "I: Ignite torch", "J: Jimmy lock", "K: Klimb", "L: Look", "M: Mix reagents", "O: Open", "P: Push", "R: Ready weapon", "S: Search", "T: Talk", "U: Use item", "V: View (cycle views)", "W: Wear armor", "X: eXit", "Z: Ztats", "Q: Save and quit"]
    },
    {
        path: '/dig-dug',
        tapStart: true,
        pad: { layout: 'stick', buttons: [], analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes'},
        builtBy: 'forge',
        genre: 'platform',
        added: '2026-10-14',
        component: DigDugGame,
        label: 'DIG DUG',
        theme: 'dark',
        description: 'Namco\'s 1982 tunnel dig, rebuilt honest: four colored dirt layers under an open air strip — dig left, right, up (slow) and down, and where you dig is where the fight happens. Harpoon a Pooka or Fygar and pump: four pumps and it pops, and the deeper the dirt the bigger the payout (1000 deep, half in the open air) — stop pumping and it deflates, so pump fast. Buried enemies hunt you as eyes through solid ground and only become flesh in open tunnels. Boulders hang on dirt columns: dig out the support and the rock drops, crushing everything below and paying more for a crowd crush — and after two dropped rocks vegetables sprout for the bonus. Fygars breathe fire straight down open tunnels — step out of the row and it misses. When only one enemy is left it re-inflates, drops the spear and RUNS for the top corner. The walking tune plays only while you move. Three rounds; the attract demo is the autopilot\'s own proven deathless clear, audited by a Node harness (pump chain, crush ledger, ghost rules, flee rule, determinism).',
        controls: ['Arrows / the pad: dig and move — down is the fast dig, up is the slow one', 'SPACE / A: fire the harpoon, then keep tapping to pump — four stages and the enemy pops', 'An inflated enemy shoves back and deflates if you stop — keep your distance and keep pumping', 'Dig the dirt above a boulder to drop it — falling rocks crush enemies under them (crowds pay more)', 'Fygar fire runs down an open tunnel row: dig up or down to leave the row', 'Watch for ghost eyes in the dirt — buried enemies are untouchable until they reach open ground · ? pauses', WATCH_HELP],
    },
    {
        path: '/bubble-bobble',
        tapStart: true,
        players: 2,
        pad: { layout: 'stick', buttons: [{ label: 'BUB', code: 'KeyB' }], analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes'},
        builtBy: 'forge',
        genre: 'platform',
        added: '2026-10-14',
        component: BubbleBobbleGame,
        label: 'BUBBLE BOBBLE',
        theme: 'dark',
        // #6298 — the cave paints its own 1UP/HI/counter strip at the canvas top
        // (index.jsx HUD block): declare the band so the fixed pills recede
        // (#4715) instead of sitting on the counter row.
        topHud: true,
        // #6926 — the game owns its own SCORE/LEVEL/LIVES strip below the
        // canvas; the fixed JALFERN.COM band painted over it. Same opt-out as
        // Smash TV (#4361) / SimCity-Min (#3882).
        footer: 'none',
        description: 'Taito\'s 1986 cave clear-out, rebuilt honest: blow a bubble, and any enemy that wanders into it is TRAPPED — the bubble floats up with its passenger; touch it to pop and the catch pays by CHAIN (100, 200, 300... the consecutive pops climb the classic pay table) and drops fruit. Leave a trap too long and the enemy bursts out ANGRY and the chain resets. Max-size bubbles block your own walk, platforms are one-way (jump up through, drop down with DOWN), ladders run from floor to ceiling. Every 7th bubble carries a letter — E,X,T,E,N,D spells EXTEND for a 1UP. Chain four-plus for transforms: red breathes fire, cyan doubles bubbles, green speeds you up, pink throws long. Chain nine drops LIGHTNING, which zaps the whole screen — even Baron von Blubba, the bat who arrives when a level runs long and rides you down until the lightning. Water in ten of the themes turns walkers into snails. Every 20th cave holds a boss who needs three direct hits; the door opens when the roster is empty. One screen per cave, one hundred caves; solo, with CPU partner Bob, or two players on one keyboard.',
        controls: ['Arrows / the pad: move — UP jumps and climbs ladders, DOWN drops through a platform', 'SPACE / B / A: blow a bubble — walk into a trapped bubble to pop it', 'Chain pops in one cave to climb the pay table; 4+ chains drop power-ups, 9+ drops lightning', 'Collect E-X-T-E-N-D for an extra life; the door opens when every enemy is down', 'At start: 1 solo · 2 solo + CPU Bob · 3 two players (P2: WASD + F)', 'Linger too long and von Blubba comes — only lightning moves him · ? pauses', WATCH_HELP],
    },
    {
        path: '/marble-madness',
        showcase: 'flagship',
        // #9520 gap 3: the 1984 cabinet had NO buttons (trackball only) — the
        // legacy face layout kept drawing a FIRE button for a game with no fire
        // verb and no Space handler. `reads` (the verbs the game hears) hides
        // the dead face; the stick stays — it IS the analog trackball (padState,
        // the controls line below says so) — and canvas drag keeps riding.
        // Pong's #9031 declaration is the same law.
        pad: { layout: 'stick', buttons: [], analog: true, reads: ['up', 'down', 'left', 'right'], supports: ['stick', 'tilt', 'full'] , reason: '#9520 gap 3 — no-fire game: reads hide the dead FIRE face · #4323 sweep — full pad offered: the same verbs through the same channels (#3108 law)'},
        builtBy: 'forge',
        genre: 'puzzle',
        added: '2026-10-14',
        component: MarbleMadnessGame,
        label: 'MARBLE MADNESS',
        theme: 'dark',
        // #12402 (scout round #2 gap 0): the game owns the top band. The
        // canvas's own 20px HUD row (race · time · score — #1758 item 3,
        // ART.md rule 6) paints there at every width, and on padBand phones
        // the #9520 fill law height-fills the stage (landscape 844×390:
        // canvas y 18..372) straight up under the JALFERN.COM mark the
        // Layout pins to the top band (#885/#11499) — measured 34px of
        // text-over-text on the HUD band and the sky. The #9537 law is the
        // answer for a game that owns its band: the watermark has no home
        // there and fades (#7040), and the corner chrome ghosts (#4715)
        // instead of sitting over the HUD corners. Desktop keeps the
        // bottom-center footer — padBand false, the law does not fire.
        topHud: true,
        description: 'Atari\'s 1984 trackball classic, rebuilt honest: an isometric checkered course and a marble with real inertia — arrows are FORCE, not velocity, so everything you do drifts. Six races (Practice, Beginner, Intermediate, Aerial, Silly with its reversed gravity, Ultimate) against a countdown whose LEFTOVER time carries into the next race and banks as score by race weight. Wipe out: roll off an edge, fall a hard drop, get caught by the black steelie\'s knock, the acid slinkies, the marble munchers\' jaws, the swinging hammers, or the wave floor that hurls you — and you lose a life and restart the race. A green slinky is a free bounce if you can steer onto it. 50 seconds left at the end banks a 5,000 bonus; 50k buys a 1UP.',
        controls: ['Arrows: push the marble (inertia — anticipate)', 'On phones: the floating stick IS the trackball — anchor it anywhere on the left half, push soft for a tap, hard for a shove', 'Reach the gold ring before the clock dies — leftover time carries and scores', 'Falls and hazards cost a life, not the run — the clock is the real enemy', '? pauses', WATCH_HELP + ' — the autopilot that ran all six races steers the marble'],
    },
    {
        path: '/gauntlet',
        showcase: 'flagship',
        pad: { layout: 'stick', aLabel: 'SWING', buttons: [{ label: 'BOW', code: 'KeyX' }], analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes. #13277: A face = SWING (the game\'s verb)'},
        players: 2,
        builtBy: 'forge',
        genre: 'shooter',
        added: '2026-10-14',
        component: GauntletGame,
        label: 'GAUNTLET',
        theme: 'dark',
        // #9187: the shared footer (JALFERN.COM + GAUNTLET) printed over the
        // game's own SCORE/MAZE/LIVES row at desktop heights — text-over-text,
        // ART.md bar 6. Same fix as FOUR HALLS #5332: the game owns its band.
        footer: 'none',
        research: '/research',
        description: 'Atari\'s 1985 overhead dungeon crawl, rebuilt honest: the camera rides above the rim of the maze and scrolls with your hero — the real cabinet view. Choose your hero (Warrior, Valkyrie, Wizard, Elf — speed, power and range differ), 8-way stick: each arrow turns AND moves, the sword sweeps the arc you face and arrows fly down it. Health drains the moment you spawn — food restores it, and when it runs low the hall itself shouts "WARRIOR NEEDS FOOD, BADLY!". Slam doors crash shut behind you, locked doors eat the keys you find along the way. Generators pulse grunts, wall-passing ghosts, demons, fire-throwing sorcerers and rock-lobbers in swarms until YOU smash the generator; a potion flares and clears the halls of everything but Death — and when the treasure timer runs out, DEATH walks the maze and drains you point by point. The stairs at the end of the tenth maze end the quest, narrator lines and all — and the deeper halls run arcade hazard furniture: green arches WARP you two mazes ahead, crack-etched blocks crumble after two sword blows, glowing floors vanish into stone that bruises and shoves, swirl pads teleport you across the hall, sparks stun your legs and false walls hide passageways, with monsters ramping harder every floor. A CPU partner (press C) covers your back on phones and desktop alike — and with V it takes your calls: say \'take the upper right\' or \'hold here\' and the seat obeys. The attract demo replays the autopilot\'s own proven full-quest clear, audited tick-for-tick by a Node harness (key-before-lock geometry, the slam and potion rules, the Death drain, the slack rule: it wins again with less food and fewer potions).',
        controls: ['Arrows / the stick: move 8-way — facing follows your stick', 'SPACE / A: swing the sword at what you face · X / F / B: loose an arrow down the barrel', 'A CPU partner covers your back (C) — and M seats the TRAINED NET instead: a behaviour-cloning brain learned from the studio\u0027s own recorded play (write-up at /research)',
        '2 players: P flips the partner to human — WASD+F on keys, or plug in a SECOND gamepad: pad 2 walks and swings P2', 'V: voice co-op — say "take the upper right", "grab the key", "follow me", "hold here" and the CPU seat obeys (mic asked once)', 'Walk into doors to open them; locked doors need a KEY; closed slam doors can be battered open', 'Eat food the moment health runs low; step on a POTION when the halls swarm', 'Keys carry between mazes — the far door is the whole point', 'Green arches WARP ahead · when the floor glows, move · blocks crumble after two sword blows · ? pauses', WATCH_HELP + ' (seat 1)'],
    },
    {
        path: '/four-halls',
        pad: { layout: 'stick', buttons: [{ label: 'BOW', code: 'KeyX' }], analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes'},
        // #5332: the shared footer (JALFERN.COM + FOUR HALLS) printed over the
        // narrator strip's row 2 — the lives dots and LVL n/4 at VH+27 were
        // text-over-text. The game owns its bottom band (SmashTV #4361,
        // Metroid-Lite #4269, Frogger #3436 precedent).
        footer: 'none',
        builtBy: 'forge',
        genre: 'adventure',
        added: '2026-10-15',
        component: FourHallsGame,
        label: 'FOUR HALLS',
        theme: 'dark',
        description: 'The first-person dungeon crawl this arcade shipped first — same four pillar-hall mazes, same shared engine, now under its own name. Choose your hero (Warrior, Valkyrie, Wizard, Elf), walk four mazes in a split-screen of corridor view, side map and narrator strip. Health drains the moment you spawn — food restores it, and when it runs low the hall itself shouts "WARRIOR NEEDS FOOD, BADLY!". Slam doors crash shut behind you and locked doors eat the keys you find along the way. Generators pulse grunts, wall-passing ghosts, demons, fire-throwing sorcerers and rock-lobbers until YOU smash the generator; a potion flares and clears the halls of everything but Death — and when the treasure timer runs out, DEATH walks the maze and drains you point by point. The stairs at the end of the fourth staircase end the quest. The attract demo replays the autopilot\'s own proven full-quest clear, audited tick-for-tick by the same Node harness that guards GAUNTLET.',
        controls: ['Arrow Left/Right: turn · Arrow Up: forward · Down: back (the arcade layout)', 'SPACE / A: swing the sword — it hits what is in front of you', 'X / F / B button: loose an arrow or spell at what you can see down the lane', 'Walk into doors to open them; locked doors need a KEY; closed slam doors can be battered open', 'Eat food the moment health runs low; step on a POTION when the halls swarm', 'Keys carry between mazes — the far door is the whole point · ? pauses', WATCH_HELP],
    },
    {
        path: '/smash-tv',
        pad: { layout: 'stick', buttons: [{ label: 'BOMB', code: 'KeyB' }], analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes'},
        builtBy: 'forge',
        genre: 'shooter',
        added: '2026-10-14',
        component: SmashTVGame,
        label: 'SMASH TV',
        theme: 'dark',
        footer: 'none', // the game owns its own console strip below the canvas — the shared JALFERN.COM band overlaps it (#4361)
        // #4715 — the canvas HUD top strip (HI/1UP at left, WIN + POWER meter at
        // right, all at canvas y<24) sits under the fixed pill stacks at desktop
        // scale: at ~760px the ARCADE pill lands on the HI score and the mute
        // icon rides the power meter's end cap. The game owns its top band the
        // way it owns the bottom one; the shell recedes the pills on this route.
        topHud: true,
        description: 'The 1990 Williams game-show death arena, rebuilt twin-stick: Arrows move, IJKL fires its own 8-way stick (Space shoots the way you face) — and ONE HIT KILLS, exactly like the cabinet. Nine rooms of camera-droids, sprinters, turrets, grenade lobbers and heavies; the exit doors unlock only when the room is dead. Smash glass crates for SPREAD, LASER, the MACHINE GUN, the HEAT-SEEKER (one missile per shot, curving after the nearest droid — but its turn is bounded, so a sidestep still beats it) and the FLAMER (a three-pellet fan of fire that punches through anything and dies out after some forty-five pixels), and when the swarm gets fat the B button drops a FIREBOMB on the studio (it burns POWER — the bar refills when a room falls). Every fourth room is the BLOOD BONUS: ten seconds, panicked contestants, the audience adores you, and the combo pays double. At the end of the run waits THE ANNOUNCER. Bring a partner: at the attract screen press C for a CPU partner or P to open seat 2 for a human (WASD + numpad aim for the green visor — or just plug in a second gamepad and it joins on its own) — two banks, one shared POWER meter, and either hero can carry the show. The attract demo is the autopilot\'s own proven nine-room clear, audited in a Node harness (one-hit lethality, sealed-until-clear exits, the crate ladder, the firebomb tax, the bonus ledger, the slack rule, and co-op\'s per-seat banks + shared meter — and ten planted bugs that must all die).',
        controls: ['Arrows / D-pad: run the arena — 8-way, and you never stop dead', 'IJKL: the FIRING stick — shoot any way, even while running the other way', 'SPACE / Z / A: fire the way you face · B / X / B button: FIREBOMB (costs 34 POWER)', 'LASER also burns POWER (2 a shot) but pierces; power refills when the room falls', 'Exits stay sealed until every enemy dies — then any open door leads to the next room', 'Bonus rooms: 10 seconds on the crowd, chain your shots, combo pays +50 each', 'Attract: C brings a CPU partner, P opens seat 2 for a human (WASD move, numpad aim stick, Numpad0 fire, RightShift bomb) — a second gamepad joins itself', 'Co-op: two banks, one shared POWER meter — the show ends only when BOTH heroes fall', WATCH_HELP + ' (seat 1)', '?: pause and read the rules of the show'],
    },
    {
        path: '/out-run',
        showcase: 'flagship',
        pad: { layout: 'stick', aLabel: 'GAS', buttons: [{ label: 'GEAR', code: 'KeyB' }], analog: true , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes. #13222: the A face dispatches Space — the throttle — but faceLayout defaults its label to FIRE and fire lives nowhere in this game, so the phone chip the touch player presses to drive read FIRE with a flame glyph (the #11970/#11974 aLabel family)'},
        builtBy: 'forge',
        genre: 'racing',
        added: '2026-10-14',
        component: OutRunGame,
        label: 'OUT RUN',
        theme: 'dark',
        description: 'The 1986 Sega highway, rebuilt as a segment-projected pseudo-3D road — curves that slide the tarmac sideways and REAL hills that hide the road over the crest (not Mode 7) — with the red convertible and its wind-in-the-hair couple seen from behind. The clock is the only killer: it drains every second, and each checkpoint banked buys more. LOW gear claws the hairpins, HIGH carries the 300 km/h top end, and the centrifugal force of a bend will shovel you off the line into the grass unless you counter-steer. Traffic bogs you down; a roadside palm or signpost FLIPS the car and the couple tumble out, costing you the seconds you cannot spare. At the end of every stage the road forks — LEFT is easier, RIGHT is longer, meaner and pays a tighter clock — so over five stages the branches give fifteen different roads and five different finish goals. Scenery changes with the country: palm coast, desert windmills, alpine pines, green fields, the capital skyline. Pick one of three original synth radio tunes before the light goes green. The attract demo is the autopilot\'s own proven deathless five-stage run, audited by a Node harness — geometry, the timer/fork economy, the crash rules and the slack re-win (the whole route still wins with three seconds shaved off every checkpoint, and dies at four).',
        controls: ['Stick / ◀ ▶: steer the wheel — hold the line, the curves throw you outward', 'RT / push the stick forward (or SPACE): GAS · LT / pull back (or ▼): BRAKE', 'B / SHIFT / GEAR button: toggle LOW ⇄ HIGH (LOW bites off the line and in corners)', 'Reach each CHECKPOINT before the clock dies — it buys you the next stretch', 'At the FORK, steer LEFT for the easier route or RIGHT for the harder, faster-paying one', 'Do NOT leave the tarmac: off-road grass drags you, and a roadside object flips the car', WATCH_HELP, '?: pause and read the road book'],
    },
    {
        path: '/lunar-lander',
        pad: { layout: 'stick', aLabel: 'THRUST', buttons: [{ label: 'ZOOM', code: 'KeyX' }], analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes. #13208: the A face dispatches Space — the main engine — but the pad declared no aLabel and faceLayout defaulted its label to FIRE; fire lives nowhere in this game (the #11970/#11974/#12060 family, bee THRUST precedent)'},
        // #13208 scout r2 — the canvas banner IS the game's top HUD (#3566 moved
        // the gauges there): the site mark must yield to it on padBand phones,
        // where a landscape canvas fills the viewport and the JALFERN.COM band
        // sat on the SCORE / x1 LEM rows (measured 844x390). Same spirit as the
        // footer opt-out: the game owns its band (#4715).
        topHud: true,
        builtBy: 'forge',
        genre: 'action',
        added: '2026-10-15',
        component: LunarLanderGame,
        label: 'LUNAR LANDER',
        theme: 'dark',
        description: "Atari's 1979 vector classic, rebuilt honest: the stick rotates the gold lander and the main engine fires along the ship's own axis, gravity is one-sixth of nowhere and the tank is finite. The ALT / VERT / HORIZ / FUEL readouts are the whole game — you cannot eyeball a soft touchdown on a jagged white line. Set it down slow, straight and flat: the lit pads pay 100 · 50 · 20 · 50 · 100 times the multiplier, plus a bonus for the fuel you spared; too fast, too tilted or on a slope and the legs fold. Then relight and climb: catch the lunar orbiter crossing the sky to refuel, and each new terrain carries a bigger multiplier (×1 to ×10). The attract demo is the autopilot's own proven five-mission chain, audited tick-for-tick by a Node harness — energy-descent approach, timed launch, orbit wait, and the slack rule: the campaign still wins deathless with 70 units cut from every tank, and loses at 80.",
        controls: ['◀ ▶ / D-pad: rotate the lander — the thrust follows the nose', '▲ / SPACE / A: main engine (it burns — watch FUEL)', 'The landing window: VERT under 28, HORIZ under 14, tilt under 15° — on a lit pad or any flat ground', 'After landing, lift off and catch the orbiter on the dashed line to refuel', 'X / ZOOM button: narrow the view for the touchdown; L works too', WATCH_HELP, '?: pause and read the flight manual'],
    },
    {
        path: '/myst',
        showcase: 'flagship',
        // #4331: the first-person island. The stick carries the same
        // turn/step/use verbs as the keyboard (arrows turn, ▲ steps, SPACE/A
        // uses the center target); ↺ is the turn-left second verb and rides
        // the registry, not the prop, so the ↺ button actually renders.
        // #10658: the DEFAULT is the cross, not the floating stick. On a phone
        // the island draws as a letterboxed strip with every pad control in the
        // black bands below it — except the stick's left-half zone, which hung
        // over the strip and ate every tap on a left-side spot: the game's own
        // first verb is "tap what you see", and half the screen answered the
        // thumb with an anchored stick instead of a click. The cross keeps the
        // turn/step verbs in the band under the strip, so the strip stays fully
        // tappable; the stick and the full cluster stay one PAD-chip switch
        // away, #4331's verbs unchanged for anyone who prefers them.
        pad: { layout: 'stick', type: 'dpad', buttons: [{ label: '↺', code: 'KeyX' }], aLabel: 'USE', analog: false, supports: ['dpad', 'stick', 'full'], reason: "#10658 — cross default: the letterboxed phone strip stays 100% tappable (the floating stick's left half ate left-side taps); stick/full one chip away, #4331's turn/step/use verbs ride the same channels" },
        builtBy: 'forge',
        genre: 'puzzle',
        added: '2026-10-15',
        component: MystGame,
        label: 'MYST',
        theme: 'dark',
        footer: 'none',
        description: "Cyan's 1993 island, rebuilt whole in code: a first-person, node-to-node adventure where every view is a still, living scene — the sea heaves, the hearth flickers, gears turn, an illusion shimmers over a hidden door. You arrive at the dock with nothing: no map, no inventory, no hints — take notes, as in 1993. Climb to the library and read the RED and BLUE books, whose brothers' pleas grow clearer with every page you return; find the SAFE (three numbers, and Atrus leaves notes), burn the wooden book in the FIREPLACE to reveal the link to SELENITIC, climb the CLOCK TOWER hidden behind the palm illusion to MECHANICAL, match the STAR PANEL to open CHANNELWOOD, and sail the safe's blue cover to STONESHIP. Each Age hides a red and a blue page — return all eight and a WHITE page appears. Free either brother and take his place forever; seat the white page on the pedestal and bring ATRUS home. Every surface, sky and sound is synthesized — three.js scenes with procedural textures, wind, surf and machinery. The attract mode walks the island on the solver's own rails; a Node harness audits the graph, every gate, both bad endings and the white-page win.",
        controls: ['Click / tap what you see to move, turn, and use — hot spots glow under the cursor', '◀ ▶ arrows: turn in place 90° · ▲ / W: step or use what you are facing', 'SPACE / A: use the center target · X / B / ↺: turn left', 'Books, the safe, the sphere and the star panels open as panels — arrows walk their controls, SPACE presses the focused one, A / Enter / Esc closes them', 'Walk every Age and bring the red & blue pages back to their books upstairs', WATCH_HELP, 'Read everything twice. The island gives its secrets to those who take notes · ? pauses'],
    },
    {
        path: '/tempest',
        pad: { layout: 'stick', buttons: [{ label: 'ZAP', code: 'KeyX' }], analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes; #13386: the B face is the cabinet SuperZapper (two charges a wave, X / ZAP)'},
        builtBy: 'forge',
        genre: 'shooter',
        added: '2026-10-15',
        component: TempestGame,
        label: 'TEMPEST',
        theme: 'dark',
        // #4767 — the canvas paints its own SCORE/WAVE/faces strip in the tube's
        // top band, exactly where the fixed corner pills sit: at cabinet scale
        // the ARCADE pill lands on SCORE and PAUSE rides the WAVE readout. The
        // game owns its top band the way Smash TV does; the shell recedes the
        // pills to ghosts on this route.
        topHud: true,
        description: "Atari's 1981 vector classic, rebuilt honest: you ride the glowing rim of a polygonal tube, the camera locked to your color-cycling ship, and the whole tube rotates when you slide. Flippers hinge up the faces, pulsers peel off the far end and fly straight at you, spinners spiral the deep and then dive — and NOTHING that reaches the rim survives, yours included. Fire down the face you stand on; line up an edge and the shot becomes the super bullet, raking both faces it touches. The cabinet's panic weapon is here too: the SuperZapper — two charges a wave, the first wiping every enemy on the field for no points, the second taking one — recharged each wave (X on the keyboard, the ZAP face on the phone). Four waves cycle the cabinet's geometry — 16 faces, a ridged diamond tube, 32 faces, the near-infinite 96 — at the classic pace, with an extra ship every 10,000. The attract demo is the autopilot's own proven four-wave clear, audited tick-for-tick by a Node harness — slack-scheduled intercepts, edge super-bullets, and the slack rule: the campaign still wins deathless with the guns jammed to nearly half speed, and loses the moment the tube outruns them.",
        controls: ['◀ ▶ / D-pad: slide the rim — it wraps all the way around', 'SPACE / Z / A: fire down the face you stand on', 'Stand exactly on an edge line and the shot goes down the edge — it kills everything riding it', 'X / ZAP: the SuperZapper — two a wave; the first wipes the field for no points, the second takes one', 'Nothing may reach the rim alive: flippers, pulsers and diving spinners all kill on arrival', 'Clear a wave to bank the bonus — four waves, then the tube is yours', WATCH_HELP, '?: pause and read the tube rules'],
    },
    {
        path: '/bards-tale',
        // #11514: one action verb — Space uses doors/stairs/shopways and swings
        // in battle. `reads: ['b']` keeps the legacy FIRE face off the pad and
        // lets the game's own mode-aware secondAction (USE / ATK) wear the chip
        // (the LodeRunner #11207 law: the face shows the verbs the game hears).
        pad: { layout: 'dpad', buttons: [{ label: 'USE', code: 'Space' }], analog: false, reads: ['b'], reason: 'turn-based battle — the arrows pick the target · full pad offered #4323 sweep' , supports: ['dpad', 'full']},
        builtBy: 'forge',
        genre: 'adventure',
        added: '2026-10-15',
        component: BardsTaleGame,
        label: "THE BARD'S TALE",
        footer: 'none',
        theme: 'dark',
        description: "The 1985 first-person RPG, rebuilt whole in code: six heroes — warrior, paladin, rogue, bard, hunter, magician — walk out of Skara Brae and down through five seeded dark levels to Mangar's throne. The town is the town: Garth's arms, the tavern, the Temple's healing and raising, the Review Board that spends your skill points and finally grants the tower key. Dungeons are coloured raycast corridors, monsters stand ten to forty feet away so spells outrun steel until you ADVANCE, and a bard's song on a tankard of ale heals and hardens the whole party. Every swing, heal, coin and level is booked to a ledger that a Node harness recomputes line for line; every maze is seeded and re-proved reachable by independent BFS — locked doors are real chokepoints hiding their key on the floor. The thing demoing on this title screen is the same autopilot CI grades, and the campaign is re-proven winnable with one fewer potion and one fewer ale than it spends. Clear the five floors, take the key, climb Mangar's tower and thaw Skara Brae.",
        controls: ['Arrows / D-pad: walk and turn the corridor; SPACE / A uses doors, stairs, gates and shop doorways', 'In battle: SPACE attacks · A / B closes (ADVANCE) · arrows pick the target · P drinks a potion · F flees (never from Mangar)', 'Click a spell or song on the right — four-letter codes cast as in 1985; songs cost an ALE', 'Monsters stand 10–40 ft: spell them at range, or ADVANCE into steel; the Hunter shoots at any band', 'In a shop or the Temple, click the option or press its number · LEAVE (or SPACE) steps out', 'Clear every floor then talk to the Review Board for the tower key · ?: pause and read the rules', WATCH_HELP],
    },
    {
        path: '/ssx',
        showcase: 'flagship',
        pad: {
            layout: 'stick', analog: true,
            // #3108 pilot: the Sony full pad — two thumbs cover everything
            // (d-pad + stick steer, diamond carries ✕JUMP/○BST/□GRAB/△INVERT,
            // L1/R1 flips above); STICK stays for players who want the old
            // floating half. Codes are identical across types.
            type: 'full', supports: ['stick', 'tilt', 'full'],
            aLabel: 'JUMP',
            buttons: [
                { label: 'BST', code: 'ShiftLeft' },
                { label: '□ GRAB', code: 'KeyX', pad: 2 },
                { label: '△ INVERT', code: 'KeyV', pad: 3 },
                // #8928: the shoulders carry their front/back tell — verbOf
                // strips the L1/R1 prefix, so two "FLIP" labels read as twins
                // and the full pad has no tilt to pick a direction. The sim
                // ledger is the spec: KeyZ (flip=1, ledger +) is the BACK
                // flip, KeyC (flip=2, ledger −) the FRONT (#871).
                { label: 'L1 B-FLIP', code: 'KeyZ', pad: 4 },
                { label: 'R1 F-FLIP', code: 'KeyC', pad: 5 },
                // scout round 23 (#10689): the swing — the L2 slot was the one
                // shoulder pair the full pad left empty, so the punch chip rides
                // it instead of crowding the diamond.
                { label: 'PUNCH', code: 'KeyP', pad: 6 },
                // #13226 scout round 41: the stance — R2 was the last empty
                // shoulder slot, so SWITCH rides it under the same law as
                // PUNCH's L2 (#10689). Stick/tilt carry the chip from the VC
                // bar's thirdAction; full mode declares its verbs here only.
                { label: 'SWITCH', code: 'KeyN', pad: 7 },
            ],
            reason: '#3129 — tilt offered #3129 tail (SSX chrome audit): the lean drives steer through the same padState the floating stick writes, and the game-side #894 stick yields to tilt so one vector has one driver; lean forward tucks, back scrubs (the dir codes tilt emits ride the Arrow rail the game already reads). The declared full-pad default stays (type: full is SSX\'s own, #3108). #8928: shoulder labels tell front from back (B-FLIP/F-FLIP) and the trick book quotes the sim\'s ledger, not the reversed pair it printed since #828. #13226: SWITCH rides R2 — the last empty shoulder slot, the #10689 law one verb further out (stick/tilt already carry the chip from the VC bar\'s thirdAction)',
        },
        builtBy: 'forge',
        genre: 'racing',
        added: '2026-10-15',
        component: SSXGame,
        label: 'SSX',
        theme: 'dark',
        description: "EA Sports BIG's 2000 snowboard riot, rebuilt whole in code: six fantastical mountains — a sunlit alpine glade, a neon night city strung with rails, a sunset basin of halfpipes and monster kickers, a long backcountry bowl, a tight timber slalom, and a night park of pipes — every one ~2 km with its own routes: crevasses you fly or skirt, express chutes that trade tricks for speed, and double-pay high lines up in the powder. The three you race rotate on the seed (and online rooms share the host's rotation) against five CPU riders over three heats. Tricks are the economy: grabs, spins to 720, flips off every lip, and the SSX signature — the invert, a grabbed board rolled end-over-end about its long axis (NIKE/SOLID INVERT); clean landings bank the chain to x4 and fill the boost meter, and taking off with a FULL meter throws OVER — double points and the stupid-big names (Frontflip 720, Method 900). Spend the meter with SHIFT and the hill goes backwards faster. A half-done flip eats it, the rock wall eats it, the crevasse eats you, a bail dumps half your meter. RACE is standings points over the three heats; SHOWOFF is 90 seconds against the house bank; FREERIDE is the practice ride — one rider, no field, no clock against you, and the finish line banks your sheet. Real 3D in three.js: vertex-coloured snow, spray off every carve, FOV kick and shake so speed reads on the body, an animated rig that crouches, grabs and tumbles, and a synth pulse that ducks in the air and drops back when you land — every mountain and note generated at runtime, and the whole race re-proven winnable (at full AND slack trick economy) by the same autopilot that rides the attract demo.",
        controls: ['← / →: steer — and SPIN in the air (180s score)', '↑ tuck (lower, faster) · ↓ scrub (edge-check to slow) — steering stays live; land a scoring trick holding ↓ and the board rides a nose-up MANUAL — release clean and it pays with the chain', 'SPACE: hold to crouch, release to snap — off a kicker lip it launches you into big air', 'X grab — the reach names the trick: steer picks the hand (Mute/Indy), hold ↓ for the heel edge (Salisbury/Method), commit a flip for Nose/Tail', 'V invert (in the air, grab held) — shove the board over and spin it about its long axis: NIKE or SOLID by the steering hand; land it flat or you bail', 'Z back flip · C front flip — complete the flip before you land or you bail', 'SHIFT / B: BOOST — spend the meter tricks fill; full meter at takeoff = OVER, double points', 'P punch — swing an arm at a rival riding alongside: a clean swing puts them on their back and dumps half their meter (the original\'s Road-Rash jolt); a whiff commits the swing just the same — L2 on the full pad, PUNCH on the stick/tilt rows; couch 2P: seat 2 swings on R', 'N switch — flip your stance and ride backwards: the rig turns to face uphill, the carve inverts with the rider, and tricks bank with a SWITCH prefix (the series\' law — the original\'s ALPINE plate was never meant for reverse riding, and backwards on it sheds speed) — R2 on the full pad, the SWITCH chip on the stick/tilt bars', 'Pad: left stick steer (analog depth) — tilt forward to tuck / commit a FRONT flip, back to scrub · ✕ jump · ○ boost · □ grab · △ invert · L1 back flip · R1 front flip · SELECT pause', 'Pad (TILT): lean steers — forward tucks, back scrubs; ✕ jump · ○ boost stay, and GRAB/FLIP/INV keep their on-screen row', 'Pad (STICK): the floating stick steers and the body tilt tucks / scrubs / flips — the on-screen row carries JUMP · BST · GRAB · FLIP · INV (#10021: the verbs the arm used to lack)', '3 heats vs the field (1 = RACE · 2 = SHOWOFF · 3 = FREERIDE — the practice ride: one rider, no field, the line banks your sheet — on the title); the field gets quicker every heat', WATCH_HELP, '?: pause and read the trick book'],
    },
    {
        path: '/prince-of-persia',
        showcase: 'flagship',
        tapStart: true,
        pad: { layout: 'stick', aLabel: 'JUMP', buttons: [{ label: '⚔', code: 'KeyX' }], analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes. #11710: the A face dispatches Space — the jump — but faceLayout defaulted its label to FIRE; fire lives nowhere in this game, so the A face reads JUMP (the #9893/#10371/#11418 law)'},
        builtBy: 'forge',
        genre: 'platform',
        added: '2026-10-15',
        component: PrinceOfPersiaGame,
        label: 'PRINCE OF PERSIA',
        theme: 'dark',
        // #4875 art pass — the game owns its bottom band (the flagstone floor
        // is the band, with the attract copy sitting just above it), so the
        // shared JALFERN.COM footer would paint over the pit wall and the
        // floor bricks in both attract and play (the Frogger #3436 / lemmings
        // #4258 precedent), so the shell footer opts out.
        footer: 'none',
        description: "Jordan Mechner's 1989 Brøderbund classic, rebuilt whole in code. One hour on the dungeon clock, and no lives: when you die the level starts over while the hour keeps running — that is the whole tension. You begin UNARMED; the sword lies in the first dungeon, and outside a fight it stays sheathed. The movement is the game: a run that builds and skids, speed-scaled jumps you can hold to extend, and a ledge you catch only by holding SHIFT as you fall, then climb, shimmy or hang-jump from. Levels are chains of rooms — walk through a doorway and the screen flips. Raise buttons lift gates that then close slowly, so you race them; chomper jaws snap on a schedule; loose floors fall and stay as rubble; a floor plate opens the exit door for good. The duel is timing: read the guard's wind-up, BLOCK it in time, and the parry opens your counter. The flasks are the originals — small red, large red, poison, slow-fall, upside-down. Every stone, torch flame, animated runner and note is generated at runtime; the whole hour is re-proven winnable, at a shortened clock and one fewer hit on every guard, by the same autopilot that fences through the attract demo.",
        controls: ['← / →: walk, then run — the first press walks, held it builds; reverse presses skid', 'SPACE / A: jump — hold while rising to fly farther; speed scales the distance', 'SHIFT or ✋: grab — hold it while falling to catch a ledge (it also keeps you to a walk on the ground)', 'While hanging: ↑ climb up · ↓ let go · ← / → shimmy · SPACE / A hang-jump', 'In a duel: ↑ block — a lunge blocked in time is parried, and the parry opens your counter', 'X / Z / ⚔: strike — close in and time it against the wind-up; you need the sword first', 'Flasks: small red heals · big red raises the maximum · blue is poison · pale blue slow-fall · purple flips the world · R restarts after sunrise', WATCH_HELP],
    },
    {
        path: '/prince-of-persia-ex',
        tapStart: true,
        pad: { layout: 'stick', aLabel: 'JUMP', buttons: [{ label: '⚔', code: 'KeyX' }], analog: false, supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕ jumps (Space); stage 2b of #7243 adds the duel\'s second verb — ⚔ strikes (KeyX), the same code the 1989 rebuild declares. #13211 scout r2: faceLayout defaults the A label to FIRE and fire lives nowhere in this game, so the phone jump face read FIRE — it now reads JUMP (the law games.js\'s END-TURN pad already carries)' },
        builtBy: 'forge',
        genre: 'platform',
        added: '2026-12-14',
        component: PrinceOfPersiaExGame,
        label: 'PRINCE OF PERSIA EX',
        theme: 'dark',
        // the game owns its frame — flagstone floor and sky band run to the
        // canvas edge in attract and play, so the shared footer opts out
        // (the PoP / Frogger #3436 precedent)
        footer: 'none',
        // #7243: the massive-upgrade fork. Stage 4 slice 2 ships seven playable
        // courts; only Jon promotes a private title, so this waits under 'private'.
        visibility: 'private',
        description: "The massive upgrade of the shelf's Prince of Persia (#7243) — a new shaft from scratch: the 1989 rules taken further with recent-PoP-grade presentation, all original and code-generated. The hour still owns everything — no lives, death restarts the court while the clock runs, falls are measured in floors (two hurts, three kills) — but the motion is the biggest animation jump on the shelf: the prince is a procedural skeleton driven by keyframed pose tables, in-betweened with per-joint easing, with a crimson sash and beard simulated as verlet chains that trail every stride. The ledge is caught automatically as you fall toward it and the climb-over is one fluid pull — steering away mid-fall is the leap of faith, and the floors are measured. The night court is layered: parallax skyline and arcaded wall, torches pooling trembling light with rising sparks, banners swaying in analytic cloth, dust in the glow, contact shadows under every landing. Seven courts are live — the Night Court, the Moon Terrace where the floor holes are bottomless and the spike runs do not bluff, the Guard Post where a patrol-bound guard winds up before every swing and the duel is answered with timing (↑ blocks the swing into a parry that leaves him reeling, X strikes the riposte into his three hearts), the Hall of Glass where a barred corridor only the mirror can cross, the Spike Walk where the footing is the lesson and no guard stands between you and the door, and the Broken Span where the glass is the only bridge over an unjumpable chasm. The seventh is the Shadow's Lair: your own silhouette re-enacts your every move half a heartbeat late, drinks the flasks you drink, and kills on touch once it has fully woken — stop moving and it catches up; in the lair its touch never kills, it folds back into you at the door, and the lair's door answers only the merged prince. Jaffar, the mouse and the twelve-level count follow in stages, and the untouched 1989 rebuild stays live until this reaches parity.",
        controls: ['← / →: walk, then run — the first press walks, held it builds; reverse presses skid', 'SPACE / A: jump — hold while rising to fly farther; from a ledge it is a leap of faith', 'Falling toward a ledge catches it automatically — ↑ climbs over in one fluid motion', 'While hanging: ↑ climb up · ↓ let go · ← / → shimmy · SPACE / A hang-jump off the wall', 'In a duel: ↑ while grounded is Block — hold it inside the guard\'s swing and the swing is parried, leaving him reeling', 'X / ⚔: Strike — a short lunge with a live window; time it against his wind-up and riposte the stun', 'Falls are measured in floors: one lands safe · two costs blood · three kills', 'The hour keeps running through deaths — when the sands run out, the court starts over', WATCH_HELP],
    },
    {
        path: '/civilization-v',
        showcase: 'flagship',
        pad: { layout: 'stick', buttons: [{ label: 'E', code: 'KeyE' }], aLabel: 'END TURN', analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes. #11738: the A face dispatches Space — END TURN, the only A verb in the box (the pause card reads "END TURN · Space") — but faceLayout defaulted its label to FIRE; fire lives nowhere in this game, so the phone A face reads END TURN'},
        builtBy: 'forge',
        genre: 'sim',
        added: '2026-10-15',
        component: CivilizationVGame,
        label: 'CIVILIZATION V',
        theme: 'dark',
        description: "Firaxis's 2010 4X, rebuilt as a running sim you can actually see think. One settler and one warrior step out onto a tilted, animated hex continent — relief terrain, forests, rivers, fog of war — and from that founding the whole arrow of progress moves: warriors and archers fight with HP, terrain and walls; a tech tree of real Civ V techs gates eras; workers break farms, mines and roads that take real turns and get pillaged by barbarians; luxuries and strategic seams scatter the map, and connected iron and horses arm the Legion and the Chariot Archer. Stage 5 adds the two ledgers that run an empire: cities bank culture and borders creep outward ring by ring, while happiness — palace +2, each luxury +1, city −1, war −2 — decides whether your people grow 25% faster or refuse to grow at all; culture buys government through three real policy branches (Tradition, Liberty, Commerce). Wonders race across the map, great people answer for gold, Tyre and Venice sell their courts on the coast, galleys — and later port-storming galleons — rule the sea, and nine later-era techs carry the lab from the Renaissance to Spaceflight. Then three crowns: take every rival capital for DOMINATION, fund THE ARK after Spaceflight for SCIENCE, or lead the world in TOURISM for CULTURE — the visitor book banks wonders, luxuries and half of every turn's culture, while lifetime culture remains the record and the arcade golden age (capital size 4) waits for the swift. Egypt, China and the Aztecs pursue the same arrows on their own lines. All geometry and synth in code — all eight stages of the deep pass live.",
        controls: ['Tap a tile: select the unit there, or walk your selected unit onto it (tap the fog to learn — one warrior scouts)', 'E / B: settle — your settler founds a city (capitals need 3 clear hexes from any other); E also EMBARKS a land unit standing beside a friendly Galleon', 'SPACE / A / ENTER: END TURN — cities work their ring, grow on food surplus, borders spread', '1/2/3/4: warrior · archer · settler · worker · C catapult · V legion · H chariot · K musket · N trireme · L galleon · J: land the hold at the nearest beach', 'W: WORK panel (F farm · M mine · O road) · T: RESEARCH (R next tech) · P: POLICY (culture buys Tradition/Liberty/Commerce) · U: WONDERS · G: LEGENDS · D: DIPLOMACY · I: VICTORY (three race tracks)', 'Drag: orbit the world · wheel or pinch: zoom · ↑↓ tilt, ←→ rotate', 'Amphibious: tap a beach beside your loaded Galleon to land — an enemy holding the sand fights the landing; a sunk hull takes its cargo down', 'Goal: win before turn 40 — domination, the Ark, the tourism lead, or the golden age at capital size 4 · gold ◈ · science ✦ · culture ❦ · tourism ☼ · happiness face in the HUD', WATCH_HELP, '?: pause and read the rules'],
    },
    {
        path: '/magic-carpet',
        pad: { layout: 'dpad', buttons: [{ label: '✦', code: 'KeyX' }], analog: false, reason: 'free flight — dpad turns and climbs, ✦ casts the right hand; aiming is the carpet heading itself · full pad offered #4323 sweep' , supports: ['dpad', 'full']},
        builtBy: 'forge',
        genre: 'sim',
        added: '2026-10-18',
        visibility: 'private',
        component: MagicCarpetGame,
        label: 'MAGIC CARPET',
        theme: 'dark',
        // #5443 art pass — the shared footer (JALFERN.COM + label) painted over
        // the in-canvas HUD band: the watermark landed ON the CARRY readout,
        // text-over-text at every frame size. The canvas bottom strip owns its
        // band (Frogger #3436 / BardsTale precedent): the entry opts the footer out.
        footer: 'none',
        description: "Bullfrog's 1994 DOS god-game, rebuilt whole in code — reworked (#1041) much closer to the original. You fly a magic carpet in first person over seeded, big rolling landscapes and sea — water to snow, drawn the original's way: per-column voxel terrain at 320x200 with checker dither and haze, sprite entities clipped by the hills, a gradient dusk sky. The mana loop is the original's: pearls trail after your carpet like a comet's tail, but they count only once flown HOME — hover over your castle and the vault fills; die over the wilds and the whole load is lost. Fill the vault to the quota and the world is restored; eighteen worlds await in six arcs of three atmospheres (Verdant Isles first, The Endless Sky last) with rising quotas and nastier wizards, and your spells carry over. The 20-spell book is reduced to twelve signatures with the original's acquisition risk: fly through a grimoire and it may simply elude you. Left and right hands cast from your carried pouch — fireball homes like it means it, lightning chains, telekinesis lifts a wolf and hurls it back, SHATTER kills every creature at your look point and leaves the earth unmarked (no crater, no cinder), and INVISIBILITY veils the carpet for seven seconds: the wizard's bolts refuse to launch, arrows already in flight pass through you, and wolves and giants lose you entirely — while your own pearls, books and blasts work untouched. And spells reshape the land: blasts crater the terrain itself, low craters flood with the sea, RAISE pushes a hill up out of the plain — the counter-spell that drains a flooded crater and builds ridges for the carpet to ride — and villages catch fire and their scorch breeds wolves. A rival wizard orbits his tower hoarding 80+ mana per world and hexes you with bolts; giants sling rocks, wolves hunt — but they only reach a carpet flying low, so altitude is armor. The carpet banks into turns and rises over ridges on its own — it cannot crash; dying while the vault holds returns you to its gates, dying with an empty vault unravels the flight. The attract demo is the autopilot's own proven flight, and a Node harness (carpetcheck) audits delivery-banking, death-spills, terrain deformation, burning villages, mana conservation across worlds, and equilibrium itself.",
        controls: ['← →: turn the carpet (it banks and slows in the turn, then accelerates out)', '▲ ▼: climb and descend — the carpet auto-rises over ridges, it cannot crash; wolves only reach you when you fly low', 'SHIFT (hold) / hold ▲: charge-glide — 1.6× speed with wider turns, costs no mana', 'SPACE / A: cast your LEFT hand · X / Z / B: cast your RIGHT hand — spells spend the mana you CARRY', 'Fly through floating grimoires to learn spells — some elude you; try again', '1–9, 0 and -, =: put a learned spell in your left hand · Q: cycle your right hand', 'B at your castle opens the SPELL BOOK — browse all twelve (unlearned read ???), ◀ ▶ or the digits page, L / R arm the hands; the world holds still while it is open. On touch: tap the glowing prompt at the castle', 'On touch: tap a hand slot to cycle that hand · tap the gold SPELLS tab to open the spellbook and tap a learned spell into your left hand', 'Pearls chase your carpet — gather a load, then fly it home: hover over the castle to fill the vault (the score); die and the pouch spills', 'Fireballs and lightning crater the land; RAISE (cost 25) lifts the ground back up — drained flood, ridged plain; burning villages breed wolves; craters sunk below sea level flood', 'SHATTER (cost 30): every creature within range of your look point dies where it stands — the land untouched', 'INVISIBILITY (cost 20): the wizard, wolves and giants cannot see you — but pearls and grimoires still can', 'CLONE (cost 35): every creature at your look point gains a twin across the mirror — doubled bounty, doubled danger; the wizard is never cloned', 'Kill the rival wizard and his hoard scatters into pearls · bank the quota in all eighteen worlds to win · on the title screen ◀ ▶ (or tap the gold arrows) pick which world you start in', WATCH_HELP + ' — the autopilot carpetcheck wins all eighteen worlds with, 60 seeds deep', 'V (or open with ?stereo=1): red/cyan anaglyph — the original\'s stereo-glasses mode; wear the glasses, the HUD stays flat', '?: pause and read the spellbook'],
    },
    {
        path: '/garden-guard',
        // #4495 art pass — the shared JALFERN.COM footer painted semi-transparent
        // over the lawn's bottom band (JALFERN.COM + GARDEN GUARD over the LEVEL
        // bar, wave bar and scarecrow pips, attract and play). The band is the
        // game's own; the shell footer steps aside (Frogger #3436 precedent).
        footer: 'none',
        pad: { layout: 'dpad', aLabel: 'PLANT', buttons: [{ label: '↻', code: 'KeyB' }], analog: false, supports: ['dpad', 'pointer', 'full'], reason: 'pick a card then a tile — arrows move the planter, PLANT plants/digs, ↻ cycles the hand; tap the lawn directly on touch; pointer offered #3129 — the tap verb is complete, so the pad chrome can leave the lawn entirely · full pad offered #4323 sweep · aLabel owns the A face (#12067: faceLayout reads aLabel, buttons[0] is the B slot — parking ✿ there painted FIRE)' , },
        builtBy: 'forge',
        genre: 'sim',
        added: '2026-10-23',
        visibility: 'private',
        component: GardenGuardGame,
        label: 'GARDEN GUARD',
        theme: 'dark',
        description: "An original lane-defense game in the lineage of a certain 2009 lawn classic — its own autumn orchard, its own names and art. Goblins raid the cottage down five lanes at dusk; bank acorns (tap the ones that fall, or wait for them to bank), pick a card and plant the lawn. Gilded Daisies make acorns, Acorn Squirrels fire down their lane, Hedgerows stall a Grunt while it chews, Chili Bombs pop a cluster, Frostcaps slow the Brute and Pumpkin Cats arc over the wall. Each level wipes the lawn, hands you a sunlight cache and unlocks a new defender, waves build to a flagged FINAL WAVE, and a scarecrow-mower saves each lane exactly once before the gate falls. The Warlord is a real boss — its club ends a Hedgerow in one thud, and hurt past half it hurls an Imp deep past your line. Made pointer- and touch-first, with a depth-first autopilot that lines every lane and nukes lone tanks — the attract demo and the gardencheck harness both drive that same bot, so it can never show a play you couldn't replay.",
        controls: ['Tap a card (or press 1–6) to pick a defender, then tap a tile to plant it', 'Arrows / WASD / d-pad: move the planter · SPACE / ✿ / tap the lawn: plant · B / ↻: cycle the hand', 'Tap a falling acorn to bank it early — or let it settle and bank itself', 'T / E: the trowel — tap a plant to dig it back up (resets that card a little)', 'Hold a lane: each lane has a scarecrow-mower that fires once, then the gate holds or falls', 'Clear a level to unlock the next defender — Frostcaps slow the Brute, then the Warlord', WATCH_HELP + ' — the bot that holds five levels defends for you', '?: pause and read the field guide'],
    },
    {
        path: '/blob-battle',
        tapStart: false,
        // #11560 — the portrait reflow stands the board up under the top chrome:
        // the canvas paints its own title/NEXT/VS/score bands, so the footer and
        // the corner pills must ghost like every other canvas-HUD route (#4715).
        topHud: true,
        pad: { layout: 'dpad', aLabel: 'ROTATE', buttons: [{ label: 'DROP', code: 'KeyB' }, { label: 'CCW', code: 'KeyZ', pad: 3 }], analog: false, reason: 'orb pair placement — slide/rotate/soft-drop/hard-drop, no analog · full pad offered #4323 sweep · aLabel owns the A face (#12067: faceLayout reads aLabel, buttons[0] is the B slot — parking ROT there painted FIRE) · #13098 scout r2: the cabinet turns both ways — △ carries CCW on the full pad, the game-side thirdAction carries it on dpad/stick' , supports: ['dpad', 'full']},
        builtBy: 'forge',
        genre: 'puzzle',
        added: '2026-10-23',
        visibility: 'private',
        component: BlobBattleGame,
        label: 'BLOB BATTLE',
        theme: 'dark',
        description: "An original head-to-head chain battler in the spirit of the 1991 arcade classic: two glossy wells, falling pairs of enamel orbs in four colors, and the one rule that turns stacking into warfare — connect four or more of a color and they POP, the stack collapses, and anything that lines up again POPS AGAIN. That is a chain, and every chain step beyond the first rains grey rows into your rival's well; big groups push extra rows. Clear anything while garbage is queued against you and you COUNTER: the incoming nullifies and your attack still lands. First to two rounds takes the match, and gravity climbs every round. Fully deterministic — seed plus pad streams hash identically — so the CPU rival, the local 2P seat and the online match are the same sim: play solo against a chain-hungry CPU on your phone, share a keyboard (P1 arrows, P2 WASD+F), or duel a friend over room codes: open blob-battle?net=host, tell them the four letters, and both boxes run the identical match under lockstep with hash checks every half-second.",
        controls: ['Arrow Left/Right: slide the pair · DOWN: soft drop', 'UP / X / SPACE / A: rotate clockwise · Z: rotate anticlockwise — the cabinet turns both ways', 'B / C: HARD DROP — slam and lock now (this battler has it; the 1991 original did not)', 'Pop 4+ same color; chains send garbage, big groups send more', 'Pop while garbage is queued = COUNTER: incoming wiped, yours still goes', '1P vs CPU · KEY 2 on the title: local 2P (P2: WASD move, W rotate, Q turn left, S soft, F drop)', '?: pause and read the rules · gamepad: dpad + A rotate + CCW + B drop', 'Online: ?net=host to open a room, ?net=join&room=CODE to answer', WATCH_HELP + ' (seat 1, offline)'],
    },

    {
        path: '/homebody',
        pad: { layout: 'stick', buttons: [{ label: '✓', code: 'Space' }, { label: '⚒', code: 'KeyB' }], aLabel: '✓', analog: true, supports: ['stick', 'pointer', 'full'], reason: 'walk the resident with the stick, ✓ uses whatever is in reach, ⚒ opens the buy catalog; tap-to-order on touch; pointer offered #3129 — tap-a-thing-to-order-it is the native idiom of this game, pointer hides the stick and hands the lot to the thumb · full pad offered #4323 sweep' , },
        builtBy: 'forge',
        genre: 'sim',
        added: '2026-10-23',
        visibility: 'private',
        component: HomebodyGame,
        label: 'HOMEBODY',
        theme: 'dark',
        description: "An original people sim in the spirit of a certain Maxish life classic (PC 2000) — its own IP, names and art, all synthesized. Two residents, five needs, one little suburban lot seen from above, and a clock that never stops: tap a fridge, a bed, the TV or the mailbox and your resident walks over (pathfinding around every sofa) and does the thing. Hunger, energy, fun, social and bladder drain all day; a kite-gem over their head spins green, amber or red, and unattended red needs end in a very embarrassing collapse. Work pays: whoever's rostered clocks out at five with § in pocket, and the career ladder climbs. B opens the buy mode — time stands still over a catalog of seventeen pieces on four flip-able shelves (HOME, FUN, DECOR, SPECIAL), from a Puffed Sofa to a Shower Cubby to Miso's own Yarn Ball — tap to place, tap again to sell half back; furniture raises the home's ambience, and ambience plus happy residents bank contentment hour by hour. Save §300 and hammer on a Spare Room (R): the lawn east of the house becomes a plank-floored wing with a punched doorway and two windows, and its one door may never be blocked once furniture moves in — the connectivity guard sees the whole lot. Fern, the neighbour, drifts in through the gate on seeded schedules — and nobody chats for free: conversation builds BONDS (the panel's heart is the two residents, the leaf is Fern), four levels that widen the topics, make Fern linger longer and return sooner, and turn payday into a shared toast when the household is close — while a neglected bond cools hour by hour. A thought log narrates the little stories as they happen (dreams about cheese included). Bank 80 contentment and the lifetime wish is granted; let both residents fall at once and the household ends. Deterministic seed→hash, and the attract demo drives the same autopilot a QA harness runs.",
        controls: ['Tap an object: your resident walks over and uses it — tap the floor to just walk', 'Tap a resident (or G): switch who you command', 'Stick / arrows: walk directly · ✓ / SPACE: use the nearest object — or, if someone is in reach and no object is, tap for the kind thing ♥', 'C: compliment whoever is within arm\'s reach — at FAMILY the household one deepens into AFFECTION ♥♥', 'X: hurl an insult — the bond falls and a grudge sets; only the human way out (both tempers up, within reach) mends it', 'HOLD ✓ / SPACE on someone (about ⅔ of a second): hurl that insult from the pad — one key, two moods; let go early for the coo', 'WHEN THE RING IS CROWDED: tap a person in reach — they will hear your next words until they step away (the gold ring moves to them)', 'FROM ACROSS THE LOT: tap Fern, Ivy or Pip and your resident walks the word over — the compliment lands the moment they share the ring', 'ON KEYS: T picks the ear (cycles whoever can hear, gold ring holds on them) · C says it — near pays right there, far walks it over (no second pad; the desktop idiom)', '⚒ / B: BUY MODE — time stops; arrows move the ghost, ✓ places', 'In buy mode: [ and ] flip the catalog shelves (HOME/FUN/DECOR/SPECIAL) · 1-9 pick a card on the open shelf · on a phone tap a shelf name', 'In buy mode: tap an owned piece to sell it back for half · R picks the Spare Room (§300, the east wing) — and once a wing stands the same card raises the Garden Room (§90): Pip\'s morning paper round fills the garden jar that pays for it', 'THE YARN BALL (§60, FUN shelf): tap the ball and your resident dangles it for Miso — cat fun, social, BONDS; without a cat the ball says so (and a bored Miso hunts it herself)', 'The mailbox = work: clock in between 08:00 and 16:00 on your resident\'s days', 'MEAL BELLS ring three times a day (breakfast ~07:00, lunch ~12:30, supper ~18:30) — a warm plate lands by the kitchen, tap to eat; when both residents eat the same plate the table BONDS', 'Watch the kite gem: amber means a need is close, red means minutes to collapse — when a resident turns amber the lot names the fix (tap the fridge, the bed…)', 'BONDS row: heart = Otto & Mira (linger near each other), leaf = Fern (chat when she visits) — pips climb ACQUAINTED to FAMILY, and FAMILY unlocks longer, sooner, warmer visits', WATCH_HELP + ' — the attract autopilot that grants the wish tends the whole street', '?: pause and read the house rules'],
    },

    {
        path: '/iron-ring',
        pad: { layout: 'dpad', aLabel: 'PUNCH', buttons: [{ label: 'KICK', code: 'KeyZ' }], analog: false, reason: 'six verbs down to two on glass: A punches, B kicks, and one direction + button throws a special · full pad offered #4323 sweep · aLabel owns the A face (#12067: faceLayout reads aLabel, buttons[0] is the B slot — parking P there painted FIRE; K becomes KICK, a verb not a letter)' , supports: ['dpad', 'full']},
        builtBy: 'forge',
        genre: 'action',
        added: '2026-10-25',
        visibility: 'private',
        component: IronRingGame,
        label: 'IRON RING',
        theme: 'dark',
        description: "An original one-on-one fighter in the spirit of the 1991 arcade giant that defined the genre — its own roster, its own stages, its own moves, and the same soul: best of three rounds with health bars and a ticking clock, light and heavy punches and kicks, hold-back blocking (lows must be crouch-blocked), close-range throws, cancels that chain normals into specials, and motion inputs — down-forward-punch throws fire, forward-down-up catches jumpers. Six original fighters (KADE, VEXA, BRAKK, SABLE, HYDE, TESSA) with distinct builds, moves and ports of call; a six-opponent arcade ladder from easy to insane; and a super meter that auto-upgrades your special at 50 and again at a full bar. The look is SFIV's trick: chunky 3D fighters fighting on a 2D plane, camera tracking and zooming with the spacing, live crowds and neon. The whole fighting core is a shared engine (seed + pads = identical fights, hash-checked), so head-to-head works: 1P ladder on your phone, local 2P on one keyboard, or iron-ring?net=host versus a friend over room codes.",
        controls: ['Arrows: move · hold BACK to block (BACK+DOWN blocks low) · UP: jump', 'J / SPACE / A: light punch · K: heavy punch · U: kick · I: heavy kick · Z / B: light kick', 'DOWN-FORWARD + punch: special (fireball-style) — at full meter the same motion SUPERS', 'FORWARD-DOWN-UP + punch: rising anti-air · close + forward + heavy: THROW', 'Chain: light into heavy into special = combo counter', '1P ARCADE LADDER · 2 on the title: LOCAL 2P (P2: WASD + F G V B) · 6 fighters: keys 3-8', WATCH_HELP + ' — seat 1 fights the ladder at its own proven CPU tier (1P mode)', '?: pause and read the rules · online: iron-ring?net=host / ?net=join&room=CODE'],
    },

    {
        path: '/viper-pit',
        // #4502: the attract copy (y≈0.92H), the select/bout bottom band and the
        // shell footer (y≈0.91-0.95H) are two bottom-centre texts — the footer
        // paints straight over them (Frogger #3436 / garden-guard #4258 precedent).
        footer: 'none',
        pad: { layout: 'dpad', aLabel: 'PUNCH', buttons: [{ label: 'KICK', code: 'KeyZ' }, { label: 'HP', code: 'KeyK', pad: 2 }, { label: 'HK', code: 'KeyI', pad: 3 }], analog: false, reason: 'glass fighter: A punches, B kicks, GUARD sits beside them; specials are one direction + button after the motion · HP/HK carry the throw and the heavy chain where the glass pad puts them (C/D beside the actzone) and the full diamond (□/△) — a phone fighter without its heavy cannot answer the CPU throw (#11804 scout) · full pad offered #4323 sweep · aLabel owns the A face (#12067: faceLayout reads aLabel, buttons[0] is the B slot — parking P there painted FIRE; K becomes KICK, a verb not a letter)' , supports: ['dpad', 'full']},
        builtBy: 'forge',
        genre: 'action',
        added: '2026-10-26',
        visibility: 'private',
        component: ViperPitGame,
        label: 'VIPER PIT',
        theme: 'dark',
        description: "An original gritty one-on-one fighter in the spirit of the 1992 arcade shock that made fighting games dangerous — its own roster, its own pits, its own moves, none of its names: best of three, light and heavy punches and kicks, and the signature difference — a dedicated GUARD button (back-walking never blocks; GUARD+DOWN catches lows), uppercuts that LAUNCH their victim into a juggle window, and a FINISHING MOVE per fighter: full bar, down-back-down-forward + punch, and if it catches a wounded foe the round ends in style (stylized, never gory). Five original fighters — NYX the silent assassin, CINDER the firebreather, VESS the inverted acrobat, RIV the last word, KRAX sold by the kilo — each with their own launch-uppercut and named finisher, over a five-pit street ladder from easy to insane, in three dark arenas (back alley at 2 a.m., the foundry, the last train) with fog, hanging lamps, chain-link and silhouetted crowds. Runs on the shared fighting core (seed + pads = identical fights, hash-checked): 1P ladder on your phone (pad + P + K + HP + HK + GUARD), local 2P on one keyboard, or viper-pit?net=host versus a friend over room codes.",
        controls: ['Arrows: move/jump · hold GUARD (O / the on-screen GUARD button) to block · GUARD+DOWN blocks lows', 'J / SPACE / A: light punch · K: heavy punch · U / B: light kick · I: heavy kick · phone: PUNCH/KICK the lights, HP/HK the heavies beside them, GUARD blocks', 'DOWN-FORWARD + punch: special (at full bar the same motion SUPERS)', 'FORWARD-DOWN-UP + punch: UPPERCUT — they launch · close + forward + heavy: THROW', 'DOWN-BACK-DOWN-FORWARD + punch at a FULL BAR: your FINISHING MOVE — a wounded foe is ended in style', 'Chain: light into heavy into special = combo counter · 1 STREET LADDER · 2 LOCAL 2P (P2: WASD + F G V B, H guards) · keys 3-7 quick-pick', WATCH_HELP + ' — seat 1 fights the pit at its fighter\'s own ladder tier (1P mode)', '?: pause and read the rules · online: viper-pit?net=host / ?net=join&room=CODE'],
    },
    {
        path: '/britannia',
        showcase: 'flagship',
        pad: { layout: 'dpad', aLabel: 'GATE', buttons: [], analog: false, reason: 'arrows walk and sail; the one on-screen action (GATE/Space) answers the moongate when it whirls — dismiss is Escape / tap-outside, so no second button · full pad offered #4323 sweep' , supports: ['dpad', 'full']},
        // #1221: the bottom-centre JALFERN mark sat in the middle of the map on
        // iPhone landscape (the pad band's top-band move is portrait-only) — the
        // canvas HUD already carries the title, so the shell footer opts out here.
        footer: 'none',
        builtBy: 'forge',
        genre: 'adventure',
        added: '2026-10-26',
        visibility: 'private',
        tapStart: false,
        component: BritanniaGame,
        label: 'BRITANNIA',
        theme: 'dark',
        description: "Ultima IV, rebuilt from scratch — no emulator, the same world. The geography is genuinely Origin's: the map is read at runtime from the original 2011-freeware data files (WORLD.MAP pulled out of ultima4.jsdos), so every coast, island and shore you walk is the Britannia of 1985; the engine is world-agnostic and could load another map the same way. The pixels and sounds are brand new and modern: animated sea, procedural terrain, a day/night cycle that darkens the land and lights a flickering torch around your party, and eight moongates that glow and whirl — step on one, choose a destination, and be gone. Walk ashore, board at any coast, sail the open sea; press C to flip the map back to the original 1985 terrain tiles (decoded at runtime from Origin's own terrain-named data files) for comparison with the original. Stage 1 of five (#1128): the walk. Conversations, virtues, combat, 3D dungeons and the Abyss follow. The moongate pilgrimage — finding and riding all eight gates — is the milestone's win condition.",
        controls: ['Arrows / WASD / stick: walk · walk into the sea to board a ship · walk ashore to leave it', 'Step on a glowing MOONGATE: arrows choose, SPACE rides · number keys jump to a gate', 'Touch: tap a direction to stride that way · tap the map center to answer gates · tap a destination in the gate menu', 'C: classic tiles (EGA-ish) — press again for the modern look', '?: pause and read the lore of the land', 'Goal: visit all eight moongates, Avatar'],
    },
    {
        path: '/pick-rush',
        // #4506 art pass — the shell footer painted JALFERN.COM + PICK RUSH grey
        // text straight over the game's own attract marquee (CONVEYOR LIVE…) and
        // the WATCH prompt (same class as adventure #4479 / garden-guard #4495),
        // so the game owns its bottom band and the chrome stays elsewhere.
        footer: 'none',
        pad: { layout: 'dpad', aLabel: 'GRAB', buttons: [{ label: 'DROP', code: 'KeyB' }], analog: false, reason: 'crane work: slide the gantry, dip the claw, feather with DOWN, release with GRAB or DROP · full pad offered #4323 sweep · aLabel owns the A face (#12067: faceLayout reads aLabel, buttons[0] is the B slot — parking GRAB there painted FIRE) · #11970: pickcheck FACE-VERB/FACE-CODE pin this declaration from source — the A face can never drift back to FIRE silently' , supports: ['dpad', 'full']},
        builtBy: 'forge',
        genre: 'puzzle',
        added: '2026-10-28',
        visibility: 'private',
        tapStart: false,
        component: PickRushGame,
        label: 'PICK RUSH',
        theme: 'dark',
        description: 'An original arcade sorter — the robot-arm-at-the-conveyor game. Pieces ride in on a night-shift line; your gantry crane slides the rail, dips the claw (it clamps on contact), hoists the cargo clear and drops it in its tagged bin: cyan CRATE, amber CAN, magenta BOTTLE, green COIL, red SCRAP. The line speeds up every shift and the quota gauge must be full before the shift clock runs dry — and three bad places on the floor (wrong bin, dropped load, smashed glass) and you are FIRED. Odd pieces turn up: BARRELS roll, and an off-axis grab slips out of the jaws; BOTTLES are FRAGILE — slam them from carry height and they shatter, so feather them down with DOWN and release low. Chain good drops for combo pay. On the twin rails you never race alone: the FOREMAN (CPU) works every other piece by spawn — a real head-to-head on one belt — and P opens seat 2 for a human with A/D/S + F. The attract demo is the two autopilots racing; the whole sim is seeded (seed + pads = identical hashes).',
        controls: ['Arrow Left/Right / d-pad: slide the gantry crane along the rail', 'SPACE / A / GRAB: dip the claw — it clamps what it touches and auto-hoists', 'Press GRAB again over a bin to RELEASE the cargo · B / DROP also releases', 'DOWN feathers the claw while carrying — the ONLY safe way to land a FRAGILE bottle', 'Match the cargo tag to the bin color; SCRAP goes in the red bin', 'A rolling BARREL slips out unless it is upright when the jaws close', 'Clear the QUOTA before the shift clock empties — four shifts and you are line chief', 'Off the far end of the belt: −50 and your combo dies · wrong bin / smash / floor: a fuse blows, three = FIRED', 'Attract: C races the FOREMAN (default) · P opens seat 2 for a human (A/D/S move, F grab)', WATCH_HELP + ' at seat 1 — the brain that clears every shift works the line (seat 2 keeps theirs)', '?: pause and read the shift rules'],
    },

    {
        path: '/tidy-bot',
        pad: { layout: 'dpad', aLabel: 'USE', buttons: [{ label: 'USE', code: 'Space' }, { label: 'TOSS', code: 'KeyB' }], analog: false, reason: 'walk the bot, USE grabs/places/opens/closes, TOSS hurls cargo, pulls a marked rack pick, or starts a shut washer · full pad offered #4323 sweep · #11974: the A face dispatched Space (USE) but faceLayout defaulted its label to FIRE — the face lied about the game\'s core verb, so the A face reads USE (#906 verb-pinning lineage #10371/#11418/#11738, twin of #11970)' , supports: ['dpad', 'full']},
        builtBy: 'forge',
        genre: 'puzzle',
        added: '2026-10-28',
        visibility: 'private',
        tapStart: false,
        component: TidyBotGame,
        label: 'TIDY BOT',
        theme: 'dark',
        description: 'An original chores game — the household robot sim, at dollhouse scale. Your caretaker bot works a printed chore list and the ORDER is the puzzle: a closed dishwasher refuses cargo, so slide the rack out (it really opens, and its open door blocks the floor — stand clear or it refuses); stow every plate and cup, close the loaded washer, and press TOSS beside it to start its cycle. Apples and milk belong in the fridge — an apple found in the dishwasher is a WRONG STOW you must rescue and re-stow, and level 3 ships one pre-loaded to teach that lesson. Gentle placements pay tidy points; TOSSing cargo jams for less, spills on the tiles cost neatness, and a thrown plate shatters on the kitchen floor. Score on time (level clock bonus), breakage and the tidy meter. Three houses, each messier than the last — kitchen drizzle, dine-in disaster, full-house frantic — and the game is always finishable: even smashed dishes count as cleared. The attract demo drives the same chore-planning autopilot the harness proves against; the whole sim is seeded (seed + pads = identical hashes).',
        controls: ['Arrows / WASD / d-pad: drive the bot around the house', 'SPACE / A / USE: pick up litter · place into an open container · open a shut door · close an open one', 'B / TOSS: hurl held cargo toward where you face — it jams into open containers', 'Empty-handed B at an open container RETRIEVES — tap an item on the rack (or hold a direction with B) to name which one; with no aim given, wrong kinds surface first', 'B beside a closed, loaded washer starts its cycle — CLOSE & RUN is a chore', 'Open doors block the floor: a door that finds the robot in the way refuses (STAND CLEAR)', 'Match kind to container: plates/cups → WASHER, apple/milk → FRIDGE; wrong stows park until rescued', 'Thrown PLATEs shatter on the tiles (−40); spills and jams pay less than gentle A places', 'Beat each house clock for the time bonus; the tidy meter pays at the end', WATCH_HELP + ' — the bot that cleans every house clocks it for you', '?: pause and read the chore rules'],
    },
    {
        path: '/robot-lab',
        showcase: 'ai',
        pad: { layout: 'stick', aLabel: 'GRAB', buttons: [{ label: 'LIFT', code: 'ShiftLeft' }], analog: true, reason: 'drive the gripper: stick reaches, GRAB grabs/latches, LIFT flips the stick to vertical · full pad offered #4323 sweep · aLabel owns the A face (#12067: faceLayout reads aLabel, buttons[0] is the B slot — parking GRIP there painted FIRE)' , supports: ['stick', 'full']},
        builtBy: 'forge',
        genre: 'sim',
        added: '2026-10-28',
        visibility: 'private',
        tapStart: false,
        component: RobotLabGame,
        label: 'ROBOT LAB',
        theme: 'dark',
        description: 'The Plaicraft robot-sim kit (issue #1141 stage 1), on a dollhouse workbench: a 4-joint arm with a real parallel gripper, a drawer on real rails, and a spring-hinged cabinet. The crate goes in the drawer and the drawer closes; the can goes in the cabinet and the door swings shut. Real physics underneath — the drawer refuses to close on a crate left on the track (STAND CLEAR), the gripper grabs nothing when it closes on air, and everything you carry swings with real mass. Every run records a Plaicraft EPISODE (seed, one pad per tick per slot, object-pose track, success flag) for training-data export. Any of three input styles: analog stick, keys, or tap-to-point ("pick that, put it there").',
        controls: ['Stick / Arrows: move the gripper (left/right, reach in/out)', 'SHIFT / B (held): stick moves UP/DOWN instead (lift mode)', 'SPACE / A: close the gripper — grab a crate or can, latch a drawer/door handle; press again to release', 'Tap an object: arm drives to it and grabs - tap an open drawer/cabinet: opens it - tap a spot while holding: carries and drops it there', 'C / CAM: toggle the WRIST-CAM inset — the corner monitor is the gripper\'s eye view; hide it when it covers the bench', 'Win both tasks: CRATE then drawer then close - CAN then cabinet then door shut', WATCH_HELP + ' (at a clean bench — once the task is partly done there is no proven route from here)', '?: pause and read the rules'],
    },
    {
        path: '/floor-boss',
        pad: { layout: 'dpad', aLabel: 'PICK', buttons: [{ label: 'TOOL', code: 'KeyB' }], reason: 'cursor with the dpad, PICK clicks (dispatch/repair/nudge), TOOL cycles rack/hire · full pad offered #4323 sweep · aLabel owns the A face (#12067: faceLayout reads aLabel, buttons[0] is the B slot — parking PICK there painted FIRE)' , supports: ['dpad', 'full']},
        builtBy: 'forge',
        genre: 'sim',
        added: '2026-10-30',
        visibility: 'private',
        tapStart: false,
        component: FloorBossGame,
        label: 'FLOOR BOSS',
        theme: 'dark',
        description: 'An original robot-warehouse management sim on the Plaicraft sim kit (#1144) — think SimCity for a fulfillment floor. You run the night shift: an intake conveyor feeds a stow arm, hauler robots stock orange pallet racks, and orders with deadlines pour in from the right rail. Everything is pointer-first: click a bot then a rack to dispatch it, click a broken bot repeatedly to turbo-repair, click a jammed aisle to back one bot off. Spend throughput on racks and new robots — a tight layout ships more, and a stow arm with nowhere to put cargo stalls the whole belt. Rush-hour waves pay 1.5× on top of everything; expired orders strike against you, and three strikes means the boss ends your shift early. Beat the quota (1000 units in 150 seconds) for the clean shift report. Auto-dispatch keeps the floor moving while you manage the exceptions; pin an order card to make its picks first. The whole floor is seeded and deterministic, and every shift saves a Plaicraft episode, so one seat can be a model playing the manager slot against you. The attract demo is the CPU floor manager the harness proves against.',
        controls: ['Arrows / d-pad: move the floor cursor', 'SPACE / PICK: click a bot to select · click a rack to dispatch the selected bot · click a DOWN bot to repair, a JAM bot to back it off', 'Click a rack with no selection: peek its stock · click an order card: pin it as priority', 'B / TOOL: cycle build tool (rack $60 → hire bot $150 → off), then PICK a floor cell to place', 'Top bar chips: AUTO (F) toggles auto-dispatch · RACK (R) · BOT (H)', 'Watch the wear bars — a worn-out bot stops until clicked; two stuck bots make a JAM', 'Rush hour pays 1.5×; three expired orders and you are fired; make quota 1000 before the clock runs out', WATCH_HELP, '?: pause and read the shift rules'],
    },
    {
        path: '/short-order-shout',
        showcase: 'coop',
        pad: { layout: 'dpad', aLabel: 'TAKE', buttons: [{ label: 'TOSS', code: 'KeyB' }], reason: 'kitchen work on a grid: arrows walk, TAKE grabs/uses/stirs/serves at whatever you face, TOSS flings ingredients and dishes over the counter · full pad offered #4323 sweep · aLabel owns the A face (#12003: faceLayout reads aLabel, buttons[0] is the B slot — parking TAKE there painted FIRE)' , supports: ['dpad', 'full']},
        builtBy: 'forge',
        genre: 'sim',
        added: '2026-10-31',
        // #5363 art pass — the in-canvas bottom strip owns the whole band: seat
        // chips, the legend line (ARROWS MOVE SPACE TAKE B TOSS V RADIO), RTT
        // pips and the MIC/VOX thumb boxes all live there, and the shell footer
        // (JALFERN.COM + label) painted over it in attract, select and live.
        // The game owns its bottom band (Frogger #3436 / LeM #4258 / Galaga
        // #4414 precedent); the shell footer opts out.
        footer: 'none',
        visibility: 'private',
        tapStart: false,
        component: ShortOrderShoutGame,
        label: 'SHORT ORDER SHOUT',
        theme: 'dark',
        description: 'An original co-op cook-up (#1248): an all-night diner cut in two by a long pass counter. One side has the walk-in cooler, chop board, two burners, tap and ONE shared soup pot; the only service window is across the counter - dishes cross by hand around the end or mid-air over the top. That is the shout: SOUP needs potato, then tomato, then two stirs while it rolls (ignore it and it boils over - rinse the pot and start again). A MELT needs the board: bun down, tomato sliced on it, seared patty last, then someone carries it to the window while someone else keeps the burners honest. Leave a patty past its sear and the burner catches fire - cup of water from the tap, douse it, before it spreads. Drop anything on the floor and stations refuse it until you rinse. Tickets print on the dot-matrix rail with timer bars; serve the matching dish for points plus a time tip (tomato garnish +25), and three expired tickets get you fired before the 150-second whistle. Any seat can be you: 1-4 cooks, seat 2 optionally shares the keyboard (WASD + F/G), CPU cooks play by the same pads you do, and the whole shift is seeded and deterministic so a trained model can take the pass seat later.',
        controls: ['Arrows / d-pad: walk the cook (you face where you walk)', 'SPACE / TAKE: take from the cooler - fill the cup at the tap - sear patties on a burner - board builds - stir the boiling pot - ladle ready soup - rinse a ruined pot or a dirty item - serve at the window', 'B / TOSS: fling what you hold over the counter - ingredients land on stations that accept them; a dish caught by a runner is one step from the window', 'Attract: any key or tap - Select: arrows pick 1-4 cooks, P makes seat 2 HUMAN (WASD + F take + G toss), SPACE starts the shift', 'One item per cook - handoffs and timing ARE the game; solo works, two cooks shout', '3 strikes (expired tickets) ends the shift; quota 900 wins the CLEAN SHIFT stamp', '?: pause and read the house rules', 'Online (#1291): ?net=host opens a room, friends join ?net=join&room=CODE (QR included) - your device drives your seat, open seats CPU, host can keep a WASD+F/G partner seat (P)', WATCH_HELP + ' — the cook-and-runner pair that makes quota on every test seed works the pass'],
    },
    {
        path: '/gravel-yard',
        showcase: 'coop',
        pad: { layout: 'dpad', aLabel: 'DIG', buttons: [{ label: 'DIG', code: 'Space' }, { label: 'DUMP', code: 'KeyB' }], reason: 'the yard runs on one law: arrows drive where you face, DIG works the cell in front (cut gravel at the pile, load at a bay, cycle the gate at the console), DUMP lets it go (into the hopper, at the dock, and it also jogs a jammed screen) · full pad offered #4323 sweep. #12007: the A face dispatches Space — DIG (the in-play legend reads SPACE WORK, the marquee says DIG) — but faceLayout defaulted its label to FIRE; fire lives nowhere in this game, so the phone A face reads DIG' , supports: ['dpad', 'full']},
        builtBy: 'forge',
        genre: 'sim',
        added: '2026-10-31',
        visibility: 'private',
        // #4843: the bottom strip is the yard's own bottom surface (seat tags +
        // controls, and the radio banner just above it) — the site footer used to
        // paint JALFERN.COM over it, so the strip opted out like TenDeep (#1351).
        footer: 'none',
        tapStart: false,
        component: GravelYardGame,
        label: 'GRAVEL YARD',
        theme: 'dark',
        description: 'An original co-op heavy-metal sandbox (#1253): a golden-hour gravel yard where the information is cut three ways. The DIGGER sees the pile and its wet seams - wet gravel jams the screen plant. The SCREEN wears the grade chart - gate WIDE pours coarse, NARROW pours fines - but knows no orders. The TRUCK owns the order board at the gate - grade x units before the deadline - and shouts it on the radio. Nobody alone knows the whole job: run the chain (dig, dump into the hopper, batch it through the gate into the two graded bays, load, tip at the trailer) and talk to your crew. Jammed? Jog it. Wrong grade at the gate is a refusal, and three refusals ruin the shift; lapsed orders cost credit. 180-second shifts, 600C makes the CLEAN SHIFT stamp. 1-3 hands: you always start on the digger; the truck seat can share the keyboard (WASD + F/G); unfilled seats run CPU crew members that emit the same pads you do - and every radio call they make is what THEIR seat would see, so solo you play by ear.',
        controls: ['Arrows / d-pad: drive the digger (you work the cell you face)', 'SPACE / DIG: cut gravel facing the pile - load a bay facing it - cycle the gate WIDE/MED/NARROW at the console (the pad you pull up onto, right of the funnel)', 'B / DUMP: tip the bucket into the hopper from the pad below the funnel - tip the truck bed at the trailer spots - jog a JAMMED screen (also starts a batch from the console pad)', 'The radio banner says what the other seats see: orders (TRUCK), jams and spill (SCREEN), wet seams (DIGGER)', 'Attract: any key or tap - Select: arrows pick 1-3 hands, P makes the truck seat HUMAN (WASD + F/G), SPACE or TAP starts the shift', 'Three refusals at the gate ruin the shift; lapsed orders cost 20C; 600C before the 3:00 whistle stamps the CLEAN SHIFT', '?: pause and read the yard rules', 'Online: the waiting room shows the code, a QR for the next phone and a tap-to-copy invite link; joiners seat by order (truck, then console) and the host starts', WATCH_HELP + ' — the crew that stamps CLEAN SHIFT on every test seed drives the yard'],
    },
    {
        path: '/talk-me-down',
        showcase: 'ai',
        pad: { layout: 'dpad', aLabel: 'DO', buttons: [{ label: 'PAGE', code: 'KeyB' }], reason: 'wires, dials and glyphs want exact aiming: arrows aim at the module part, DO commits the verb (cut/SET/press), PAGE flips the manual rail · full pad offered #4323 sweep' , supports: ['dpad', 'full']},
        builtBy: 'forge',
        genre: 'puzzle',
        added: '2026-10-31',
        visibility: 'private',
        tapStart: false,
        component: TalkMeDownGame,
        label: 'TALK ME DOWN',
        theme: 'dark',
        description: 'An original split-info bomb puzzle (#1252): ONE SEES THE BOMB, THE OTHER HOLDS THE MANUAL. The panel shows only facts - a serial plate, a bar of LEDs, a colored bolt, modules stamped N3 / D1 / G2 - and never a rule. The manual is a typewritten rulebook whose entries answer exactly those stamps: NEON means cut ONE wire, DIAL means set the number then SET, GLYPH means press three symbols in order. Neither seat can solve a bomb alone; between two humans there is only the couch - or the mic (V: shout "cut red" and the right wire pulses green). Solo, a CPU partner holds the manual and prints orders on the LCD rail. Wrong verbs spark: the module locks, five seconds burn off the fuse, and one of three breakers trips. Bombs get meaner - more modules, deeper rule variants, shorter fuses - and five cleared wins the SQUAD CHIEF stamp. Seeded and deterministic (seed + per-seat pads => identical hashes) so a trained model can take either seat later. #1880 lifts the couch into two rooms: host a squad room (?net=host — you keep the bomb) and send the link (?net=join&room=CODE) — your friend sits at the manual on their own screen, and the only shared sense is the phone call. Guest leaves mid-bomb? The CPU manual takes the rail back and the run still wins. You leave? The page holds still — the manual seat owns no hands. #1894 gives every keyboard a mouth: X types the call — the same grammar the mic feeds, entered or shouted — the phone call stays the only wire.',
        controls: ['Seat 1 DEFUSER - Arrows / d-pad: UP/DOWN pick a module, LEFT/RIGHT pick a wire, dial number or glyph', 'SPACE / A: the verb - cut the wire - press SET on the dial - press the glyph', 'B / PAGE: hide or show the manual rail (solo); mic V shouts: "cut red", "turn to seven", "press star", "set"', 'X types the call when there is no mic: letters and digits compose, ENTER shouts it through the same grammar, X or Escape puts it away - while typing, the keys are a mouth: arrows move nothing', 'Seat 2 MANUAL (2P keyboard) - WASD page and line, F flags a rule: the defuser sees READ N3 on the module', 'Online (#1880): ?net=host opens a room (share the link) - ?net=join&room=CODE seats you at the manual; arrows AND WASD both drive your seat; host Space arms the first bomb', 'Attract: any key or tap - LEFT/RIGHT pick 1P or 2P - SPACE starts', WATCH_HELP + ' — the solver that proves every bomb clearable defuses its own (couch only — online the wire is the squad)', 'Three strikes or a zero fuse ends the run; 5 bombs = SQUAD CHIEF', '?: pause and read the squad card'],
    },
    {
        path: '/fire-crew',
        showcase: 'coop',
        pad: { layout: 'dpad', aLabel: 'SOAK', buttons: [{ label: 'FLARE', code: 'KeyB' }], reason: 'the hose is the thumb business: arrows aim the nozzle, SOAK opens the line, FLARE punches light through the smoke; rescue and ladder ride autopilot on phones · full pad offered #4323 sweep' , supports: ['dpad', 'full']},
        builtBy: 'forge',
        genre: 'sim',
        added: '2026-10-31',
        visibility: 'private',
        tapStart: false,
        component: FireCrewGame,
        label: 'FIRE CREW',
        theme: 'dark',
        description: 'An original co-op firefighting game (#1254): a night warehouse, six people trapped, and a crew that cannot see through the smoke. FIRE SPREADS CELL BY CELL, biased by a wind that shifts without warning - watch the vane or the flame front arrives from behind. FLOORS GIVE WAY: a tile that burns out its fuel opens into a hole, and routes replan themselves mid-run. The seats see DIFFERENT THINGS - the hose cuts a flashlight cone, the rescue worker has a lamp, and only the LADDER seat has eyes on the LOFT, so the one person who can shout "victim up there" is the one holding the stick. HOSE soaks and refills at the hydrant, RESCUE grabs and carries to the ambulance, LADDER raises the stick and BRACES it when a gale tries to slip it. Any seat can be human, CPU or model: solo is one firefighter and two autopilots, couch play takes three keyboards. Two minutes on the structure clock, six victims out, seeded so a replay or a trained model can take any seat later.',
        controls: ['Seat 1 HOSE - Arrows / d-pad walk and aim, SPACE / A soaks (tank drains, stand at the hydrant to refill), B / FLARE lights a burst through the smoke', 'Seat 2 RESCUE (2P keyboard) - WASD walk, F grab a victim on your tile, F again at the ambulance; walking onto a victim grabs, walking into the ambulance hands over', 'Seat 3 LADDER (3P keyboard) - IJKL walk the truck line, U holds the stick up (and braces it in a gale), O lowers', 'Attract: any key or tap - LEFT/RIGHT size the crew 1-3, SPACE / tap sends the engine', 'Two-minute structure clock; burned floors collapse - a victim that falls is lost, three knocks drag a firefighter out for four seconds', WATCH_HELP + ' — the crew on the proven route sweeps the dark side, walks the loft, and carries all six out', '?: pause and read the dispatch card'],
    },
    {
        path: '/rally-co-driver',
        showcase: 'coop',
        // #11980: the driver IS the thumb — #4331 dropped the WHOLE pad over
        // the guest-only '3', which left a phone with no steer and no throttle
        // at all (scout round 1: the stage was undrivable on phones). The
        // registry pad carries the driver's verbs only; the guest '3'/KeyB
        // stays in the component's secondAction, exactly where #4331 put it.
        pad: { layout: 'stick', aLabel: 'HANDBRAKE', buttons: [], supports: ['stick', 'full'], reason: 'one thumb on the floating stick is the whole driver: up = throttle, the diagonals throttle AND steer together (the dpad tracks one pointer, so a cross could never hold throttle and a steer at once — #11980 scout), down = the foot brake, the A face the handbrake the legend names; the guest-only 3 is not here by #4331 · full pad offered #4323 sweep' },
        builtBy: 'forge',
        genre: 'racing',
        added: '2026-10-31',
        visibility: 'private',
        tapStart: false,
        component: RallyCoDriverGame,
        label: 'RALLY CO-DRIVER',
        theme: 'dark',
        description: 'An original night rally (#1251) where the road hides itself: fog and blind crests eat the line of sight, and the only thing that tells you what is over the next hill is the co-driver\'s pace notes. The stage is a seeded ribbon of two hidden laps; the score is the clock, and the car must hold the ribbon (gravel beyond the white studs bleeds speed). Seat 1 is the driver - throttle, brake, handbrake, steer - who can only SEE what the fog admits. Seat 2 is the co-driver: CPU by default, or the shared keyboard (Q/W/E = left 1/2/3, A/S/D = right 1/2/3, Z = straight) or spoken notes (V opens the mic: "left two", "hard right", "straight on"). A note that reaches the driver late is the co-driver\'s fault - the stage report grades every corner called, late or missed, so a great stage is a fast one the two of you talked your way through. The whole stage is seeded and deterministic, and the attract demo is the CPU pair the harness proves against.',
        controls: ['Arrows / d-pad: steer (A = handbrake - looser line, slower)', 'SPACE / A-button: handbrake', 'Up arrow: throttle - Down: brake - lift before the flat, the notes say where', 'C: seat 2 switches CO-D CPU / KEYS (QWE left, ASD right, Z straight - a tap is a note)', 'V: speak the notes (mic consent first) - "left two", "hard right", "straight on"', 'Watch the NOTES card top-left: it is all you know about the road ahead', 'Two hidden laps; off-track bleeds speed; the clock is the score', WATCH_HELP + ' — the pace brain drives, the co-driver calls (offline)', '?: pause and read the stage rules'],
    },
    {
        path: '/bomb-defuse',
        // #12080 item 5: the face object-contains into the whole frame and its
        // bottom HUD band (SCORE / SYNC WINDOW / P2 CPU) owns the bottom — the
        // site footer painted over it once the board went full-bleed at desktop
        // (TEN-DEEP #1351 / MYST precedent: a route whose own bottom surface is
        // the footer's collision opts out).
        footer: 'none',
        showcase: 'coop',
        pad: { layout: 'dpad', aLabel: 'ACT', buttons: [{ label: 'HOLD', code: 'KeyB' }], reason: 'every step asks for two things at once: the d-pad aims the cutter arm, ACT turns the key / snips / seats the needle, HOLD pins the stabilizer bar · full pad offered #4323 sweep' , supports: ['dpad', 'full']},
        builtBy: 'forge',
        genre: 'puzzle',
        added: '2026-11-07',
        visibility: 'private',
        tapStart: false,
        component: BombDefuseGame,
        label: 'BOMB DEFUSE',
        theme: 'dark',
        description: 'An original simultaneous two-hand co-op defusal pair (#1800, PLAICRAFT #1711 fifth title): NOTHING ONE HAND DOES COUNTS. Every step of every bomb has ONE sync window and demands BOTH seats inside it - turn the two keys together (SYNC), snip both blades through the same lit color (CUT), or one player pins the stabilizer bar while the other seats the swinging pressure needle into the green (VENT: hold + seat, or the pressure surges). Strikes do not end the run - they EAT TIME: a broken sync window costs four seconds, nicking the wrong wire two, a vent surge six, and an unvented pressure step burns the fuse double while it waits. Three bombs (60/50/40 seconds) with windows shrinking from 1.25 s to 0.8 s and steps growing 3-4-5; zero fuse and the field unit is a smoking hole. Solo, an honest CPU partner covers seat 2 - it leads when you stall and follows the instant you arm a blade; at the select screen, CO-OP seats a second keyboard crew (WASD + F/G). Words coach but never act: V opens the mic and "both keys", "cut blue", "hold!" pulse the right controls (the pad commits). Seeded and deterministic (integer-hashed state - seed + per-seat pads replay to the same hashes) so the recorder and a future model seat can take either hand.',
        controls: ['Arrows / d-pad: UP/DOWN cycle your cutter arm through RED-BLUE-GREEN-YELLOW (CUT steps)', 'SPACE / ACT: turn your key (SYNC) - snip your blade (CUT) - seat the needle (VENT)', 'B / HOLD: pin the stabilizer bar while your partner seats the pressure needle', 'Both seats must land inside the flashing SYNC WINDOW - watch the bar drain', 'Attract: any key or tap - ARROWS pick SOLO (+CPU) or CO-OP (2P keyboard) - SPACE starts', 'Seat 2 (CO-OP): WASD aims the arm - F acts - G holds the bar', 'V: coaching words on the mic - "both", "cut red", "hold" - words pulse, pads commit', 'Nicking a wrong wire costs 2 s, a broken sync window 4 s, a surge 6 s; zero fuse = KABOOM; three bombs cleared = the run', WATCH_HELP + ' — the two-hand solver that clears all three bombs drives both seats — any input takes back your hand', '?: pause and read the crew card'],
    },
    {
        path: '/contra',
        showcase: 'flagship',
        pad: { layout: 'dpad', aLabel: 'JUMP', buttons: [{ label: 'FIRE', code: 'KeyX' }], supports: ['dpad', 'full'], reason: 'the cabinet seam: the thumb jumps and the finger fires — arrows run and aim all eight ways; full offered #3118 (chrome audit clean — ✕ JUMP · ○ FIRE, no verb lost)' },
        builtBy: 'forge',
        genre: 'shooter',
        added: '2026-11-19',
        visibility: 'public',
        tapStart: true,
        component: ContraGame,
        label: 'CONTRA',
        theme: 'dark',
        description: 'The run-and-gun Jon commissioned for the shelf (#1530 — "which title joins the arcade next? — CONTRA"), stage 1 of Konami 1987\'s jungle. Arrows run and AIM IN EIGHT DIRECTIONS while you run; one hit kills — on both sides — and you carry three lives and a brief flicker of mercy on respawn. Military bullets trace toward you from soldiers that sprint in from the tree line and from SANDBAG TURRET POSTS that lead their shots; TNT BARRELS sit on the path and chain when shot, killing anything the blast reaches — including you if you linger. Catch the FLYING CAPSULE and the rifle becomes one of the wheel — SPREAD five-way, MACHINE GUN stream, FIREBAR, LASER — and the weapon is yours until you die, then it is back to the rifle. A blue soldier fights at your side: a CPU ally with his own gun, his own capsules — but ONE bank of three lives serves the team, a blue death costs the run — and on the desktop keyboard a second player drops into his seat (WASD + F/G) and keeps it. Parallax jungle runs east to the waterfall canyon, and the canyon climbs to the armored BASE GATE: two cannons, spawn doors, and one core that shines when its shutter rides open. Breaking the core is not the end: it opens the BREACH, and past it runs the machine\'s interior — a ribbed corridor of plating and a chamber where an armored HEART waits; the heart falls last in a scripted cascade, and the stage clears. The attract demo runs the autopilot the harness proves against: seed + pads replay to the same hashes, so a recording or a future model seat can take either soldier later.',
        controls: ['Arrows / d-pad: run and aim all 8 ways (aim up, or diagonals while running; aim down only in mid-air)', 'DOWN on the ground is the cabinet duck — press it to KNEEL, again to lie PRONE; UP stands. Low profiles fire level off the deck and shrink under the tall rounds, but crawling is half speed — and the ground stays lethal', 'SPACE / Z / A: jump — hold DOWN + jump on a walkway to drop through', 'X / C / B(FIRE): the trigger — hold for auto-fire', 'Catch the orange CAPSULE for a letter of the wheel — S SPREAD, M MACHINE GUN, F FIRE, L LASER; capture dies with you', 'Shoot TNT barrels to chain them — the blast kills soldiers and turrets, and either soldier if he lingers', 'Touching a soldier is a hit; turret and sniper rounds lead the NEARER soldier\'s lane — a hop is the answer', 'Three lives SHARED — the cabinet\'s pool serves both seats; the run ends when both seats are down with the bank empty', 'Seat 2 (desktop): WASD move — F jump — G fire — the first touch takes the blue soldier out of the CPU\'s hands', 'V: the crew radio — shout AIM UP / AIM DOWN / AIM LEVEL and FOLLOW / HOLD / SPREAD at the wingman (needs the voice grant from the record gate; Chrome hears you)', 'Reach the base gate, climb the waterfall and break the core — the breach opens the machine\'s interior, and the armored heart inside is what clears the stage', 'Attract: any key or tap takes the seat from the autopilot', '?: pause and read the ops card'],
    },
    {
        path: '/double-dragon',
        showcase: 'flagship',
        pad: { layout: 'dpad', aLabel: 'JUMP', buttons: [{ label: 'KICK', code: 'KeyX' }, { label: 'PUNCH', code: 'KeyZ', pad: 2 }], supports: ['dpad', 'full'], reason: 'the cabinet seam: thumb walks the street (depth is the dodge), the two fingers hold the fight — kick knocks down, punch jabs quick; full offered #3118 (□ PUNCH keeps the third verb on the diamond — ✕ JUMP · ○ KICK · □ PUNCH)' },
        builtBy: 'forge',
        genre: 'action',
        added: '2026-11-20',
        visibility: 'public',
        tapStart: true,
        // #4715 mechanism (#13518 scout r51): this title paints its own HUD
        // band inside the canvas top on EVERY form factor (1UP/HI, the stage
        // pill, TIME, the BOSS bar) — and on pad-band phones the shared
        // JALFERN.COM mark moves to that same top band (#885/#11499). Measured
        // at 844x390: the mark's two lines sit at y 6-52 over the canvas's own
        // y 0-46 HUD row, grey glyphs printed through "1-1 TIME 99". Declare
        // the band its own: the mark yields on pad-band phones and the shell
        // pills recede (#4715, the Mario/#6264 precedent); the desktop bottom
        // band stays byte-identical.
        topHud: true,
        component: DoubleDragonGame,
        label: 'DOUBLE DRAGON',
        theme: 'dark',
        description: 'The belt-scroll brawl Jon commissioned for the shelf (#2795 — "both flagships starting with double dragon"), the complete arcade loop of Technōs 1987\'s street classic — and it plays DOUBLE. JIMMY LEE, the red dragon, fights beside you by default: his own three lives, his own fists, the same lethal street; goons split their crowd between the two of you, three deep. Take the keys WASD + F/G/V any time — or pass a friend a second gamepad or a linked phone — and a human takes Jimmy\'s seat drop-in for the rest of the run; when a seat empties its pool the partner carries on, and the fallen dragon returns with one life at the next stage — game over only when both banks run dry. Billy Lee — the blue dragon — walks NIGHT-WALNUTS STREET in deep space: the street is a BAND and UP/DOWN steps toward or away from the fence — a half-step back and a thug\'s swing flies past your nose. SPACE hops, X roundhouse-KICKs (knockdowns), Z jabs; a swing asked for while TWO goons close in comes out as the signature SPIN BACK-HEEL, boots in both directions. The cabinet\'s strength graph rides the bottom of the screen: five units of health per dragon — a thug\'s punch takes a slice, thrown steel two, and only an empty meter (or Willy\'s magazine) costs a life; three lives and a flicker of mercy on respawn. The WEAPONS WALL: knives fly flat down the lane and land back on the street for you to spend, the WHIP lashes every standing man on your line, and BARRELS are solid cover until three hits splinter them and give up the steel inside. Clear Walnuts Street and THE HIDEOUT opens: a corrugated yard where armed Williamses CAST steel down their lanes — the same depth law answers thrown fire — crates eat blades before they eat you, and WILLIAMS HIMSELF, ten hit-points of lieutenant with a belt full of knives, answers for the kidnapping. Beat the duel and MARIAN is tied at the yard\'s end — two punches from either dragon cut the ropes, and the cabinet pays 1000 and THANKS YOU before the street loops, score carried.',
        controls: ['Arrows / d-pad: walk the street — UP/DOWN is DEPTH: step out of a swing, circle behind a goon', 'SPACE / A: jump — a hop beats a grab attempt', 'X / KICK: the roundhouse — knockdowns; kick a downed goon to stomp him', 'Z / PUNCH: quick jab — jabs out-stagger a windup; with a KNIFE in hand it THROWS the blade, with a WHIP it lashes; at Marian\'s ropes it cuts her free', 'Surrounded (two within reach)? Your next swing is the SPIN BACK-HEEL', 'Grabbed? Mash KICK three times before the knee lands', 'Steel is reusable — thrown knives land back on the street; armed goons drop theirs when they fall; one weapon in hand, and death costs it', 'Barrels and crates are SOLID — walk round, hop the low ones, or break them for what\'s inside', 'In the yard: when a Williams COCKS his arm, change lanes — thrown steel only kills on its lane', 'JIMMY LEE (red) fights beside you by default — the CPU dragon reads the same street you do', '2P drop-in: keyboard WASD walk · F punch · G kick · V jump, or a friend\'s own pad/phone — A jump · B kick · square/triangle/LB punch — the first press takes the red seat for the run', 'The graph at the screen\'s bottom is your health: five units per dragon, refilled with every life. Two banks of three; game over only when BOTH run dry; a fallen dragon returns with one life at the next stage', 'Attract: any key or tap takes the seat from the autopilot', '?: pause and read the ops card'],
    },
    {
        path: '/r-type',
        showcase: 'flagship',
        pad: { layout: 'dpad', aLabel: 'FIRE', buttons: [{ label: 'FIRE', code: 'KeyX' }, { label: 'POD', code: 'KeyB' }, { label: 'THROW', code: 'KeyN', pad: 3 }, { label: 'WEAR', code: 'KeyT', pad: 4 }, { label: 'BOMB', code: 'KeyY', pad: 5 }], supports: ['dpad', 'full'], reason: 'the cabinet seam: the thumb flies the R-7C through the lane war, the fingers own the fight — hold FIRE for the charge arms, tap POD to deploy and recall the S.E.E.D.; full offered #3118 (third verb #2931 rides △ THROW in the diamond, fourth #8117 rides the D key as WEAR, fifth #8854 the BOMB rides the R1 shoulder in full and a fifth chip in the dpad row — ✕ FIRE · ○ POD · △ THROW · D WEAR · Y BOMB, no verb lost)' },
        builtBy: 'forge',
        genre: 'shooter',
        added: '2026-11-20',
        visibility: 'public',
        tapStart: true,
        // #5403 art pass — the VULKAN weapon-status strip owns the canvas bottom; the
        // shared JALFERN.COM footer painted over it in attract and play (Garden Guard
        // #4495 precedent), so the entry opts out.
        footer: 'none',
        component: RTypeGame,
        label: 'R-TYPE',
        theme: 'dark',
        description: 'The pod-shooter Jon commissioned for the shelf (#2795 — "both flagships", queued behind Double Dragon by his word), stage 1 of Irem 1987\'s bio-mechanical nightmare. The camera crawls right and NEVER gives ground — linger against the left edge and the hull grinds you flat. One hit kills; three lives; a mercy flicker on respawn, and dying reverts your arm to the VULCAN stream. Catch the ORANGE CAPSULE and the arm cycles VULCAN → LASER → WAVE — the LASER is charge-and-release too: hold to build, release to spit a piercing lance, three sizes of heat. THE FORCE (S2): take the BLUE CAPSULE and the S.E.E.D. pod snaps to your nose — it PLUGS enemy fire against its shell and CRUSHES soft Bydo on contact; POD (B) launches it to the screen edge where it keeps plugging, tap again to call it home (or just fly into it). Armour spits the shell back and the left wall grinds a parked pod like everything else — the force is muscle, not a cheat; die with it attached and it burns with you. The Bydo come in waves: larvae in sine formations peel off and kamikaze your lane; armour HULL-SEGMENTS block the corridor with edge-turrets that LEAD your position; missile pods fly in, halt mid-screen and loose slow TURNING HUNTERS — out-fly them, or win the head-on duel (they home hard for a second, then straighten: a passed hunter is a past hunter). Then the dreadnought: the camera LOCKS, the field plates fall away, and the PHASE-1 BIO-SHIP fills the right screen — plated mass, tracking eyes, two turrets, a missile pod… and a maw whose armour cycles. The core takes gun damage ONLY while the gape is open. Break it: STAGE CLEAR, +5000, the score carries and the loop begins again. And the cabinet\'s second button (#8854): BOMB (Y) — three per run, CONTINUE refills the purse, death does not. One press opens an expanding burst at the hull: it erases enemy fire inside the ring, one-shots soft Bydo, and cracks armour and the PHASE-1 heart a flat bite wherever the dread stands — the gape stays the gun\'s road, the bomb is the panic answer — while the hull still dies to contact. Parallax starfield at 320x224, all sprites and sound generated in code; the attract demo flies the same autopilot the harness proves.',
        controls: ['Arrows / d-pad: fly the R-7C — the left screen edge is death, the camera never reverses', 'SPACE / X / FIRE: the trigger — the press answers with a Vulcan volley; HOLD drinks charge while the stream stays BLOCKED; RELEASE looses the charged bite — the charge has a price, as in the cabinet', 'Catch the ORANGE CAPSULE: VULCAN → LASER → WAVE CANNON', 'LASER: hold FIRE to charge, release to spit a piercing lance — three sizes of heat', 'WAVE: hold FIRE to charge (watch the gauge under the lane), release to loose a piercing crescent — three sizes', 'Catch the BLUE CAPSULE: the S.E.E.D. force pod attaches — it plugs enemy fire and crushes soft Bydo', 'POD / B: deploy the shell to the screen edge (it keeps plugging and ramming); press again — or fly into it — to redock', 'Armour refuses the pod and the left wall grinds a parked one; die attached and it burns with you', 'Catch the GOLD O CAPSULE: options — two orbs dock behind the hull and mirror your stream (double answers double: six rounds)', 'Catch the M POD capsule: a homing pair rides every main shot — and keeps loosing while a charge arm drinks, the arcade law of the fourth item', 'THROW / N (seat two: H): hurl the orbs as one-shot drones — each kills what it hits and burns; the hull runs naked until a fresh O pod re-arms the pair; the phone pad carries it as a third button', 'WEAR / T (seat two: R): turn the Force around — the shell rides the TAIL instead of the nose, plugging the rounds that chase from behind and crushing the charge that comes through; press again to nose it back. The mob from behind is answered from behind — seat two turns its OWN shell with R (the phone pad carries seat one\'s as a fourth button; on touch the CPU holds seat two and wears the tail itself)', 'BOMB / Y: spend one of the three (CONTINUE refills the purse, death does not) — an expanding burst erases enemy fire inside its ring, one-shots soft Bydo and cracks armour and the first dreads wherever they stand; the hull still dies to contact — the bomb is fire control, not a shield', 'Dying reverts the arm to VULCAN — one hit kills, three lives, respawn flickers', 'Missiles home hard at launch, then straighten — swing perpendicular and the hunter sails past', 'Turret rounds LEAD you: keep moving sideways', 'PHASE-1: the maw-armour cycles — pour fire into the core only while it gapes', 'STAGE CLEAR banks +5000; extra life every 20,000', 'Attract: any key or tap takes the seat from the autopilot', '?: pause and read the ops card'],
    },
    {
        path: '/pinball',
        pad: { layout: 'dpad', aLabel: 'PULL', buttons: [{ label: 'PULL', code: 'Space' }, { label: 'NUDGE', code: 'KeyB' }], reason: 'the thumb flips (dpad left/right), the fingers pull the plunger and nudge — three-button pinball, rung 1 · full pad offered #4323 sweep' , supports: ['dpad', 'full']},
        builtBy: 'forge',
        genre: 'action',
        added: '2026-11-24',
        visibility: 'private',
        tapStart: true,
        component: PinballGame,
        label: 'PINBALL',
        theme: 'dark',
        // #4273 art pass — the attract copy line and the flipper band own the
        // canvas bottom; the shared JALFERN.COM footer painted over both in
        // attract and play (Frogger #3436 precedent), so the entry opts out.
        footer: 'none',
        description: 'The shared pinball engine and its cabinets (#3103 ladder — "definitely pinball", start simple and work up). Real ball physics at a fine fixed timestep: 240 Hz circle-vs-segment collision under the 60 Hz shell, flippers driven by swing angular velocity so flip TIMING decides aim, a ball that carries speed, arcs under gravity and rebounds off everything. CABINET ONE is an early solid-state style table in our own look: three pop bumpers that kick and bloom light, two slingshots in the classic V, a four-target drop bank whose clear lights the BONUS ladder (x2…x5), a left outlane with a spinning spinner and a kicker that rockets the ball back into play, a right plunge lane (hold to charge, auto-plunge if you dawdle), the right firelane feeding a LOCK tower — 3 locks ignite MULTIBALL — a wraparound orbit and a magnet post, nudge with a real three-strike TILT-out, and a three-ball game that pays its bonus ladder on every drain. From #3232 the attract screen is a ROW OF CABINETS: ←/→ switch cabinets, tapping a cabinet picks and starts it in one input. EMBER RIDER is the engine second instantiation — the whole table mirrored to a left launch lane with its own hotter economy (spinner 15, bank clear 300, MULTIBALL 1200, tighter tilt, 4 s ball save) and an oxblood-gold skin. Tables are DATA on the engine — layout, rules, display — so deeper rungs never rewrite physics. MODERN bar: a lit, reflective playfield, neon-roped rubbers, glowing 7-segment score, particles and screen shake; every action sounds through synthesized audio. All art and sound original, generated in code.',
        controls: ['LEFT / RIGHT arrows (or dpad): flip — hold matters less than WHEN you flip', 'SPACE / DOWN / A: hold to charge the plunger, release to launch — no input for 4 s auto-plunges', 'B / NUDGE: nudge the cabinet — three nudges inside about a second is TILT and the flippers go dead till you drain', 'On a phone: LEAN the phone sideways for a quick nudge — tap TILT NUDGE at the top once to allow motion; a lean-and-back is one nudge, holding the lean never chains', 'Pop bumpers 100 · slingshots 25 · drop targets 50 · bank clear +250 and MULT x2…x5 · orbit 100 · magnet snap +50', 'The spinner in the outlane pings per turn; the kicker fires you back up the playfield', 'Round the dome into the FIRELANE and the tower LOCKS the ball — 3 locks, MULTIBALL; a wraparound orbit chains into the lane', 'Drain pays BONUS = targets hit this ball x 50 x MULT — clear the bank early, hit bumpers, drain rich', 'Three balls; the bonus ladder resets each ball — every ball is a fresh run-up', 'Attract: the ROW OF CABINETS — arrows switch, SPACE or tapping a cabinet takes the seat (EMBER RIDER mirrors the table and raises the stakes)', '?: pause and read the rules card'],
    },
    {
        path: '/stomptown',
        pad: { layout: 'dpad', aLabel: 'PUNCH', buttons: [{ label: 'EAT', code: 'KeyB' }], reason: 'the monster seam: arrows run the street and scale towers, the thumb throws punches, the finger eats what runs, the C button hauls a car and hurls it · full pad offered #4323 sweep' , supports: ['dpad', 'full']},
        builtBy: 'forge',
        genre: 'action',
        added: '2026-11-23',
        visibility: 'private',
        tapStart: true,
        component: StomptownGame,
        label: 'STOMPTOWN',
        theme: 'dark',
        // #12466: the game owns the top band — its in-canvas HUD plates (monster
        // name + HP, the DAY city plate, score) paint along the canvas top, and
        // on a short-landscape padBand phone the shared JALFERN.COM footer band
        // (y 6–52) printed through them at opacity 0.4. Declare the band: the
        // pills ghost (#4715 law) and the footer yields (#7040 law, Boulder Dash
        // #9537 precedent) — the plates read clean at every viewport.
        topHud: true,
        description: 'Jon\'s city-breaker prototype (#3094), promoted to a full arcade title and made our own: STOMPTOWN, a MODERN rebuild of the 1986 giant-monster-destroys-the-city idea with an original cast — GROG the ape, ZARRA the reptile, FENRIS the werewolf — and none of the original\'s names, characters, credits or audio. You are the disaster: walk the dusk boulevard and PUNCH towers until they fall flat into rubble (300 a building, more as your COMBO rides high). Buildings are climbable — grab a side, scale it, stomp the roof, and rain DOWN-PUNCHES on whatever crowds the street. SMASH the windows: four in ten hide FOOD that heals you, three in ten cold CASH, one in eight a BOMB that wipes the block clean of tanks, choppers and crowds — and one in twelve jumps out and STUNS you. The city answers back harder every day: tanks roll close and shell you, gunships strafe from the skyline, patrol cars run red lights and shoot; more arrive each dawn. EAT the fleeing traffic to knit your HP back. Or haul a car overhead with HURL and THROW it — the stolen metal flies a flat arc and crushes tanks, gunships, crowds and facades where it lands. Take an empty health bar and you shrink back to HUMAN on the boulevard while the NEWS blimp dives, lifts the little guy, and drops the giant back at full power — but the day\'s score unwinds to dawn. Three lives; zero and the papers print your obituary instead. Twelve cities stand between you and the tour title; clearing one banks 1000, prints a fresh giant and rolls the map to the next dawn. The whole tour is seeded (seed + pads ⇒ identical hashes); the attract mode drives the same autopilot stompcheck proves the city falls under.',
        controls: ['Arrows / WASD / d-pad: run the boulevard — UP at a tower side starts the CLIMB, UP/DOWN scale it, a roof is a street two floors up', 'UP / JUMP: hop — from the street beside a tower it grabs the wall instead', '← / → while on a wall: push off and drop to the street', 'SPACE / A / PUNCH: hit everything in front of you — towers, windows, crowds, tanks', 'Hold DOWN with a punch (or punch from a roof): the DOWN-CRUSHER; hold UP: hit the high floors', 'B / EAT: snap up the nearest human within reach — heals 16 and pushes the combo', 'T / HURL: grab the nearest car and haul it overhead — PUNCH or HURL again hurls it in a flat arc that crushes whatever it lands on', 'Waving civilians pay 150 extra and lift the combo — mercy is not in the score table', 'Watch the roof edge neon: it turns red when a tower is hurt; one more solid hit flattens it', 'Fall flat and the blimp hauls your human half back — full health, but today\'s score rewinds to dawn', 'Three lives; each new city prints one more (up to six)', 'Twelve cities = the tour; clearing one banks +1000 and a score bonus for every soul and vehicle you leave standing', 'Attract: any key or tap takes the boulevard from the autopilot; ◀ ▶ on the title picks your monster', '?: pause and read the disaster card'],
    },
    {
        path: '/grind-city',
        // Scout r28 (#13197) — the cabinet footer band sat ON the game's own
        // bottom-centre text: the coach chip (bottom-16) measured a 14px
        // overlap with the fixed JALFERN.COM band (chip bottom 656 vs footer
        // top 642 at 1280x720) every time a teach hint lit, and the over
        // card's bottom prompt ("SPACE — BACK TO THE PLAZA") printed through
        // the same band on every run. Decoration yields to function (#7040),
        // the #6872/#5492/#6613 law: a route whose HUD owns the band opts the
        // watermark off. The attract title and the card grid lose nothing —
        // they sit clear of both bands; the phone top band loses the mark too
        // (measured clear of the over card's title at 390x844).
        footer: 'none',
        tapStart: true,
        pad: { layout: 'stick', buttons: [{ label: 'PUMP', code: 'ShiftLeft' }], aLabel: 'OLLIE', analog: false , supports: ['stick', 'full'], reason: '#4323 sweep — full carries the same verbs through the same channels (#3108 law): d-pad steers where the stick does, ✕/○ ride the declared codes'},
        builtBy: 'forge',
        genre: 'racing',
        added: '2026-11-24',
        visibility: 'private',
        component: GrindCityGame,
        label: 'GRIND CITY',
        theme: 'dark',
        description: 'A skate park in the spirit of Tony Hawk\'s Pro Skater (PlayStation, 1999) — our own park, our own skater, no brands (#3106). One park made great: a drop-in ramp that makes your speed, a 2.8 m halfpipe you cross and pump, a deep bowl, a trench to fly (the GAP OF THE DAY), kicker ramps, rails and a long coping to grind — curves everywhere, and one analytic concrete surface that the renderer triangulates and the physics rides, to the tick. The trick economy is the game: ollie (A), grab mid-air (hold A), kickflip (B in the air), manual on landing (press A as you land, hold to balance), and ollie-onto-a-rail grinds with a balance meter you steer. #3289 adds the lip vocabulary: HOLD B on a rail = FEEBLE/CROOKED grab (double trickle, steadier meter), and ↓+A at a coping lip = STALL (tail locked in the coping, lean the meter, pop out chain-alive). Every UNIQUE trick in one line raises the multiplier — a Grab+Flip+Manual+Gap chain banks x4, x5 — but a bail forfeits everything the line hasn\'t banked clean. RUN 01 is two minutes against a goal list: score 1200, collect the gold letters S-K-A-T-E, and clear the gap; do all three and you rule (+10000). FREE SKATE is an open session. MODERN look: chase-cam with screen shake, grind sparks and carve spray, spinning gold letters, a chunky cap-wearing skater who crouches, grabs, leans grinds and tumbles convincingly. All art and sound synthesized at runtime; sim is pure and seeded — the attract line is the same autopilot grindcheck proves every goal inside 2:00. #3246 adds the second line: carry speed up the south wall to a roof-deck run with its own coping rail, 14 gems off the win line (+100 each, all 14 = GEM RUN +1500), and a secret bowl hidden east of the plaza.',
        controls: ['← / → (or d-pad / stick): steer and carve — the park is one direction of travel, lean into transitions', 'SPACE / A: ollie — on the ground; HOLD in the air to grab (release before landing); PRESS as you land to manual, hold to balance, a quick tap of ← / → mid-manual turns a Manual 180', 'SHIFT / B: pump — crouch the transitions to build speed; in the air it kicks a kickflip (complete it before landing or eat it); HOLD on a rail = rail grab (FEEBLE forward / CROOKED fakie — double points while held, steadier meter)', 'Land a completed 180 ollie while rolling = SWITCH stance — every trick pays +25% until another rolling 180 straightens you; the green chip says the stance you\'re in', 'Clean trick commits CHARGE the SPECIAL meter (a Revert fills two) — the cyan chip counts the segments; once it reads SPECIAL READY, your next air fires it: the world slows to half speed and every trick pays DOUBLE for 3 seconds; bailing doesn\'t refund the spell', '↓+SPACE at a coping lip: STALL — lock the tail in the coping, steer to balance the lean, press SPACE again to pop out with the chain alive', 'Near a rail or coping while airborne: you auto-latch — steer LEFT/RIGHT to keep the balance meter off the red', 'The gap: build speed down the drop-in, ollie off the kicker, fly the trench clean', 'Chains bank ~0.5 s after you land clean — greedy lines multiply, bails forfeit', 'Gems +100 · the SECOND LINE: carry speed up the south wall onto the roof · skate off the map east to find the SECRET', 'RUN 01: 2:00, score 1200 + S-K-A-T-E + the gap · FREE SKATE: no clock', 'Waiting line: leave mid-run and it waits — back at the plaza press R (or tap the chip) to return at the same tick with score and clock intact; a line older than a day retires', 'Attract: tap a card (or ▲▼) picks one of the nine stages · ◀ ▶ picks RUN or FREE SKATE · any key or tap drops in · ? pause'],
    },
    {
        path: '/tidal-rush',        pad: {
            method: 'stick', analog: true, supports: ['dpad', 'full'],
            aLabel: 'HOP',
            buttons: [{ label: 'BOOST', code: 'ShiftLeft' }],
            reason: 'the left thumb IS the handlebar — push soft to rail a gate, push hard to throw the ski sideways; throttle rides the stick up-line, B burns the sprint · the BRAKE rail carries the air verbs (#6777: the stick’s sectors are exclusive, so brake + gas can only coexist on a second held code) · full pad offered #4323 sweep (d-pad rails digitally, ✕ SPIN · ○ BOOST) · the A face wears the water verb at rest and swaps to SPIN in the air through the padVerbs store (#11684 scout r26 — on a touch surface the HOP was invisible: the only face that hops read SPIN)',
        },
        // #4129: the game's own bottom band (toast row + sprint bar + legend) and
        // the attract copy both sit bottom-centre — the shared JALFERN.COM footer
        // painted across both (Frogger #3436 precedent: the game owns its bottom band).
        footer: 'none',
        builtBy: 'forge',
        genre: 'racing',
        added: '2026-11-24',
        visibility: 'private',
        tapStart: true,
        component: TidalRushGame,
        label: 'TIDAL RUSH',
        theme: 'dark',
        description: 'A jetski slalom in the spirit of Wave Race 64 (Nintendo 64, 1996) — our own riders, our own bay (#3104: SUNNY BAY and STORM BAY). THE WATER IS THE GAME: one analytic Gerstner swell table drives everything — the same waves that displace the rendered sea in the vertex shader are the surface the hull floats, leans and launches on, to the tick, in EITHER weather. Buoy slalom racing: pass RED on your right, YELLOW on your left; a clean pass charges the sprint, a miss chokes the throttle for a beat while the field goes — and the line you skipped is caught whether you skirt it wide or crawl the shore. Analog steering with real body-lean — the rider banks into the turn, spray arcs off the hull, the bow pitches over the chop. And A is never dead on the water: one tap HOPS the ski over the trough — a flat skip that banks no trick, because the send pays and the skip carries (#6969). Hit a falling crest at speed and you fly: hold SPIN to whip a 360 (+250) or pin the bar sideways for a BARREL ROLL (+200), each banking a boost on landing. Three laps against two seeded CPU skis (Mako and Tundra) that run their own lines and take their own air. Pick your weather on the menu: STORM BAY re-rolls the swell every lap — taller main swell, wandering direction, bruised sky, wind-driven rain, lightning over the whole bay; the same sea table proves it rides exactly what it draws. MODERN bar: GPU sea with fresnel sky-reflection, sun glitter and crest foam, graded sky with a low sun, distance haze — and an honest phone budget: capped pixel ratio, no shadow maps, pooled particles. All art and sound synthesized at runtime; the physics and the pixels read the same sea. BAY SERIES (#6168): a WR64-style championship — 4 races on alternating bays, each on its own seeded course, WR64 points (7/4/2) carrying across a standings sheet; the field keeps racing past your line and the season settles when every hull crosses. Bays alternate, points carry, champion crowned on the final sheet. TIME TRIALS (#6846): WR64’s clock attack — race the bay’s FIXED course solo and chase the best time this machine has recorded. STUNT RUN (#10438): WR64’s points run — the same fixed course with THE CUT striking the field to a solo rider, 120 seconds on the clock and the horn the only judge; clean passes, landed air tricks and pass-through RINGS (+100 each, the hoop standing in the water on the racing line) bank points against a per-course POINTS BOOK on this machine.',
        controls: ['UP / W or stick up: throttle · DOWN / S or the BRAKE rail: brake', 'LEFT / RIGHT (or the analog stick): steer — the ski leans, harder the more you push', 'SPACE / A on the water: HOP — one press skips the trough; a tap, not a hold, and the water breathes between hops', 'SPACE / A in the air: SPIN — complete a 360 off a crest for +250 and a boost', 'Full-lock steer in the air: BARREL ROLL — land the full rotation for +200', 'Airborne: BRAKE alone winds a BACK FLIP (+300) · brake + gas holds the HANDSTAND (+150 per 0.16 s inverted, cap 3/air)', 'SHIFT / B: burn the sprint meter on the straights', 'STUNT: the horn is the only judge — 120 s on the clock, clean passes, landed air tricks and pass-through RINGS (+100) bank POINTS against the per-course POINTS BOOK', 'RED buoy on your RIGHT, YELLOW on your LEFT — misses choke the throttle; clean passes charge sprint', 'Three laps; place decides the finish bonus', 'Attract: ◀ ▶ or tap the chips picks SUNNY or STORM BAY · ▲ ▼ walks RACE, BAY SERIES (4 races, bays alternate, WR64 points 7/4/2 carry), TIME TRIAL (solo clock attack on the bay’s fixed course) or STUNT (points run on the same fixed course) · R cycles the rider seat · C seats a second player (couch 2P, RACE offline) · any key or tap takes the seat · ?: pause and read the rules'],
    },
    {
        path: '/skyward',
        pad: {
            layout: 'stick', analog: true, method: 'stick', supports: ['stick', 'dpad', 'full'],
            aLabel: 'GO', buttons: [{ label: 'DROP', code: 'KeyB' }],
            reason: 'a flyer lives on the analog: thumb banks and pitches the three craft, GO starts the exercise at a marker and holds the belt lit, DROP lets the crates go · full pad offered #4323 sweep (d-pad banks digitally, ✕ GO · ○ DROP)',
        },
        builtBy: 'forge',
        genre: 'adventure',
        added: '2026-11-24',
        visibility: 'private',
        component: SkywardGame,
        label: 'SKYWARD',
        theme: 'dark',
        description: 'A flight school in the spirit of Pilotwings (Nintendo, 1991), wholly our own: three craft, three exams, one seeded island — Gullwing Isle, built from the forge\'s own ocean, SHORE, mountain and thunderstorm demos, so the swell the plane skims over and the thermals the glider climbs are the same analytic fields the GPU draws. The PLANE threads a RING RUN of eight glowing gates over the bay (+100 a ring, time bonus under par 30 s); the HANG GLIDER launches off the saddle and soars the four thermal columns down onto the bullseye — dead centre is 1000, the sand is free — and on the way, the painted RUNWAY pays the nerve: touch it soft and straight, and the farther down the strip you land the better, up to FULL STRIP 700; the ROCKET BELT skims the surf line at mast height and drops supply crates on three beach pads, accuracy paying 333 deep to 111 wide. Banked all three once and the instructors VOSS, NIMBUS and PIP stamp your LICENSE — STUDENT, WINGS at 1500, ACE at 2400. Between exams the island is a toy: free flight is the resting state, and the storm cell east of the isle is now a COURSE — the THUNDERPASS drives five violet gates through the cell: in at the rising west edge, down through the core downdraft, out the east exit (+140 a gate, time bonus to 300 under par 30 s; clear all five and the licence card sports STORM WINGS) — and the runway catches PLANES too: scrub below cruise, flare soft, and the strip scores the roll from SHORT 150 to FULL STRIP 700 for a WHEELS badge (touch-and-go allowed — the school loves practice). The thermals drift with the sea-breeze, cloud and lift moving as one field. The school apron recycles craft (B at the dock hands you the next one). Crashes are school-forgiving — the ground crew ferries you back. Seeded and deterministic (seed + pads ⇒ identical hashes): the attract mode flies the same autopilot skywardcheck graduates on, across five seeds and both pad types.',
        controls: ['Left stick / arrows: bank and pitch on all three craft — up = nose up', 'SPACE / A: context — start the exam at a glowing marker; HELD on the rocket belt: thrust', 'B / DROP: drop a supply crate (belt) · at the school apron in free flight: recycle to the next craft', 'RING RUN: thread the eight rings in order — only the pulsing gold gate counts', 'SPOT LANDING: hunt lift under the cumuli, flare onto the bullseye — soft and slow', 'RUNWAY: on the way to the mat, the painted strip pays too — touch down soft and straight past it: SHORT 150 · MIDDLE 300 · LONG 450 · FULL STRIP 700 (crabbed in = 60)', 'RUNWAY (plane): in free flight, the strip catches the plane too — ease off cruise, flare soft over the deck: it rolls out, bank the zone, pull back for a touch-and-go or coast to the ground crew', 'RUNWAY (belt): settle QUIET over the strip — under 2 m/s down, under 4 m/s across, and straight — and it parks with the zone banked: SHORT 150 → FULL STRIP 700 (crabbed in = 60); A / SPACE lifts her off · firm arrivals just settle, rough ones still crash', 'TARGET DROP: hover low and still over a pad before you let a crate go — drift costs', 'THUNDERPASS: at the violet beacon east of the bay, SPACE starts five gates driven through the storm cell — fight the gusts, ride down through the core, climb out east; all five = STORM WINGS', 'Crash and the ground crew ferries you back; the school keeps your best exam score', 'Attract: any key or tap starts training; all three exams banked = LICENSE', '?: pause and read the syllabus', 'online (#3429): skyward?net=host / ?net=join&room=CODE — up to 4 pilots, one seeded sky, 180 s on the bell, score wins; open seats fly the planner', 'room keys: R aborts (host) / leaves · host ANY KEY rematches · a silent pilot is held by the autopilot, never stalls the sky'],
    },
    {
        path: '/marble-rush',
        pad: {
            layout: 'stick', buttons: [], analog: true, method: 'stick', supports: ['stick', 'tilt', 'dpad', 'full'],
            aLabel: 'GO',
            reason: 'one analog vector IS the marble — push the stick and the chrome ball leans into it; deliberately the shape a tilt controller will drive next, and tilt granted #3129 (a 2-axis lean steers AND throttles through the same padState the stick writes)',
        },
        builtBy: 'forge',
        genre: 'puzzle',
        added: '2026-11-24',
        visibility: 'private',
        tapStart: true,
        component: MarbleRushGame,
        label: 'MARBLE RUSH',
        theme: 'dark',
        description: 'A fancier marble roller, original and 3D, hanging in the sky in the spirit of Super Monkey Ball and Marble Blast (#3107 — MARBLE MADNESS stays the faithful 1984 game; this is its modern sibling). THE MARBLE IS THE PRODUCT: it carries weight and momentum on an analytic manifold — one friction budget is shared between holding a curve and steering, banking tilts the budget in your favour, and everything the surface cannot hold slides you outward until the floor simply ends. Ten sky shelves build from gentle to nasty: FIRST ROLL eases you onto satin plates, SWITCHBACK banks hard, BUMPER ALLEY kicks you across the road, SWING BRIDGE puts you aboard oscillating decks you board at the right phase, SKY SHOT drops you down a ramp onto a kicker lip — then shelves 6–10 raise the bar: UPPER DECK and THE MILL time you against sweeping neon bars that knock you toward the edge, GHOST LINE threads a bumper chicane, LONG DROP asks everything of one kicker over twelve metres of air, and THE SPIRE is the exam. Late shelves arm CHECKPOINT GATES — fall past a gate and you return at the gate, clock still honest. A stage is DATA: a centerline of segments (curvature, grade, width, banking) plus props pinned in course-space, and the renderer extrudes its mesh from the SAME surface function the marble rides — drawn floor equals ridden floor, pinned by rollercheck like tidalcheck pins the sea. Short stages against a clock with GOLD/SILVER/BRONZE medals and persistent bests; the stick (arrows/dpad too, and tilt on phones) is the only instrument. MODERN bar: a chrome marble with real environment reflections and a glass swirl you can see roll, gradient skies with a sun disc and drifting cloud banks, neon edge-rails, sparks on every bumper, wind on every fall. Seeded and deterministic; the attract mode rolls the same autopilot the harness graduates on.',
        controls: ['Stick / left-right: lean the marble across the shelf — push past what the road can hold and you slide off', 'UP / W: throttle down the shelf · DOWN / S: brake — momentum is real, weight takes time', 'No gates: the SHELF is the gate — stay on it, and where it narrows, slow down', 'Banked curves (the edge-rail glows) hold MORE speed than flat ones — ride the high side in', 'SWING BRIDGES: the deck slides across the gap — wait for it at the mouth, board near its centre', 'SKY SHOT: hit the kicker lip hot off the drop-in ramp to fly the gap', 'TRICK HOP — SPACE / A: pops the marble off the deck; it costs 12% speed but air skips the sweeping bars', 'Bumpers throw +50 and a sideways kick — that kick can throw you off too', 'Medals: beat GOLD on each shelf; best times persist on this phone; five shelves, then hunt the golds', 'Fall off and the shelf restarts — the clock resets, the lesson stays', 'G: hide or show your best-run ghost — its trail, pace mark and GHOST delta go dark with it, and the choice persists', 'Attract: pick a shelf, any key or tap rolls off the start pad, ? pauses and reads the rules'],
    },
    {
        path: '/skyhook-salvage',
        pad: {
            method: 'stick', analog: true, reads: ['up', 'down', 'left', 'right', 'a'], aLabel: 'WINCH',
            buttons: [],
            supports: ['stick', 'dpad', 'full'],
            reason: 'the stick IS the ship (momentum yaw, climb/dive); the winch adds ONE A button (Space) as its motor — hold to pay out/haul, release to hold the load · full pad offered #4323 sweep (d-pad flies digitally)',
        },
        // the game's own bottom band (hull/storm gauges, wreck counter, ALT/HDG)
        // sits bottom-centre — the shared footer would paint across it
        // (TidalRush precedent: the game owns its bottom band).
        footer: 'none',
        builtBy: 'forge',
        genre: 'action',
        added: '2026-12-10',
        visibility: 'private',
        tapStart: true,
        component: SkyhookSalvageGame,
        label: 'SKYHOOK SALVAGE',
        theme: 'dark',
        description: 'A cargo airship over a storm sea — the salvage title the forge has been promising, slice by slice (#6166). Slice 1 is the sea and the ship: one analytic swell table drives everything, the same waves that displace the rendered water in the vertex shader are the surface the hull rides and the swells bite — fly low enough and the sea takes pieces of you (hull 100, waves bite below 2.2 m of clearance). The verb is the SURVEY: hold position inside each wreck\'s ring (24 m) under 55 m for three seconds and the site is surveyed, +100 and the area\'s multiplier; the ring pulses while you are in it and a light column fills as the survey takes. The field is also the brake: inside an unsurveyed ring the ship pulls itself down to a work speed (the SPD readout drops with it), so holding position is something the field does with you, not against you. Clear the field and the weather turns — the storm steps up (swell up, rain, closer lightning, wind on the hull) and a fresh, larger field of wrecks seeds: cargo ships listed on the seabed, broken barges, hulls snapped in two, all bobbing on the same sea, all strobing for you. Momentum flight, not a switch: the stick yaws and the ship banks into it, climb and dive carry speed, and the gondola\'s warm windows are the only hearth-light for miles. Hull zero is a splashdown — the sea keeps the wrecks and takes you. The winch is the second verb: hold A (Space / the pad\'s A) beside a surveyed wreck and the hook pays out, catches the hull at a submerged grab point and hauls it aboard — wet and slow until the load breaches the surface, then swinging on the rope while the ship holds station on dynamic positioning. Release and the load hangs; hold again and it reels home. Stow it and she leaves the field — an area clears by being salvaged, not by being looked at. Slice 3 adds the oil rigs: fixed jacket platforms in the same waters (half of every wreck field seeds within a 40–120 m ring around one, so a set-down is always reachable), their decks riding 9 m above the local water — above every crest the storm can raise. Haul a load up over a rig deck LOW (the hook within 16 m of the rig center, the ship under 16 m of headroom) and the deck CATCHES it: +400, the hull silhouette stacks on the deck, better pay than the hold. Fly higher and the load sails past the deck and stows aboard — the approach altitude is the skill. A submerged load drags the ship (0.55× work speed) until it breaches — breach it first and carry it dry, faster. A clear re-seeds the rig field with the wrecks, and the graduated autopilot sets 3 of 5 loads down on every win-proof seed. All art and sound synthesized at runtime; the sim is pure and seeded (seed + pads ⇒ identical hashes), and the attract mode flies the same autopilot skyhookcheck graduates on. Slice 4 turns the weather: storm cells are seeded systems that WALK the water (1–3 per area, 140–220 m across, each with its own wind bearing and drift) under dark cloud decks; inside one, the wind pushes the hull — fading linearly to the edge — while dynamic positioning eats it whenever the winch works, so the hook never drifts mid-haul. Lightning keeps its seeded cadence but lands AT A PLACE: 70% inside a cell, 30% in a fair 45–110 m ring around the ship, and it is WARNED 2.2 s ahead — an amber ring drawn at the true 16 m surge radius on the water plus a faint beam, pulsing faster as the fuse burns. Within the ring below 30 m of clearance the surge costs 8–24 hull; climb above it and the bolt finds the sea instead. The autopilot climbs for a lit fuse within 70 m, and the over-card names the killer — SPLASHDOWN, STRUCK or GROUNDED. The rig jackets are no longer scenery: below the deck the legs are solid steel — clip the footprint and she is pushed out, her momentum killed, the hull clangs. The sea is no longer the only hazard. Slice 5 gives the rigs a task: every rig seeds a CONTRACT — three deliveries to fill it on the first area, one more per area beyond — and while you carry, the HUD reads the nearest rig\'s TIER and how much of the contract is left. A FILLED contract pays a 900 bonus (+300 per area), the rig\'s crew patches 30 hull, and the rig UPGRADES: an upgraded tier pays 150 more per delivery, tasks a longer contract next, and its crown beacon changes colour (red → amber → green → blue), so the upgrade is visible on the steel. The payoff is signal flares climbing from the rig\'s flare stack. Contracts are deterministic from area — zero new rng draws, the lockstep hash never moves on its own — and a clear re-seeds fresh contracts at tier 1. Slice 6 makes the ship FEEL the wind: the push law is a named pure function the renderer reads — the nose weathervanes upwind and the hull heels downwind off eased gusts, the rain shears along the law at every streak\'s own position, vapor tears off the windward side of the envelope in a gale, and the wind bed howls louder and brighter with the push — under a low breath of sea-wind in fair weather (#6367), so a gale never arrives out of silence. Zero sim change; the differential pin proves the mirror cannot drift from the law.',
        controls: ['Stick / arrows / WASD: fly — UP climbs, DOWN dives, LEFT/RIGHT yaw (the ship banks into the turn)', 'Hold over a wreck\'s ring, under 55 m, until the survey completes — the light column fills', 'Hold A / Space beside a surveyed wreck to work the winch — pay out, hook, haul; release to hold the load', 'Carrying? Fly LOW over an oil rig\'s deck to set the load down (+400 — better than the hold); fly high and it stows aboard instead', 'Rigs carry CONTRACTS — the HUD reads T# · n/m while you carry; fill one for bonus pay, a hull patch and a better-paying, upgraded rig', 'A wet load drags — breach the surface before the long carry', 'An AMBER RING on the water is where the bolt falls in 2.2 s — climb above 30 m of clearance and the arc finds the sea, not you', 'Storm cells push the hull from inside — fight the wind, or trust DP while the winch works', 'The rig jackets are solid below the deck — clip the legs and the steel bites', 'Skim the water and the swells bite the hull — the spray on the lens is the warning', 'Clear the field — stow or set down every wreck: +500 × the new area number, and the storm steps up', 'Attract: the ship flies itself — any key or tap takes the stick', '?: pause and read the rules'],
    },
    {
        path: '/hexwardens',
        pad: { layout: 'dpad', aLabel: 'CONFIRM', buttons: [{ label: 'CANCEL', code: 'KeyB' }], reason: 'turn-based tactics: arrows walk the cursor over the hex field, the thumb confirms (select → move → strike → wait), the finger cancels an order or ends the turn · full pad offered #4323 sweep', supports: ['dpad', 'full'] },
        builtBy: 'forge',
        genre: 'sim',
        added: '2026-12-11',
        visibility: 'private',
        component: HexwardensGame,
        label: 'HEXWARDENS',
        theme: 'dark',
        // #12292 scout: the game owns a centered top HUD strip (turn, phase,
        // the objective line) — on pad-band phones the shell's top-center
        // JALFERN.COM mark printed over it, so the footer yields here (#4715
        // mechanism, same as the canvas-HUD routes).
        topHud: true,
        description: 'Turn-based hex tactics in the spirit of the classic war games — our own field, our own cast, no brands (#6167). Three missions rotate by seed: AMBUSH AT CRANEFORD — slay the enemy GENERAL; HOLD THE FORD — survive twelve turns against the general-less marauders; ESCORT TO THE SHRINE — walk the CART to the beacon while the IRONCLAD hunt it. Your wardens deploy on a seeded 15×12 hex field of plains, groves, ruins and marsh, across elevation bands, under fog: hexes you have not seen are dark, and the memory of where the enemy stood fades. Grove cover shaves a damage level and mends the wounded at the top of each turn; marsh bogs feet — two movement to enter, no cover in it; high ground buys +2 damage per level of advantage. The board is DATA: elevation, terrain, deployment and the mission itself generate from the seed and regenerate until the field is crossable, so seed + pads replay the same battle hash-for-hash. Attract mode is the same brain playing both sides — CPU versus CPU until a key or tap takes the field. All art is drawn in code at the field\'s own resolution; every sound is synthesized at runtime.',
        controls: ['Arrows / d-pad: walk the cursor across the hex field', 'SPACE / A / CONFIRM: select a warden, pick a move hex, pick a target — or let her wait', 'B / CANCEL: cancel the current order; with nothing selected it ENDS THE TURN', 'Each warden acts once per turn — move and strike in one activation', 'SKIRMISHER fights at range 2–3; everyone else steps into the hex to hit', 'Counterattacks bite — striking from where you stand wins the tie', 'Fog of war: unseen hexes are dark; last-seen enemy positions fade from memory', 'Three missions by seed: slay the GENERAL · hold the FORD 12 turns · walk the CART to the shrine', 'Grove cover mends the wounded each turn; marsh costs 2 movement and gives no cover', 'Lose every warden — or the cart, on escort — or stall past 60 turns, and the field is lost', 'Attract: CPU vs CPU self-play — any key or tap deploys the squad', '?: pause and read the rules card'],
    },
    {
        path: '/karateka',
        // the game owns its bottom band (crumble bar, score) — the shared footer
        // would paint across it the way Grill/SkyHook do.
        footer: 'none',
        pad: { layout: 'dpad', buttons: [{ label: 'KICK', code: 'KeyX' }, { label: 'THROW', code: 'KeyZ' }], aLabel: 'PUNCH', analog: false, supports: ['dpad', 'full'], reason: 'fighting along the bridge line: arrows walk, DOWN holds the guard, SPACE punches, KICK and THROW are the two extra verbs — a d-pad + A + two buttons is the honest shape of the original duel' },
        builtBy: 'forge',
        genre: 'action',
        added: '2026-12-14',
        visibility: 'private',
        component: KaratekaGame,
        label: 'KARATEKA',
        theme: 'dark',
        description: 'Jordan Mechner\'s 1984 debut duel, rebuilt in code at cabinet scale: Akira strides a crumbling stone bridge over a desert gorge toward the far ledge, fighting a read-the-room enforcer who mirrors your rhythm. Timing is the whole game — punch for speed, kick for range and damage, throw for the clinch — and the bridge literally falls behind you, so the duel is a race against the floor. The enforcer is not an obstacle, it is an opponent: it reads your attacks, winds up, and counters. The harness (karatekacheck) audits the duel rules, the bridge crumble, the block discipline and the score ledger in Node — the attract demo replays the same autopilot run.',
        controls: ['Arrow Left/Right: walk the bridge', 'HOLD DOWN: guard — eats the enforcer\'s swings', 'SPACE / A: PUNCH — fast, 46px reach, 1 hit', 'X / B: KICK — slower, 58px reach, 2 hits', 'Z: THROW — clinch range, 3 hits', 'KO the enforcer and reach the far ledge before the bridge takes you', '?: pause and read the rules'],
    },
    {
        path: '/weakness-wheel',
        pad: { layout: 'dpad', aLabel: 'JUMP', buttons: [{ label: 'FIRE', code: 'KeyX' }], supports: ['dpad', 'full'], reason: 'the run-and-gun seam: the thumb jumps and the finger fires — arrows run, DOWN + JUMP slides, X fires the finite-ammo cannon; full offered #4323 sweep (d-pad runs digitally, ✕ JUMP · ○ FIRE, no verb lost)' },
        builtBy: 'forge',
        genre: 'platform',
        added: '2026-12-14',
        visibility: 'private',
        component: WeaknessWheelGame,
        label: 'WEAKNESS WHEEL',
        theme: 'dark',
        description: 'The first slice of the weakness wheel — a run-and-gun body in the spirit of Mega Man 2 (Capcom, NES, 1988), wholly our own: VOLT-9, a salvage runner in amber armor, runs THE SCRAPYARD LINE with a bolt cannon that drinks FINITE ammo refilled from pickup cells. The laws are the classic\'s and the body is ours: run, jump (the press is the edge — holding never re-fires), and the SLIDE (down + jump on the run — faster than a run, low profile, a spark trail behind). Three RUSTER walkers — rust-olive scrap bipeds with one red eye — hold the line; each takes exactly three hits and then bursts, dropping a cell. Three hazard-striped pits warn what waits below: fall in and the stage you died on restarts (the stage-death law — fresh body, fresh ammo, fresh garrison). Reach the gate at the end of the line and the stage is clear. The wheel itself — the stage-select map, the rival bosses, the weapon-get, the damage table that makes the order of your fights matter — is the next slices; this slice is the body that will carry them, and the autopilot that runs the line is the same brain the harness graduates on. All art and sound synthesized at runtime; the sim is pure and deterministic (the same pads hash-for-hash the same run), and the attract mode flies the same autopilot weaknesswheelcheck proves clears the line without a death.',
        controls: ['Arrows / d-pad: RUN — left and right along the line', 'SPACE / A: JUMP — the press is the edge; holding never re-fires it', 'X / FIRE: the bolt cannon — hold to keep firing, one ammo a bolt', 'HOLD DOWN + JUMP on the run: SLIDE — faster than a run, low profile, sparks', 'Ammo cells refill +6; a burst RUSTER drops +4 — the barrel caps at 16', 'Pits are death — the line you died on restarts', 'Reach the gate at the end of the line to clear the stage', 'Attract: the autopilot runs the line — any key or tap takes the seat', '?: pause and read the rules'],
    },
    {
        path: '/capsule-chain',
        pad: { layout: 'dpad', aLabel: 'FIRE', buttons: [{ label: 'SPEED', code: 'KeyX' }], supports: ['dpad', 'full'], reason: 'the shmup seam: the thumb flies the 8-way and the finger owns the stream — hold A to fire, tap the face button to walk the speed bar; full offered (✕ FIRE · ○ SPEED, no verb lost)' },
        builtBy: 'forge',
        genre: 'shooter',
        added: '2026-12-14',
        visibility: 'private',
        footer: 'none', // the game owns the canvas's bottom HUD strip (speed bar + chain chip) — the shared JALFERN.COM band painted over it (#4361 precedent)
        component: CapsuleChainGame,
        label: 'CAPSULE CHAIN',
        theme: 'dark',
        description: 'The capsule chain, run to its full length — a side-scrolling flight in the spirit of Gradius (Konami, arcade, 1985), wholly our own: the SKYLARK rides THE AMBER REACH at dusk with the speed bar under the thumb — three notches (SLOW/CRUISE/FAST) set the scroll and the chime climbs with every step. The laws are the classic\'s and the body is ours: fly the 8-way, hold the trigger for the stream, and four glowing capsules carry the chain its full length — the missile that seeks the eye-lens, the escort pods on their spring chain, the shield bubble (one hit pops it, the chain steps back, the ship lives), and the beam: two parallel bolts that pierce. Two bombs ride a fixed loadout — C wipes the screen and buys a breath of invincibility. One WAYSHRINE waits on its pillar — an angular idol, not a Moai head: the "!" tell, then it opens and fires aimed volleys on a deterministic clock; three hits and it is rubble, or fly past and pray. Death strips the chain back to the gun — in-place respawn, brief invincibility, the reach goes on. Reach the gate at the end of the reach and the stage is clear. The branching routes and the garrison are the next slices; this is the full chain on one linear reach, and the autopilot that runs it is the same brain capsulechaincheck proves clears it without a death. All art and sound synthesized at runtime; the sim is pure and deterministic (the same pads hash-for-hash the same run).',
        controls: ['Arrows / d-pad: FLY — 8-way across the reach', 'SPACE / A: FIRE — hold for the stream', 'X / SPEED: walk the speed bar — SLOW → CRUISE → FAST, a chime per notch', 'C / BOMB: wipe every shot on screen — two bombs, no restock, brief invincibility', 'The capsules climb the chain — missile, pods, shield, beam — one rung per grab', 'The shield takes one hit for the ship; the beam pierces what the missile would chase', 'The wayshrine: the "!" tell, then open fire — three hits make it rubble', 'Death strips the chain back to the GUN — the reach goes on', 'Reach the gate at the end of the reach to clear', 'Attract: the autopilot runs the reach — any key or tap takes the seat', '?: pause and read the rules'],
    },
    {
        path: '/whip-candle',
        // the game owns its HUD band (score/timer/lives strip inside the canvas
        // top, below the chrome corners) — same opt-out as Grill/SkyHook/Karateka.
        footer: 'none',
        topHud: true,
        pad: { layout: 'dpad', aLabel: 'WHIP', buttons: [{ label: 'JUMP', code: 'KeyX' }], analog: false, supports: ['dpad', 'full'], reason: 'one hall, one whip: arrows walk (no air control), SPACE cracks the whip (hold to charge), X jumps — the honest shape of the genre\'s first hall' },
        builtBy: 'forge',
        genre: 'action',
        added: '2026-12-14',
        visibility: 'private',
        component: WhipAndCandleGame,
        label: 'WHIP & CANDLE',
        theme: 'dark',
        description: 'The first hall of Graymount Keep, rebuilt in code at cabinet scale: you are the last Vigil-keeper, and the bonewrights have lit the keep\'s candles for themselves. Break the cursed candle with the whip — tap for a quick lash, hold for a longer one — catch the heart it drops, and put the bonewright down before the torch-clock runs out. The heart is not your heal: it is your quiver — hold ↓ to crouch and press A to spend one heart as a DAGGER, flat and fast steel that chips anything it flies through; at an empty quiver, ↓+A is the crouch-whip instead. The Iron Knight of the Vigil Hall drops a BANKED CROSS when it falls: catch it, and ↑+A hurls it — one heart and one of its three charges per volley, turned at the wall, and it comes home. His own steel falls beside it — the AXE, nine px west of the cross, same floor law: catch it, and ↓+B hurls it — one heart and one of its three charges per volley, an arcing steel the walls kill and the ground takes, breaking scenery and foes alike under the dagger\'s law, never slowed by the glass nor held by the watch, and only one in flight at a time. The knight\'s second prize is the FLASK of blessed water — two charges banked: ↓+B hurls it once the axe is spent (steel first, then flame), and B taken in the air is the water\'s own lob — the keeper\'s arc untouched, the glass shattering into a pillar of blessed fire that burns whatever stands in it. A cracked sconce on the ledge hides the HOURGLASS: break it with any lash or dagger, catch the glass, and ↓+B flips it — no jump, and for a few seconds the whole hall runs at half rate, foes, axes and the torch-clock alike (the keeper\'s own steel never slows). A second sconce in the Vigil Hall\'s east wall hides the STOPWATCH: break it, catch the watch, and ↑+B — one heart and one of its three charges — holds the whole world still for five world-seconds while the keeper alone keeps time (living foes, thrown axes and both clocks frozen; the Sovereign never stops). The skeleton crowds: it walks until you are inside its axe-throwing room, then stands and bites, so a cornered keeper dies by touch and a careful one kills at range. A gilded block on the Vigil Hall\'s gallery hides the CLOCK ROOM: break it with any lash and hold left at the gallery\'s end — the room\'s own clock counts down while you stand in it, five gilded time-candles buy seconds back and pay score, and clearing all five pays the torch-clock thirty seconds — the one refund of time in the run. All art is drawn in code — stone, torchlight, the flicker of the candle — and every sound is synthesized at runtime. The harness (whipcandlecheck) audits the whip tiers, the heart economy, the dagger, the cross, the axe, the hourglass, the stopwatch, the clock room\'s laws, the skeleton\'s stance and a full autopilot clear in Node.',
        controls: ['Arrow Left/Right: walk the hall (no air control — commit before you jump)', '↓ (on the floor): CROUCH — planted; you cannot take the stair from a crouch', 'SPACE / A: WHIP — tap to lash, HOLD to charge (three tiers: 26 / 38 / 50px reach)', '↓ + A: THROW a dagger — spends one heart, 1 damage, flat flight; at 0 hearts it is the crouch-whip', '↑ + A: HURL the banked cross (the Iron Knight drops it) — one heart and one of its three charges per volley; turned at the wall, it comes home', '↑ + B: HOLD the banked stopwatch (the east sconce drops it) — one heart and one of its three charges per activation; five world-seconds frozen, foes, axes and both clocks held while the keeper alone keeps time', 'X / B: JUMP — onto the ledge where the bonewright stands', '↓ + B: HURL the banked axe (the Iron Knight drops it) — one heart and one of its three charges per volley; an arc the walls kill and the ground takes — breaks scenery and foes alike, never slowed, never frozen, one in flight at a time', 'B (in the air, flask banked): THE AIR LOB — the water\'s own air: one heart and one of the flask\'s charges hurls the banked holy water from the flight — the same flat fast bottle, shattering into a pillar of blessed fire; the keeper keeps their arc, and with no water banked (or the air busy) the flight stays dead', '↓ + B: FLIP the hourglass — with no steel to throw (the axe spent or flying, the flask spent or flying) it spends a glass charge instead; the hall runs at half rate for ~7 world-seconds (the clock too)', 'Break the cracked sconce on the ledge to free the hourglass — one charge per run', 'Break the watch sconce in the Vigil Hall\'s east wall to free the stopwatch — one drop per run', 'Break the gilded block on the Vigil gallery — the CLOCK ROOM opens once: break all five time candles before its clock dies; the clock pays score and thirty seconds of torch-time back', 'Break the candle, catch the heart, slay the bonewright before the clock dies', 'Three lives, eight heart-points of you — the axe arcs hurt', '?: pause and read the rules'],
    },
    {
        path: '/blue-blur',
        footer: 'none',
        pad: { layout: 'dpad', aLabel: 'JUMP', buttons: [], analog: false, supports: ['dpad', 'full'], reason: 'a momentum run: arrows steer and brake, SPACE is the only verb — jump to stomp thistles and reach the loop fast enough to clear it' },
        builtBy: 'forge',
        genre: 'platform',
        added: '2026-12-14',
        visibility: 'private',
        component: BlueBlurGame,
        label: 'BLUE BLUR',
        theme: 'dark',
        description: 'A momentum platformer in the spirit of the speed-run classics, rebuilt in code at cabinet scale — our own cast, our own hills (#7416). Zeph the wind-courier hare runs HEADWIND HILLS, where every step down is paid back in speed: slopes trade height for velocity, draft strips launch you, and the great loop at the pass reads your speed — enter under the legal minimum and the ring spits you back down the apron. Windrings are your insurance: one thistle hit and they scatter across the hills, re-collectable. Land on a thistle to pop it; touch it slow and it hurts. The harness (blueblurcheck) audits the momentum laws, the energy gate of the loop and the ring economy in Node — the attract demo is the planner holding the loop entry inside the legal-minimum band, which is the proof the loop is winnable at the minimum.',
        controls: ['Arrow Left/Right: run and brake — momentum is the currency', 'SPACE / A: JUMP — stomp thistles from above', 'Slopes pay: falls buy speed, climbs spend it', 'The loop needs 7.6+ entry speed — flat running can never clear it', 'Rings scatter on a hit; with none, the hills take a life', '?: pause and read the rules'],
    },
    {
        path: '/era-hop',
        footer: 'none',
        pad: { layout: 'stick', aLabel: 'FIRE', buttons: [], analog: false, supports: ['stick', 'full'], reason: '8-way digital flight: the stick steers the torus, FIRE is the only other verb — no analog trim needed (#4323 sweep: full carries the same verbs through the same channels)' },
        builtBy: 'forge',
        genre: 'shooter',
        added: '2026-12-14',
        visibility: 'private',
        component: EraHopGame,
        label: 'THE ERA HOP',
        theme: 'dark',
        description: 'Time Pilot\'s 1982 sky, rebuilt honest — our own cast, our own eras (#7422). One screen, no scroll, no walls but the seam: fly CANARY the canvas-winged biplane in any of eight directions across a 360° TORUS — leave the right edge and you enter from the left; the HORNET scouts do the same, entering from the edges to orbit you and dive (their eye burns red before the stinger lands — read it and break away). Each era has its own flight law and weapon, pinned as contracts: the biplane is heavy — low thrust, heavy drag, plan your turns — with a slow machine gun; clear a wave and the CHRONO RING opens at a seeded spot, and flying through it reborns CANARY as TERN, a jet of the MACH YEARS: fast, slick, a rapid cannon, a deeper sky. The ring is spent after one hop — that is slice 1, one era one hop; era III is an honest gap in the game README. Waves escalate: more scouts, faster scouts, harder divers. Three lives — a touch costs one and the scatter pushes every scout back to an edge for a fair re-entry. Score: 100×era a scout, 250 a wave cleared, 1000 the hop. The harness (erahopcheck, 61 pins) audits the torus on both axes for player, scout and bolt, both flight laws behaviorally, the deterministic ring schedule and the win — the attract autopilot IS the proof: seeds 0–4 clear the wave, take the ring and live in era II.',
        controls: ['Arrows / the pad: fly — eight directions, the nose follows your speed', 'SPACE / FIRE: shoot — hold for the era\'s cadence (the biplane plods, the jet barks)', 'The field is a torus: every edge wraps to the opposite one — yours, the scouts\', even your bolts\'', 'HORNET scouts orbit you, then dive — see the eye burn, and break away', 'Clear a wave and the CHRONO RING opens — fly through it to hop eras', 'Era II: TERN the jet — faster, slicker, rapid cannon; the scouts speed up with it', 'Three lives — a touch scatters the swarm and costs one · ?: pause and read the rules'],
    },
    {
        path: '/smiley-wall',
        footer: 'none',
        pad: { layout: 'dpad', aLabel: 'FIRE', buttons: [], analog: false, supports: ['dpad', 'full'], reason: 'a four-way vector maze: the d-pad walks the rooms and corridors, SPACE is the only verb — the one shot that breaks walls, kills robots and passes straight through Evil Otto' },
        builtBy: 'forge',
        genre: 'action',
        added: '2026-12-14',
        visibility: 'private',
        component: SmileyWallGame,
        label: 'THE SMILEY WALL',
        theme: 'dark',
        description: 'A Berzerk (Stern, 1980)-style vector maze rebuilt in code at cabinet scale — our own maze, our own cast (#7420). Six neon rooms and the corridors between them, drawn as glowing edge segments on a black void, with a stroke font for every glyph. You are the white runner; the walls are destructible, so every shot can open a shortcut — or a door for something else to walk through. Robots stream in on a cadence: green wanderers, red chasers that walk the maze gradient at you, orange shooters that fire down an open row. Any contact is instant death — the original\'s one-hit law. And if you linger in one room for eight seconds, EVIL OTTO arrives: the bouncing smiley comes through walls, cannot be shot, and is faster than nothing but slower than you. Reach the gate, take the bonus, and the next maze spawns faster. All art and the square-wave voice are synthesized at runtime; the sim is pure and deterministic, and the attract demo is the same autopilot smileywallcheck graduates on — a planner clear is the winnability proof.',
        controls: ['Arrows / d-pad: walk the maze — four ways, no diagonal', 'SPACE / A: FIRE — one shot at a time; it breaks walls and kills robots', 'Evil Otto passes through walls and cannot be shot — keep moving', 'Linger in one room too long and Otto comes (DANGER! DANGER!)', 'Any contact kills — robots, their bolts, Otto. One hit, one life', 'Reach the gate at the bottom-right to clear the maze (+250)', '?: pause and read the rules'],
    },
    {
        path: '/big-loop',
        footer: 'none',
        pad: { layout: 'dpad', aLabel: 'FIRE', buttons: [], analog: false, supports: ['dpad', 'full'], reason: 'a rail flight: arrows strafe and climb, the camera runs forward on its own — SPACE is the only verb, and you shoot where you face' },
        builtBy: 'forge',
        genre: 'shooter',
        added: '2026-12-14',
        visibility: 'private',
        component: BigLoopGame,
        label: 'BIG LOOP',
        theme: 'dark',
        description: 'THE RUSH, slice one of THE BIG LOOP (#7421): a pseudo-3D rail flight in the spirit of the forwards-scrolling classics, rebuilt in code at cabinet scale — our own cast, our own sky. Dart rides a hover-cycle down RING ONE at full throttle; the camera never stops, you only strafe, climb and shoot where you face. SPURS home in laterally and commit aimed fire; HULKS weave and fan three-way spreads; pillars hold the line. Fly a SKYRING for +500. At the rail\'s end waits THE LONG — a ring-serpent whose body is a train of loops — and it dies to straight shots aimed at where its head will be. Mid-rail, the track loops: a full camera turn with a weightless apex, and the world rolls around you while the rider stays fixed. Everything is drawn and synthesized in code; the sim is deterministic by construction (no RNG — every attack is a function of tick and position), and the harness (bigloopcheck) flies the whole rail headless with the attract planner as the proof: loop completes its turn, boss spawns and dies, same seed replays to the same hash.',
        controls: ['Arrow Left/Right: strafe — the rail runs forward on its own', 'Arrow Up/Down: climb and drop', 'SPACE / X / A: FIRE — shots fly where you face', 'Fly through a SKYRING for +500', 'Enter the loop at speed; the apex is the weightless beat', 'Aim at where THE LONG\'s head will be — its fire flies straight', '?: pause and read the rules'],
    },
    {
        path: '/save-the-families',
        // the game owns its bottom band (lives · round · family status ride the
        // canvas's own bottom rows — the shared footer printed across them the
        // way SmashTV/Karateka do).
        footer: 'none',
        pad: { layout: 'stick', buttons: [], aLabel: 'END TURN', analog: false, supports: ['stick', 'full'], reason: 'the twin-stick seam on one thumb: the stick moves, ✕ fires along your last move (the SmashTV precedent) — keyboard carries the true second stick (WASD + IJKL/arrows), a gamepad\'s right stick the analog aim; full offered #4323 sweep (d-pad runs, ✕ FIRE, no verb lost)' },
        builtBy: 'forge',
        genre: 'shooter',
        added: '2026-12-14',
        visibility: 'private',
        component: SaveTheFamiliesGame,
        label: 'SAVE THE FAMILIES',
        theme: 'dark',
        description: 'The shelf\'s first dual-stick horde game, in the spirit of Robotron: 2084 (Williams, 1982) — wholly our own: the MARLOW family hides in the living room while the GLOOM, shuffling dark things, picks the house apart. You are the last one awake with the house\'s bolt-thrower, and the people you\'re supposed to save are the hardest thing to protect: touch a family member to save them (+100 × the multiplier, which climbs with every save), but a GLOOM that reaches them takes them — and so does YOUR OWN AMMO, so every shot is a line you must draw around the people. Lose one and the room flashes red, the streak dies, and another slips in through the door while the horde grows by one. Rescue to clear the room: the next round brings one more GLOOM and a faster shuffle (capped). A GLOOM that reaches YOU costs a life — three lives, then the house falls silent. The laws are the classic\'s and the cast is ours: MOM, POP, the KID, GRAN and UNCLE RAY rotate through the door, each with a palette and a line. The attract demo is the autopilot\'s own cleared rooms (scripts/savefamiliescheck.mjs audits the GLOOM\'s movement law, the rescue/loss/death rules, the multiplier ledger and the win proof on seeds 0–4 in plain Node); the sim is pure and deterministic — the same pads hash-for-hash the same run. Slice 1 is the issue\'s named first slice: one room, two verbs; the blocker, the invulnerable-until-hit and the teleport-and-explode GLOOM laws are the README\'s honest gaps, one slice each.',
        controls: ['WASD / stick: MOVE — 8-way from keys, analog from the stick', 'IJKL or ARROWS: the FIRING stick — hold to auto-fire that way, even while running the other way', 'SPACE / Z / ✕: fire the way you face (phone: the stick moves, ✕ fires along your last move)', 'A gamepad\'s right stick is the analog aim — true 360°', 'Touch a family member to SAVE them — +100 × the multiplier', 'A GLOOM that reaches them — or YOUR bolt — loses them: the flash, the streak, and the horde grows', 'A GLOOM that reaches you costs a life — three lives', 'Rescue to clear the room — the next round brings one more GLOOM, faster', 'Attract: the autopilot clears the room — any key or tap takes the seat', '?: pause and read the rules'],
    },
    {
        path: '/lean-machine',
        footer: 'none',
        pad: { layout: 'dpad', aLabel: 'RIDE', buttons: [], analog: false, supports: ['dpad', 'full'], reason: 'a four-way bike: left/right is the lean (the lean IS the steering), up/down are throttle and brake — SPACE starts and restarts' },
        builtBy: 'forge',
        genre: 'racing',
        added: '2026-12-14',
        visibility: 'private',
        component: LeanMachineGame,
        label: 'LEAN MACHINE',
        theme: 'dark',
        description: 'A Super Hang-On (Sega, 1985)-style lean-and-weave bike racer rebuilt in code at cabinet scale — our own rider, our own dusk road (#7424). The verb is balance: push left or right and the bike leans, the lean IS the steering, and the sprite banks with you over a pseudo-3D ribbon road that shoves you outward on every bend. Throttle up, brake down, weave twenty-four pinned traffic cars — passing one scores — and hit the checkpoint gates to buy time: thirty seconds on the clock, +12s per gate, and the clock is the only opponent. All art is synthesized at runtime in a dusk-violet palette under a banded low sun; the sim is pure and deterministic (seeded road, pinned traffic schedule), and the attract demo is the same autopilot leanmachinecheck graduates on — a clean gate run is the traversability proof.',
        controls: ['Arrows / d-pad: LEFT/RIGHT lean — the lean is the steering', 'UP: throttle — DOWN: brake', 'Weave the traffic — passing a car scores +100', 'Checkpoint gates buy +12s — thirty seconds to start', 'Contact costs speed; mercy ticks follow, the clock never waits', '?: pause and read the rules'],
    },
    {
        path: '/armor-optional',
        footer: 'none',
        pad: { layout: 'dpad', aLabel: 'THROW', buttons: [], analog: false, supports: ['dpad', 'full'], reason: 'a two-button platformer: the d-pad walks the rampart and up is the leap, SPACE is the torch — the arcing one-shot weapon, one in flight at a time' },
        builtBy: 'forge',
        genre: 'action',
        added: '2026-12-14',
        visibility: 'private',
        component: ArmorOptionalGame,
        label: 'ARMOR OPTIONAL',
        theme: 'dark',
        description: 'A Ghosts \'n Goblins (Capcom, 1985)-style platformer rebuilt in code at cabinet scale — our own knight, our own rampart, our own lines (#7417). The armor IS the health bar: one hit strips the plates and the knight fights on in his red tunic, and the next hit kills — no regen, only the respawn re-plates you. The torch is the weapon and it arcs on a real parabola, spinning, ONE at a time: the next throw waits for the last to land or expire. Three warning bells hang over the ledges — ring one with the torch and it drops a gift: the spread shot (the fan rides every throw), the shield (it takes one hit for the plates), or brief invincibility — the gifts ride the seed, and death takes them all back. The rampart is a fixed authored sequence — three walkway segments, two spiked pits, three stone ledges, five spikers on patrols — and holding the gate at the end starts the act over. The attract demo is the planner\'s no-hit clear: a perfect armor economy is the winnability proof, and armorcheck pins every law in plain Node.',
        controls: ['Arrows / d-pad: walk the rampart — up is the leap', 'SPACE / A: THROW the torch — it arcs, and ONE flies at a time', 'Ring the bells over the ledges — the gifts ride the seed', 'One hit takes the plates; the next hit takes the knight', 'The shield takes one hit for you; holy light takes nothing — but the pit takes everyone', 'A pit kills whatever it is wearing — armor or no', 'The torch bites a spiker (+150); the gate pays the clear (+1000)', 'Hold the gate and the act starts over', '?: pause and read the rules'],
    },
    {
        path: '/crater-hop',
        footer: 'none',
        pad: { layout: 'dpad', aLabel: 'JUMP', buttons: [{ label: 'FIRE', code: 'KeyX' }], analog: false, supports: ['dpad', 'full'], reason: 'the side-scroller seam: the d-pad drives, SPACE is the jump and X is the cannon — two verbs, no aim; full offered #4323 sweep (✕ JUMP · ○ FIRE)' },
        builtBy: 'forge',
        genre: 'action',
        added: '2026-12-14',
        visibility: 'private',
        component: CraterHopGame,
        label: 'CRATER HOP',
        theme: 'dark',
        description: 'A Moon Patrol (Irem, 1982)-style side-scroller rebuilt in code at cabinet scale, wholly our own: our jeep, our purple pods, our pale disc, our vents, drawn at the original\'s 320×180 with smoothing off. The law of the original is the law here: the ground is the game. Every pod blast and every disc bomb CARVES a crater into a seeded heightmap, so the terrain you jump from is the terrain the last explosion left — craters change the next jump. The jeep runs on the surface with a climb-rate limit (a crater wall slammed mid-fall is death), launches off rims with the slope\'s kick, and lands on a damped suspension. Pods erupt on a deterministic schedule and fire at your current position — and each pod shot hatches a crawler, a mint bug that tracks the jeep along the ground and leaps at it on a cooldown; contact kills (invulnerability absorbs the kill, the crawler still detonates), the cannon kills (+150) and its death is a flash that does NOT carve. The ground opens on a clock of its own, too: a vent warns 55 ticks — a bulging, pulsing crack — then erupts a crawler, so the first crawler is alive 66 ticks before the first pod fire; a full cap fizzles the vent silently, and vents never carve. The disc crosses on another schedule and drops bombs that carve. Shoot the pods (+100), shoot the disc (+200), shoot the crawlers (+150), reach the world\'s end (+500) and the next level regenerates the map. Three lives; the sim is pure and deterministic — the same pads hash-for-hash the same run — and the attract demo is the same autopilot craterhopcheck graduates on: a planner clear of the world is the winnability proof.',
        controls: ['Arrows / d-pad: drive — left brakes, right runs', 'SPACE / A: JUMP — the parabola is physics, not a toggle', 'X / FIRE: the cannon — pods, the disc and the crawlers all die to it', 'Craters are permanent: every blast changes the next jump', 'A crater wall slammed mid-fall kills — jump the rims', 'Reach the world\'s end to clear the level (+500)', '?: pause and read the rules'],
    },
    {
        path: '/sandstorm-sortie',
        footer: 'none',
        pad: { layout: 'dpad', aLabel: 'FIRE', buttons: [], analog: false, supports: ['dpad', 'full'], reason: 'a one-button heli sim: the d-pad flies with inertia and SPACE is the cannon — every shell costs from the rack, and the tank is the mission' },
        builtBy: 'forge',
        genre: 'action',
        added: '2026-12-14',
        visibility: 'private',
        component: SandstormSortieGame,
        label: 'SANDSTORM SORTIE',
        theme: 'dark',
        description: 'A Desert Strike (EA, 1992)-style helicopter mission sim rebuilt in code over the Zeref Basin — our own theater, our own cast, our own lines (#7428). The ship has inertia and hover: it drifts and settles, and every shell costs from an eighteen-round rack. Fuel burns while you fly — the start tank cannot reach the objective, so DEPOT F1 is the mission: hover on the pad and top off, or crash dry. Mission 1 is one objective, the relay mast, nine hits deep, and the kill pays a fuel-conservation bonus — the fuel you bring home is score you keep. The solver\'s proof run is the attract demo: the direct route crashes, the depot route kills with fuel to spare, and sandstormcheck pins every law in plain Node.',
        controls: ['Arrows / d-pad: fly — the ship drifts and settles, lead every turn', 'SPACE / A: FIRE the cannon — every shell costs from the rack', 'Fuel burns while you fly; hover on DEPOT F1 to refuel', 'Run dry and you crash — the direct route is a crash', 'The mast takes nine hits; the kill pays a fuel bonus', 'Follow the amber chevron when the objective is off-screen', '?: pause and read the rules'],
    },
    {
        path: '/toybox-gp',
        // d-pad steers, ✕ drifts — the thumb seams Micro Machines-era racers
        // ran on; the game reads no second face button, so the pad shows one.
        footer: 'none',
        pad: { layout: 'dpad', buttons: [], aLabel: 'DRIFT', analog: false, supports: ['dpad', 'full'], reason: 'top-down racing wants a direction and one verb: the d-pad drives, ✕ drifts (the tile lets go); full offered #4323 sweep, nothing lost — the keyboard carries the same four arrows + SPACE' },
        builtBy: 'forge',
        genre: 'racing',
        added: '2026-12-14',
        visibility: 'private',
        component: ToyboxGPGame,
        label: 'TOYBOX GP',
        theme: 'dark',
        description: 'The shelf\'s first top-down racer, in the spirit of Micro Machines (Codemasters, 1992) — wholly our own: two little circuits picked on the circuit select — the kitchen table (a tile runner\'s path laid across the wood, the walls the clutter itself: the pencil, the steaming mug, the book stack, the die) and the bathroom (a mat runner around a tile floor and the tub, with the duck that never races). Three laps, one CPU rival whose racing line is a deterministic pure-pursuit drive — the seed picks its mood, so the same seed always races the same rival. The lap clock is the law: it runs only for you and resets only at the line — let it die and the race is over, and the rival, racing on, will take the flag. One turbo bolt sits on each circuit at 45% of the lap; grab it for a pinned 90-tick boost, and it returns on a pinned 600-tick clock. Bumping trades impulses — the walls bite first. 3…2…1…GO! locks the grid, the walls are a provable corridor (scripts/toyboxcheck.mjs audits containment, the racing line, the turbo timing and the clock law on BOTH circuits in plain Node), and the sim is pure and deterministic — the same pads hash-for-hash the same run. Slice 2 added the bath and the select; more rooms, more rivals + the two-player keyboard option, items, obstacle clutter and race meta are the README\'s honest gaps, one slice each.',
        controls: ['PICK YOUR CIRCUIT on the select — arrows move, ENTER / tap races', 'ARROWS: steer — UP the throttle, DOWN the brake', 'SPACE / ✕: DRIFT — hold through a corner and the tile lets go', 'GRAB the turbo bolt — +100 and a 1.5s boost; it returns on a 10s clock', 'Cross the line before the lap clock dies — it resets only at the line', 'Three laps: cross first to take the flag (place 1)', 'Bump the rival if you dare — the walls bite first', 'Attract: the autopilot races the table — any key or tap opens the select', '?: pause and read the rules'],
    },
    {
        path: '/chain-reaction',
        pad: { layout: 'dpad', aLabel: 'TURN', buttons: [], analog: false, supports: ['dpad', 'full'], reason: 'grid piece placement — slide/turn/soft-drop on the d-pad, the face button turns too; no analog · full pad offered #4323 sweep' },
        builtBy: 'forge',
        genre: 'puzzle',
        added: '2026-12-14',
        visibility: 'private',
        component: ChainReactionGame,
        label: 'CHAIN REACTION',
        theme: 'dark',
        description: 'The first slice of the chain-reaction puzzler — a versus chain-builder in the spirit of Puyo Puyo (Sega, 1992), wholly our own: the JELLY SPRINGS, four invented blob colors with crests of their own (the fin, the ears, the drop tip, the crown), race two wells blob-for-blob against the CPU. The laws are the classic\'s and the body is ours: pairs of two blobs fall into the well — slide them, turn them about their pivot, soft-drop them; a connected group of 4+ of a kind pops, gravity re-settles the columns, and whatever the collapse forms pops next: a CHAIN, paid by the faithful chain table (×1, ×2, ×4, ×8, climbing). The score lives in the chains, not the clears. A blocked spawn tops that side out and ends the match — outlast the CPU. No garbage is sent yet; the nuisance is slice two, and the README\'s honest gaps carry it. All art is synthesized at runtime — jelly beads with faces that blink and go "o" when they pop, squash-and-stretch on landing, a pop pitch that climbs one step per chain — and the sim is pure and deterministic (the same seed hashes the same match). The attract demo is a scripted six-chain waterfall across the whole well, and chainreactioncheck solves it, pins the chain table, and proves the CPU\'s drops are deterministic per seed.',
        controls: ['Arrows / d-pad: SLIDE the pair — hold to repeat', 'UP / SPACE: TURN — the pair rotates about its pivot', 'Arrow Down: SOFT DROP — one cell every 3 ticks', '4+ of a kind pop; the collapse can pop again — that is a CHAIN', 'The chain table pays ×1, ×2, ×4, ×8… — the score lives in the chains', 'A blocked spawn tops you out — outlast the CPU', 'Attract: the six-chain waterfall — any key or tap takes the seat', '?: pause and read the rules'],
    },
    {
        path: '/autobattle',
        footer: 'none',
        pad: { layout: 'dpad', aLabel: 'AGAIN', buttons: [], analog: false, supports: ['dpad', 'full'], reason: 'a four-way duel: the d-pad is the whole game — a compass step on the world map, your piece\'s contract in the arena; SPACE starts, restarts, and toggles the cast (knight/rook) on the world map' },
        builtBy: 'forge',
        genre: 'sim',
        added: '2026-12-14',
        visibility: 'private',
        component: AutobattleGame,
        label: 'THE AUTOBATTLE',
        theme: 'dark',
        description: 'An Archon (Free Fall Associates, 1983)-style duel rebuilt in code at cabinet scale — our own cast, our own planes (#7427). Two chess-minded armies meet on a marble world map; walk onto an adjacent square and the PLANES SNAP — the duel opens on a cold void grid, and you fight as your piece moves: every form has its own pinned move contract. The dark side fields a BISHOP — it strides the greedy diagonals on the world map and glides the diagonals in the arena. SPACE toggles your cast (world phase only): the light side\'s second form, the DORMANT ROOK, wakes on its own square and strides two cardinals at a time — only deployed pieces are hunted. The clash is auto-resolved but steerable by momentum: land within contact range and the lock takes both — the one who landed most recently moved in, and strikes first; a dead tie goes to the lower square index, a learnable law, never a coin. Break the dark piece and take POSSESSION (+1000) — it fights for its side no more. Slices 1–3: ONE duel, no armies, no campaign — the world map, the snap, the dogfight and the flip are the whole game, and the rest is an honest gap in the README. The harness (autobattlecheck, 97 pins) pins the move tables cell by cell, the toggle and dormant laws, the snap, the momentum law, the cadence and the determinism — and the attract demo is the same autopilot the check graduates on: it never toggles, and it possesses the dark bishop on seeds 0–4, the winnability proof.',
        controls: ['Arrows / d-pad: walk the world map — the knight one square a beat, the rook two cardinals', 'SPACE toggles the cast on the world map — wake the dormant rook, toggle back to the knight', 'Come adjacent to the dark bishop and the planes SNAP', 'In the arena every hold is your piece\'s contract — the knight\'s L-jump, the rook\'s 2-stride', 'Land in contact range: the lock opens — the recent lander strikes first', 'Three hearts each — break the dark piece to take possession (+1000)', '?: pause and read the rules'],
    },
    {
        path: '/inklet',
        pad: { method: 'pointer', reads: ['pointer', 'a', 'b'], aLabel: 'GO', buttons: [{ label: 'UNDO', code: 'KeyZ' }, { label: 'RESET', code: 'KeyR', pad: 2 }], supports: ['pointer', 'full'], reason: 'pointer default — drawing IS the control surface: the finger draws ink on the canvas, ✕/GO releases the droplet, ○ UNDO lifts the last stroke, □ RESET re-inks the page (#3132 chrome audit: pad verbs live on the face buttons and one chip, clear of the canvas)' },
        builtBy: 'forge',
        genre: 'puzzle',
        added: '2026-12-21',
        component: InkletGame,
        label: 'INKLET',
        theme: 'light',
        footer: 'none',
        description: 'A little ink droplet you steer by drawing with your finger. Every stroke you draw on the paper becomes real machinery — solid, rollable, bouncable — and the droplet obeys physics: it rolls down your slopes with proper spin, bounces off rubber, and dies on vermilion spikes. Each page is pinned until you tap the droplet (or press GO) to release it, and drawing stays live mid-flight, so a stroke under a falling droplet is a catch. Seven hand-built dioramas — a first bridge, a spike gap, a ski-jump over a spike bed, a funnel, a column of lifted air, a wellhouse that wants everything at once, and a trampoline that gives back everything it catches — each proven winnable, with slack for a human hand, by a solver that ships in the repo; the attract demo is that solution, replayed move for move, and a sketchbook map walks the pages with the stars each page earned. Stars for economy: the ink meter is a budget, and the cheapest route to the well is the one that earns three. And the paper is yours: MY SKETCHES opens an editor where you draw your own diorama — four nibs (ink, ground, band, spike), a droplet and a well you place by dragging — playtest it on the same physics, keep it on a shelf of eight slips, and share it as an INK1. code. A sketch has no solver recipe; winning your own page on the real physics is the proof, and stars follow the budget you set.',
        controls: ['Drag on the paper to draw an ink stroke — it becomes solid when you lift', 'Tap the droplet, or press GO / Space, to release it', 'Keep drawing mid-flight: a stroke under a falling droplet is a catch', 'Z / UNDO lifts the last stroke and refunds its ink · R / RESET re-inks the page', 'The ink meter is a budget — overspend and the nib stops', 'Land in the vermilion well to fill it; three stars for the cheapest route', 'S, or the sketchbook tab on the title screen, opens the campaign map — re-ink any page', 'K, or the MY SKETCHES tab, opens your shelf — tap a slip to play it, ✎ to re-ink it, ✕ twice to tear it up', 'In the sketch editor: 1–4 pick the nib (ink · ground · band · spike), drag the droplet or the well to place them, −/+ sets the playtest budget, ▶ PLAYTEST runs the real physics, SAVE keeps the slip, SHARE copies an INK1. code', '?: pause and read the controls'],
        visibility: 'private',
    },
]
