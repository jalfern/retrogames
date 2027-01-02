import { useState, useEffect, useContext, useCallback, useMemo, Suspense, useSyncExternalStore } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom'
import { GAMES } from './config/games'
import GamesList from './components/GamesList'
import GamepadBridge from './components/GamepadBridge'
import GameChrome from './components/GameChrome'
import LinkPads from './components/LinkPads'
import PadLink from './pages/PadLink'
import ClapTest from './pages/ClapTest'
import { PadContext } from './components/padContext'
import { GameLabelContext } from './components/gameLabelContext'
import { padButton, extraButtonsOf } from './components/gamepadMap'
import { clearPadVerbs } from './components/padVerbs'
import { configurePadTypes, getChipDocked, subscribeChipDocked } from './components/padTypes'
import { getBandYield, subscribeBandYield } from './utils/bandYield'   // #13503: the game's own bottom band (buy shelf) claims the footer's home
import { footerYields, PAD_BAND_QUERY } from './components/padFit'
import { methodOf } from './utils/onePad'
import ArcadeShowcase from './pages/ArcadeShowcase'
import ForgeBoard from './pages/ForgeBoard'
import ForgeLog from './pages/ForgeLog'
import ShiftReport from './pages/ShiftReport'
import Research from './pages/Research'
import { audioController } from './utils/AudioController'

function RandomHome() {
  const { setGameInfo } = useContext(GameLabelContext)
  const [GameComponent, setGameComponent] = useState(null)
  const [randomGame, setRandomGame] = useState(null)

  useEffect(() => {
    const g = GAMES[Math.floor(Math.random() * GAMES.length)]
    setGameComponent(() => g.component)
    setRandomGame(g)
        setGameInfo(g.label, g.theme, g.footer, g.topHud, g.railPalette)
  }, [setGameInfo])

  useTapStart(randomGame)

  if (!GameComponent) return null
  return (
    <Suspense fallback={<LoadingCard />}>
      <GameComponent />
    </Suspense>
  )
}

// Shown while a lazy route chunk (RACCOON HEIST's three.js bundle) downloads.
function LoadingCard() {
  return (
    <div className="fixed inset-0 flex items-center justify-center">
      <p className="font-mono text-xs tracking-[0.35em] text-neutral-500 animate-pulse">
        OPENING THE BACK DOOR…
      </p>
    </div>
  )
}

// #430 — tap-to-start in the shared shell. A game that declares `tapStart`
// gets the shell contract for real ("any keydown or pointerdown starts the
// game"): a tap anywhere synthesizes the start key (Space), exactly like a
// keyboard keydown — no per-game pointerdown handlers. Taps on the on-screen
// controls ([data-vc]) and on UI chrome keep their own semantics; pointer-
// #4321 — the game list the host pushes to phones (games-list handshake).
// Derived from the registry, shown once per route — the phone lists whatever
// rides the wire, never this render. Same law as GamesList: hidden entries never
// ride (and the host re-validates every switch against this exact list anyway).
// `visibility` is prep for a future role split — the phone menu shows private
// titles alongside public ones until it is wired to the wire.
const GAMES_LIST = GAMES.filter((g) => !g.hidden).map((g) => ({ p: g.path, l: g.label, added: g.added }))

// method games own their canvas and opt out by declaration.
function useTapStart(game) {
  useEffect(() => {
    if (!game || !game.tapStart) return
    const pad = game.pad || null
    if (pad && methodOf(pad) === 'pointer') return
    const onPointerDown = (e) => {
      const t = e.target
      if (t instanceof Element && t.closest('[data-vc], button, a, input, select, textarea')) return
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ', bubbles: true }))
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', key: ' ', bubbles: true }))
    }
    window.addEventListener('pointerdown', onPointerDown)
    return () => window.removeEventListener('pointerdown', onPointerDown)
  }, [game])
}

// Wrapper for direct routes
function GameRoute({ game }) {
  const navigate = useNavigate()
  const { setGameInfo } = useContext(GameLabelContext)
  const Component = game.component
  const pad = game.pad || null
  useEffect(() => {
    setGameInfo(game.label, game.theme, game.footer, game.topHud, game.railPalette)
  }, [game.label, game.theme, game.footer, game.topHud, game.railPalette, setGameInfo])

  // #3108: the route owns the controller-type store — one id per game, and
  // VirtualControls / PauseOverlay read + switch through it.
  useEffect(() => {
    configurePadTypes(game.path, game.pad || null)
    // #8296: situation verbs belong to the game that published them — on a
    // route change the button faces fall back to the registry declaration.
    clearPadVerbs()
  }, [game.path, game.pad])

  useTapStart(game)

  // #4321 — the phone sends a switch request; the host validates against its own
  // allow-list (utils/padlink.js) and only then navigates. The phone never
  // navigates itself.
  const onSwitch = useCallback((route) => navigate(route), [navigate])

  const extraButtons = useMemo(() => extraButtonsOf(pad), [pad])

  return (
    <PadContext.Provider value={pad}>
      <GamepadBridge secondAction={padButton(pad)?.code} extraButtons={extraButtons} />
      <LinkPads secondAction={padButton(pad)?.code} pad={pad} games={GAMES_LIST} onSwitch={onSwitch} theme={game.theme} recede={game.topHud} />
      <Suspense fallback={<LoadingCard />}>
        <Component />
      </Suspense>
    </PadContext.Provider>
  )
}

