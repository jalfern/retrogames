import { useState } from 'react'
import { Link } from 'react-router-dom'
import { GAMES } from '../config/games'

const PALETTE = ['#ff5470', '#ffb347', '#4dffb8', '#66b3ff', '#c58aff',
    '#ffd166', '#00e5ff', '#ff6f00', '#7cffcb', '#f78c6b']

const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++)h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h }
const rng = seed => () => {
    seed = (seed + 0x6D2B79F5) >>> 0
    let t = seed
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

// Tiny deterministic signature per game: mirrored 7x5 pixel mark, ~54px wide.
const Mark = ({ seed, color }) => {
    const r = rng(hash(seed))
    const grid = Array.from({ length: 5 }, () => Array(7).fill(false))
    for (let y = 0; y < 5; y++) for (let x = 0; x < 4; x++) {
        const on = r() > 0.5
        grid[y][x] = on
        grid[y][6 - x] = on
    }
    const cells = []
    for (let y = 0; y < 5; y++) for (let x = 0; x < 7; x++) {
        if (grid[y][x]) cells.push(<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />)
    }
    return (
        <svg viewBox="0 0 7 5" className="h-9 w-[54px] shrink-0 opacity-40 transition-opacity duration-300 group-hover:opacity-100"
            fill={color} shapeRendering="crispEdges" aria-hidden="true">{cells}</svg>
    )
}

const tagline = d => {
    if (!d) return ''
    const s = d.split(/\.( |\n)/)[0]
    return s.length > 120 ? s.slice(0, 118).trimEnd() + '…' : s
}
const MAKER = { qwen: '#ffd166', forge: '#ffb347', claude: '#c58aff', opus56: '#ffcf7a' }
// control hint, trimmed at a word/slash boundary so it never cuts mid-token
const hintOf = c => {
    const t = (c || '').split(':')[0].trim()
    if (t.length <= 24) return t.toUpperCase()
    const cut = t.slice(0, 24)
    const b = Math.max(cut.lastIndexOf('/'), cut.lastIndexOf(' '))
    return (b > 8 ? cut.slice(0, b) : cut).trim().toUpperCase()
}

// A title added within the last three weeks wears a NEW badge.
const NEW_DAYS = 21
const isNew = g => {
    if (!g.added) return false
    const age = Date.now() - new Date(g.added + 'T00:00:00Z').getTime()
    return age >= 0 && age < NEW_DAYS * 86400000
}

// The story of the arcade, in order: the two eras before the forge, then the
// forge itself split into four buckets (Jon, 2026-12-13). Era membership is
// `builtBy`; forge buckets are the registry's `showcase` field — flagship /
// coop / ai — with everything the forge built that carries no tag landing in
// "more". Promote or re-bucket a title by editing its registry entry.
const ERAS = [
    { key: 'opus56', title: 'CLAUDE OPUS 5.6', sub: 'ONE MODEL, START TO FINISH · DEC 2026', color: MAKER.opus56, of: g => g.builtBy === 'opus56' },
    { key: 'claude', title: 'EARLY DAYS', sub: 'THE FIRST ARCADE · FEB–MAR 2026 · CLAUDE', color: MAKER.claude, of: g => g.builtBy === 'claude' },
    { key: 'qwen', title: 'THE QWEN ERA', sub: 'BY HAND · NO FORGE · SEP 2026', color: MAKER.qwen, of: g => g.builtBy === 'qwen' },
]
const FORGE_BANNER = { key: 'forge', title: 'THE FORGE', sub: 'BUILT BY THE FORGE · OCT–DEC 2026', color: MAKER.forge }
const FORGE_GROUPS = [
    { key: 'flagship', title: 'FLAGSHIPS', sub: 'THE BIG FAITHFUL PORTS', match: g => g.showcase === 'flagship' },
    { key: 'coop', title: 'MULTIPLAYER & CO-OP', sub: 'TWO SEATS, ONE KEYBOARD', match: g => g.showcase === 'coop' },
    { key: 'ai', title: 'AI LEARNING', sub: 'THE MACHINE IS THE POINT', match: g => g.showcase === 'ai' },
    { key: 'more', title: 'EVERYTHING ELSE', sub: 'THE REST OF THE FORGE', match: g => !g.showcase },
]

const ArcadeShowcase = () => {
    const [query, setQuery] = useState('')
    const [active, setActive] = useState('')
    const games = GAMES.filter(g => !g.hidden)
    const q = query.trim().toLowerCase()
    const matches = g => !q || g.label.toLowerCase().includes(q) || (g.description || '').toLowerCase().includes(q)

    const eras = ERAS.map(s => ({
        ...s,
        games: games.filter(g => matches(g) && s.of(g)).sort((a, b) => (b.added || '').localeCompare(a.added || '')),
    }))
    const forgeGames = games.filter(g => matches(g) && g.builtBy === 'forge')
    const forgeGroups = FORGE_GROUPS.map(gr => ({
        ...gr,
        games: forgeGames.filter(gr.match).sort((a, b) => (b.added || '').localeCompare(a.added || '')),
    }))
    const total = eras.reduce((n, s) => n + s.games.length, 0) + forgeGames.length

    // Sticky nav: one entry per non-empty section, in render order.
    const navItems = [
        ...eras.filter(s => s.games.length > 0).map(s => ({ id: `sec-${s.key}`, label: s.title, color: s.color })),
        ...(forgeGames.length > 0 ? [{ id: 'sec-forge', label: 'THE FORGE', color: FORGE_BANNER.color }] : []),
        ...forgeGroups.filter(gr => gr.games.length > 0).map(gr => ({ id: `sec-${gr.key}`, label: gr.title, color: FORGE_BANNER.color })),
    ]

    // Scroll-spy: the last section whose top has passed the nav bar is active.
    const onScroll = e => {
        const box = e.currentTarget
        const boxTop = box.getBoundingClientRect().top
        let cur = ''
        for (const item of navItems) {
            const el = document.getElementById(item.id)
            if (el && el.getBoundingClientRect().top - boxTop <= 130) cur = item.id
        }
        setActive(cur)
    }
    const jump = id => {
        const el = document.getElementById(id)
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }

    let serial = 0
    const grid = list => (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
            {list.map((g, i) => {
                const color = PALETTE[hash(g.label) % PALETTE.length]
                const n = ++serial
                const flagship = g.showcase === 'flagship'
                return (
                    <Link key={g.path} to={g.path}
                        className="tile group relative flex flex-col gap-2 border border-zinc-800/90 bg-[#0c0c0f] p-4
                            hover:-translate-y-0.5 hover:border-[var(--a)] transition-[transform,border-color] duration-300"
                        style={{ '--a': color, '--d': `${Math.min(i, 20) * 30}ms` }}>
                        <div className="flex items-start justify-between gap-3">
                            <span className="text-[9px] tracking-[0.3em] text-zinc-600 group-hover:text-zinc-400 transition-colors">
                                {String(n).padStart(2, '0')}
                            </span>
                            <Mark seed={g.label} color={color} />
                        </div>
                        <h3 className="text-sm font-bold tracking-[0.14em] leading-snug">
                            {g.label}
                            {isNew(g) && (
                                <span className="ml-2 align-middle text-[8px] tracking-[0.25em] px-1.5 py-0.5 border"
                                    style={{ color, borderColor: color }}>NEW</span>
                            )}
                        </h3>
                        <p className={`text-[10px] leading-relaxed text-zinc-500 ${flagship ? 'line-clamp-3' : 'line-clamp-2'} group-hover:text-zinc-400 transition-colors`}>
                            {tagline(g.description)}
                        </p>
                        <div className="mt-auto flex items-center justify-between pt-1 border-t border-zinc-800/70">
                            <span className="text-[9px] tracking-[0.25em]" style={{ color }}>
                                {hintOf(g.controls?.[0])}
                            </span>
                            <span className="flex items-center gap-1.5 text-[8px] tracking-[0.3em] text-zinc-600">
                                {g.builtBy && <i className="h-1 w-1 rounded-full" style={{ background: MAKER[g.builtBy] || '#71717a' }} />}
                                {g.builtBy === 'opus56' ? 'CLAUDE OPUS 5.6' : (g.builtBy || '').toUpperCase()}
                            </span>
                        </div>
                        <span className="absolute bottom-0 left-0 h-px w-0 bg-[var(--a)] transition-all duration-300 group-hover:w-full" />
                        <span className="absolute top-2 right-2 text-[9px] tracking-[0.3em] opacity-0 -translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300"
                            style={{ color }}>
                            PLAY ▸
                        </span>
                    </Link>
                )
            })}
        </div>
    )
    const heading = (s, big) => (
        <div className={`mb-4 flex items-baseline gap-3 ${big ? '' : 'mt-10'}`}>
            <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
            <h2 className={`${big ? 'text-base' : 'text-sm'} font-bold tracking-[0.35em]`} style={{ color: s.color }}>{s.title}</h2>
            <span className="text-[9px] tracking-[0.3em] text-zinc-600">{s.sub}</span>
            <span className="ml-auto text-[9px] tracking-[0.3em] text-zinc-600">{s.games.length} GAMES</span>
        </div>
    )

    return (
        <div className="absolute inset-0 overflow-y-auto bg-[#0a0a0c] text-zinc-100 font-mono" onScroll={onScroll}>
            <style>{`
                @keyframes rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
                .tile { animation: rise .45s cubic-bezier(.2,.7,.2,1) both; animation-delay: var(--d); }
            `}</style>

            <header className="mx-auto max-w-7xl px-5 pt-10 pb-6">
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <p className="text-[9px] tracking-[0.5em] text-zinc-500 mb-2">JALFERN.COM / RETRO GAMES</p>
                        <h1 className="text-4xl md:text-5xl font-black tracking-tighter leading-none">
                            THE <span className="text-transparent bg-clip-text"
                                style={{ backgroundImage: 'linear-gradient(90deg,#ff5470,#ffb347,#4dffb8,#66b3ff)' }}>ARCADE</span>
                        </h1>
                    </div>
                    <div className="flex items-center gap-5 text-[10px] tracking-widest text-zinc-500 pb-1">
                        <span><b className="text-zinc-200">{games.length}</b> GAMES</span>
                        <span className="hidden md:inline">100% SYNTHESIZED</span>
                        <Link to="/forge" className="text-[#ffb347] hover:text-white transition-colors">⚒ FORGE</Link>
                        <Link to="/games-classic" className="text-zinc-500 hover:text-white transition-colors">CLASSIC MENU</Link>
                    </div>
                </div>
                <div className="mt-5 h-px bg-gradient-to-r from-[#ff5470] via-[#4dffb8] to-[#66b3ff] opacity-50" />
            </header>

            <nav className="sticky top-0 z-20 border-y border-zinc-800/80 bg-[#0a0a0c]/95 backdrop-blur-sm">
                <div className="mx-auto max-w-7xl px-5 flex items-center gap-1 py-2 overflow-x-auto">
                    {navItems.map(item => (
                        <button key={item.id} onClick={() => jump(item.id)}
                            className={`shrink-0 px-2.5 py-1 text-[9px] tracking-[0.25em] transition-colors border ${
                                active === item.id
                                    ? 'text-zinc-100 border-zinc-600'
                                    : 'text-zinc-500 border-transparent hover:text-zinc-300'
                            }`}>
                            <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle" style={{ background: item.color }} />
                            {item.label}
                        </button>
                    ))}
                    <input
                        value={query}
                        onChange={e => setQuery(e.target.value)}
                        placeholder="SEARCH THE ARCADE…"
                        className="ml-auto shrink-0 w-40 md:w-56 bg-transparent border border-zinc-800 px-3 py-1.5 text-[10px] tracking-[0.15em]
                            text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-zinc-600"
                    />
                </div>
            </nav>

            <main className="mx-auto max-w-7xl px-5 pb-24">
                {total === 0 && (
                    <p className="py-24 text-center text-[11px] tracking-[0.3em] text-zinc-600">
                        NO TITLES MATCH “{query.trim().toUpperCase()}”
                    </p>
                )}

                {eras.filter(s => s.games.length > 0).map(s => (
                    <section key={s.key} id={`sec-${s.key}`} data-section={s.key} className="mb-12 scroll-mt-16">
                        {heading(s, true)}
                        {grid(s.games)}
                    </section>
                ))}

                {forgeGames.length > 0 && (
                    <section id="sec-forge" data-section="forge" className="mb-12 scroll-mt-16">
                        <div className="pt-4">
                            {heading({ ...FORGE_BANNER, games: forgeGames }, true)}
                            {forgeGroups.filter(gr => gr.games.length > 0).map(gr => (
                                <div key={gr.key} id={`sec-${gr.key}`} data-section={gr.key} className="scroll-mt-16">
                                    {heading(gr, false)}
                                    {grid(gr.games)}
                                </div>
                            ))}
                        </div>
                    </section>
                )}

                <footer className="mt-12 flex flex-wrap items-center justify-center gap-x-6 gap-y-1 text-[9px] tracking-[0.4em] text-zinc-600">
                    <span>SELECT ANY CARD TO PLAY</span>
                    <span className="opacity-70">THE ARCADE MENU · v4 · CLASSIC AT /games-classic</span>
                </footer>
            </main>
        </div>
    )
}

export default ArcadeShowcase
