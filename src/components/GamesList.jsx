import { Link } from 'react-router-dom'
import { GAMES } from '../config/games'
import BuiltBy from './BuiltBy'

const SECTIONS = [
    { key: 'opus56', title: 'NEW — BUILT BY CLAUDE OPUS 5.6' },
    { key: 'claude', title: 'CLAUDE — THE EARLY ARCADE' },
    { key: 'qwen', title: 'QWEN — BY HAND, NO FORGE' },
    { key: 'forge', title: 'BUILT BY THE FORGE' },
]

// #2281: genre subgroups inside each builder section. A new game lands in its
// genre block (newest first inside the block) instead of joining a flat
// builder pile. The vocabulary is closed — listscheck fails any entry whose
// genre is not one of these keys.
const GENRES = [
    { key: 'platform', title: 'PLATFORM' },
    { key: 'shooter', title: 'SHOOTER' },
    { key: 'action', title: 'ACTION' },
    { key: 'puzzle', title: 'PUZZLE' },
    { key: 'racing', title: 'RACING' },
    { key: 'adventure', title: 'ADVENTURE' },
    { key: 'sim', title: 'STRATEGY & SIM' },
]

const GamesList = () => {
    const games = GAMES.filter((g) => !g.hidden)
    const sections = SECTIONS.map((s) => ({
        ...s,
        genres: GENRES.map((gen) => ({
            ...gen,
            games: games.filter((g) => g.builtBy === s.key && g.genre === gen.key)
                .sort((a, b) => (b.added || '').localeCompare(a.added || '')),
        })).filter((gen) => gen.games.length > 0),
    })).filter((s) => s.genres.some((gen) => gen.games.length > 0))
    return (
        <div className="absolute inset-0 overflow-y-auto bg-black text-white font-mono flex flex-col items-center p-8 pb-32">
            <div className="mt-12 mb-12 flex flex-col items-center">
                <h1 className="text-4xl tracking-widest text-[#00ff00] animate-pulse">
                    ARCADE MENU
                </h1>
                <div className="w-24 h-1 bg-[#00ff00] mt-4 opacity-50"></div>
            </div>

            {sections.map((section) => (
                <div key={section.key} data-section={section.key} className="w-full max-w-4xl mb-12">
                    <h2 className="text-sm tracking-[0.35em] text-gray-500 mb-6 border-b border-gray-800 pb-2">
                        {section.title}
                    </h2>
                    {section.genres.map((gen) => (
                        <div key={gen.key} data-genre-group={gen.key} className="mb-8 last:mb-0">
                            <h3 className="text-xs tracking-[0.3em] text-gray-600 mb-4">
                                {gen.title}
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                {gen.games.map((game) => (
                                    <Link
                                        key={game.path}
                                        to={game.path}
                                        data-genre={game.genre}
                                        className="group relative border-2 border-white p-6 hover:bg-white hover:text-black transition-colors duration-200"
                                    >
                                        <div className="flex justify-between items-center">
                                            <span className="text-xl tracking-wider font-bold">
                                                {game.label}
                                            </span>
                                            <span className="opacity-0 group-hover:opacity-100 transition-opacity">
                                                PLAY &gt;
                                            </span>
                                        </div>
                                        <BuiltBy builtBy={game.builtBy} />
                                    </Link>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            ))}

            <div className="mt-16 text-xs text-gray-500 flex flex-col items-center gap-3">
                <span>SELECT A GAME TO START</span>
                <Link to="/forge" className="text-[#ffb347] hover:text-white transition-colors tracking-wider">
                    ⚒ VISIT THE FORGE — SEE WHAT GETS BUILT NEXT
                </Link>
            </div>
        </div>
    )
}

export default GamesList