function Layout({ children }) {
  const [info, setInfo] = useState({ label: '', theme: 'light', footer: undefined, topHud: undefined, railPalette: undefined })

  // Stabilize the setter to check for changes and prevent unnecessary updates
  const setGameInfo = useCallback((l, t, f, h, rp) => {
    setInfo(prev => {
      if (prev.label === l && prev.theme === t && prev.footer === f && prev.topHud === h && prev.railPalette === rp) return prev
      return { label: l, theme: t, footer: f, topHud: h, railPalette: rp }
    })
  }, [])

  // Context provider value
  const contextValue = useMemo(() => ({
    label: info.label,
    setGameInfo
  }), [info.label, setGameInfo])

  // Dynamic text color
  const textColor = info.theme === 'dark' ? 'text-white' : 'text-black'
  const borderColor = info.theme === 'dark' ? 'hover:border-white' : 'hover:border-black'

  // #885: on phones the touch pad owns the bottom band (84px buttons + a 180px
  // stick span nearly the whole width), so the JALFERN.COM mark moves to the top
  // center band — the controls must never sit on top of it. Desktop keeps the
  // classic bottom-center footer. #11499: the gate is PAD_BAND_QUERY (padFit)
  // — it catches landscape phones too (844×390: the mark sat between the d-pad
  // and the chip diamond, over the snow); the band law lives in one string.
  const [padBand, setPadBand] = useState(() =>
    window.matchMedia?.(PAD_BAND_QUERY)?.matches === true)
  useEffect(() => {
    const mq = window.matchMedia(PAD_BAND_QUERY)
    const on = (e) => setPadBand(e.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  // #7040 — the type chip's home (padTypes' chip-dock store): on padBand
  // phones the footer and the #7019-docked chip compete for the TOP band; the
  // footer yields (fades) while the chip rides it — decoration yields to
  // function. useSyncExternalStore, not useState+effect: the pad's effect
  // fires BEFORE Layout's (children first), so a dock write can land between
  // render and subscribe — and the external-store contract re-reads the
  // snapshot right after subscribing, catching exactly that write (the same
  // race configurePadTypes re-fires for, #3108).
  const chipDock = useSyncExternalStore(subscribeChipDocked, getChipDocked)

  // #13503 — the same contract for the game's OWN bottom band: HOMEBODY's
  // buy-mode catalog (tabs + cards on the canvas's bottom rows) sits exactly
  // where the desktop footer lives. While the shelf is open the watermark
  // fades; closing it (B again, or a new street) brings the mark home.
  const bandBusy = useSyncExternalStore(subscribeBandYield, getBandYield)

  return (
    <GameLabelContext.Provider value={contextValue}>
      {/* #2155: `shell-viewport` = 100dvh (visible area) with a 100vh fallback.
          `h-screen` was the raw large viewport, so on iPhone Safari portrait the
          bottom band — the virtual stick — sat past the fold and could not be
          reached (#2092's scroll lock means nothing pans up to it). */}
      <div className="w-full shell-viewport bg-white overflow-hidden relative">
        {children}

        {/* Footer Label (a route can opt out — MYST's caption bar owns the bottom) */}
        {info.footer !== 'none' && (
          <div data-footer="1" className={`fixed left-0 right-0 text-center pointer-events-none transition-opacity duration-500 flex flex-col items-center gap-1 ${footerYields(padBand, chipDock, info.topHud, bandBusy) ? 'opacity-0' : 'opacity-40 hover:opacity-100'}`} style={padBand ? { top: 'calc(0.375rem + var(--sat, 0px))', paddingLeft: 'var(--sal, 0px)', paddingRight: 'var(--sar, 0px)' } : { bottom: 'calc(2rem + var(--sab, 0px))', paddingLeft: 'var(--sal, 0px)', paddingRight: 'var(--sar, 0px)' }}>
            <h1 className={`${textColor} font-mono text-sm tracking-widest border-b-2 border-transparent ${borderColor} inline-block pb-1`}>
              JALFERN.COM
            </h1>
            {info.label && (
              <p className={`${textColor} font-mono text-xs tracking-wider opacity-75`}>
                {info.label}
              </p>
            )}
          </div>
        )}

        {/* Mute Toggle (Positioned here to read Theme) */}
        <MuteToggle theme={info.theme} recede={info.topHud} />

        {/* In-game corner buttons (#437): ARCADE back to the showcase, PAUSE
            for thumbs with no '?' key — gated to game routes inside. */}
        <GameChrome theme={info.theme} railPalette={info.railPalette} topHud={info.topHud} />
      </div>
    </GameLabelContext.Provider>
  )
}

function MuteToggle({ theme, recede = false }) {
  const [muted, setMuted] = useState(false)

  const textColor = theme === 'dark' ? 'text-white' : 'text-black'

  const toggleMute = () => {
    const newMuted = !muted
    setMuted(newMuted)
    audioController.init()
    audioController.setMuted(newMuted)
    if (!newMuted) {
      setTimeout(() => audioController.playTone(440, 0.1, 'sine'), 100)
    }
  }

  return (
    <button
      onClick={toggleMute}
      data-nav="mute"
      data-recede={recede ? '1' : undefined}
      aria-label="Mute"
      // #4715: on canvas-HUD routes (registry topHud) the meter/score strip runs
      // under this corner too — ghost the icon like the pills; hover/press restores.
      className={`${textColor} ${recede ? 'opacity-[0.08] focus-visible:opacity-100' : 'opacity-20'} hover:opacity-100 transition-opacity duration-300 z-[60] p-2`}
      // #745: top-right chrome cluster (beside PAUSE, the #437 convention), NOT
      // bottom-right — there it covered the A action button's right edge and a
      // tap on A muted the game instead of firing.
      style={{ position: 'fixed', top: 'calc(0.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px) + 4.5rem)' }}
    >
      {muted ? (
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
          <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 9.75 19.5 12m0 0 2.25 2.25M19.5 12l2.25-2.25M19.5 12l-2.25 2.25m-10.5-6 4.75-4.75a.75.75 0 0 1 1.28.53v15.88a.75.75 0 0 1-1.28.53l-4.75-4.75H4.5a.75.75 0 0 1-.75-.75v-4.5a.75.75 0 0 1 .75-.75h2.25Z" />
        </svg>
      ) : (
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.114 5.636a9 9 0 0 1 0 12.728M16.463 8.288a5.25 5.25 0 0 1 0 7.424M6.75 8.25l4.75-4.75a.75.75 0 0 1 1.28.53v15.88a.75.75 0 0 1-1.28.53l-4.75-4.75H4.5a.75.75 0 0 1-.75-.75v-4.5a.75.75 0 0 1 .75-.75h2.25Z" />
        </svg>
      )}
    </button>
  )
}

function App() {
  // Audio Unlock - init AudioContext on first user gesture (browser autoplay policy)
  useEffect(() => {
    const unlockAudio = () => {
      audioController.init()
    }
    window.addEventListener('touchstart', unlockAudio, { once: true })
    window.addEventListener('click', unlockAudio, { once: true })
    window.addEventListener('keydown', unlockAudio, { once: true })
    return () => {
      window.removeEventListener('touchstart', unlockAudio)
      window.removeEventListener('click', unlockAudio)
      window.removeEventListener('keydown', unlockAudio)
    }
  }, [])

  // Version 1.1 - Force Refresh
  useEffect(() => { console.log("Jalfern Arcade v1.2 - Games List") }, [])

  return (
    <BrowserRouter basename="/retrogames">
      {/* #893: the phone pad page is its own surface — chromeless, no footer,
          no mute toggle; phones are controllers, not a browser window. */}
      <Routes>
        <Route path="/pad" element={<PadLink />} />
        {/* #2156: the clap test is a phone surface too — chromeless, its own page */}
        <Route path="/claptest" element={<ClapTest />} />
        <Route path="/*" element={<AppShell />} />
      </Routes>
    </BrowserRouter>
  )
}

function AppShell() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<RandomHome />} />
        <Route path="/random" element={<RandomHome />} />
        <Route path="/games" element={<ArcadeShowcase />} />
        <Route path="/games-classic" element={<GamesList />} />
        <Route path="/games-v2" element={<ArcadeShowcase />} />
        <Route path="/forge" element={<div className="w-full h-full relative"><ForgeBoard /></div>} />
        <Route path="/forge/log" element={<div className="w-full h-full relative"><ForgeLog /></div>} />
        <Route path="/forge/report" element={<div className="w-full h-full relative bg-black"><ShiftReport /></div>} />
        <Route path="/research" element={<div className="w-full h-full relative bg-black"><Research /></div>} />
        <Route path="*" element={<Navigate to="/" replace />} />
        {GAMES.map(game => (
          <Route
            key={game.path}
            path={game.path}
            element={<GameRoute game={game} />}
          />
        ))}
      </Routes>
    </Layout>
  )
}

export default App
