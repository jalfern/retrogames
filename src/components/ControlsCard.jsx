import React from 'react'

// #8296 — the first-run controls card. On a phone the first time a game opens,
// its touch controls show ONCE before play: a full-screen sheet in the same
// visual family as the pause help (mono, red title, yellow CONTROLS head,
// green ▶ rows). One tap dismisses it — remembered per game, so it never
// nags again — and the pause button brings the same rows back (PauseOverlay
// renders `touchControls` on touch devices). Desktop never sees this card:
// the keyboard rows live one '?' away, where Jon expects them.

const ControlsCard = ({ game, onDismiss }) => {
    const rows = (Array.isArray(game.touchControls) && game.touchControls.length)
        ? game.touchControls
        : (game.controls || [])
    return (
        <div
            data-controls-card=""
            onClick={onDismiss}
            className="fixed inset-0 z-40 bg-black/95 flex flex-col items-center justify-center gap-3 p-6 font-mono text-white overflow-hidden"
        >
            <div className="text-3xl font-bold text-[#ff0000] drop-shadow-[2px_2px_0_rgba(255,255,255,0.5)] text-center">
                {game.label}
            </div>
            <div className="text-xl font-bold text-[#ffff00] border-b border-gray-700 pb-2 w-full max-w-md text-left">
                HOW TO PLAY
            </div>
            {rows.map((row, i) => (
                <div key={`c${i}`} className="flex items-center w-full max-w-md text-base text-gray-100 text-left">
                    <span className="text-[#00ff00] mr-2">▶</span>
                    {row}
                </div>
            ))}
            <div className="mt-4 px-8 py-3 bg-[#ff0000] text-white font-bold text-xl border-2 border-white animate-pulse">
                TAP TO PLAY
            </div>
            <div className="text-sm text-gray-500">
                The pause button brings these controls back
            </div>
        </div>
    )
}

export default ControlsCard