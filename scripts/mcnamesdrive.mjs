// mcnamesdrive (#12480) — real Chrome, real page: THE END ceremony on the
// live board. missilecmdcheck owns the rule table; this proves the shell half:
// the REAL game-over law (forceOver drops a fireball over every city — the sim's
// own #12449 edge fires, no gs.over hack) opens the ask, the wheel keys move
// slots and cycle letters (wrap included), SPACE signs, the signature persists
// to its own key, any key hands the signed board back, the count commits the
// era default when the player walks away, and the whole story costs zero page
// errors. mcbonusdrive convention.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/missilecommand`
const rep = new Report('mcnamesdrive')
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?seed=12480`, hook: '__mcTest', wait: 600 })
let errors = 0
page.on('pageerror', () => errors++)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const probe = () => page.evaluate(() => window.__mcTest.probe())
const boardLS = () => page.evaluate(() => JSON.parse(localStorage.getItem('missilecommand.board') || '[]'))
// the lift's blasts need a few ticks to burn the towns down and trip the
// sim's own over law — poll for THE END with the ask standing.
const waitOver = async () => {
    for (let i = 0; i < 60; i++) {
        const p = await probe()
        if (p.state === 'gameOver' && p.ask) return p
        await sleep(100)
    }
    return probe()
}

// clean cabinet: an empty board asks every run (launch is an ephemeral
// profile — this is belt-and-braces for a reused one)
await page.evaluate(() => localStorage.removeItem('missilecommand.board'))
await page.keyboard.press('Space') // leave attract — the raid opens
await sleep(350)
{
    const a = await probe()
    rep.check('raid is live, cabinet empty, no ask yet',
        a.state === 'playing' && a.board.length === 0 && a.ask === null,
        `state ${a.state} board ${a.board.length} ask ${JSON.stringify(a.ask)}`)
}

// ---- leg 1: the real over edge opens the ask; the wheel drives it ----
{
    await page.evaluate(() => window.__mcTest.forceOver())
    const p = await waitOver()
    rep.check('THE END opens the ask — three slots, AAA default, slot 0',
        p.state === 'gameOver' && p.ask && p.ask.letters === 'AAA' && p.ask.slot === 0,
        `state ${p.state} ask ${JSON.stringify(p.ask)}`)
    await page.keyboard.press('ArrowUp')    // slot 0: A -> B
    await page.keyboard.press('ArrowRight') // slot 1
    await page.keyboard.press('ArrowUp')    // slot 1: A -> B
    await page.keyboard.press('ArrowRight') // slot 2
    await page.keyboard.press('ArrowDown')  // slot 2: A -> Z (the wheel wraps down)
    const w = await probe()
    rep.check('the wheel moves slots and cycles letters (wrap included)',
        w.ask && w.ask.letters === 'BBZ' && w.ask.slot === 2, JSON.stringify(w.ask))
    await page.keyboard.press('Space') // sign
    await sleep(250)
    const s = await probe()
    rep.check('SPACE signs — the signed board reads, the signer\'s row is row 1',
        s.signed && s.signed.mine === 0 && s.signed.rows === 1, JSON.stringify(s.signed))
    const board = await boardLS()
    rep.check('the signature persists to its own key beside the personal best',
        board.length === 1 && board[0].initials === 'BBZ' && Number.isFinite(board[0].score),
        JSON.stringify(board))
    await page.keyboard.press('KeyM') // any key hands the board back
    await sleep(150)
    const c = await probe()
    rep.check('any key hands back to the card — ask and signed both gone',
        c.state === 'gameOver' && c.ask === null && c.signed === null,
        `ask ${JSON.stringify(c.ask)} signed ${JSON.stringify(c.signed)}`)
}

// ---- leg 2: the mode key works after the ceremony; the count commits itself ----
{
    await page.keyboard.press('Digit1') // the mode key reads again once the ceremony is done
    await sleep(350)
    const a = await probe()
    rep.check('a fresh raid restarts clean (no stale ask)',
        a.state === 'playing' && a.ask === null, `state ${a.state} ask ${JSON.stringify(a.ask)}`)
    await page.evaluate(() => window.__mcTest.forceOver())
    const p = await waitOver()
    rep.check('the second raid earns its own ask (one ask per raid, not per board)',
        p.ask && p.ask.letters === 'AAA', JSON.stringify(p.ask))
    // walk away: NAME_HOLD is nine world seconds — wait past it without a key
    for (let i = 0; i < 130; i++) {
        const s = await probe()
        if (s.signed) break
        await sleep(100)
    }
    const s = await probe()
    rep.check('the count commits AAA by itself — no key pressed',
        s.signed && s.signed.rows === 2, JSON.stringify(s.signed))
    const board = await boardLS()
    rep.check('the walked-away raid signs the era default (a tie keeps the first name)',
        board.length === 2 && board[0].initials === 'BBZ' && board[1].initials === 'AAA',
        JSON.stringify(board))
    // and the signed board's hold expires on the world clock (BOARD_HOLD = 4 s)
    for (let i = 0; i < 80; i++) {
        const c = await probe()
        if (c.signed === null) break
        await sleep(100)
    }
    const c = await probe()
    rep.check('the signed board hands itself back after its hold',
        c.signed === null && c.ask === null, `signed ${JSON.stringify(c.signed)} ask ${JSON.stringify(c.ask)}`)
}

rep.check('zero page errors through the whole ceremony story', errors === 0, `${errors}`)

rep.exit(browser)