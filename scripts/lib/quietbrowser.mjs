// #7792 — page-level mute for browsers that have no --mute-audio flag (WebKit).
//
// Chromium is muted at launch (chromeboot.mjs MUTE_ARGS). WebKit has no such flag, and a headless WebKit page that
// starts an AudioContext opens a real audio output on the machine (measured on mac-studio 2026-12-15: the
// com.apple.WebKit.GPU process shows audio output running). quietBrowser() wraps a launched browser so every
// context and page gets an init script that
//   - routes every connection to the speakers through a gain node fixed at zero, and
//   - makes media elements play muted.
// The audio graph, its clock and its analysers keep running, so audio checks and audio-clocked games behave as before.
// (A first version kept the context suspended instead: provably no output, but currentTime stayed 0 and analysers
// read silence, which would have changed how audio-clocked games run under WebKit checks.)
// SHOT_AUDIO=1 opts a run back in.
export const PAGE_MUTE = () => {
    // Every connection to the speakers goes through a gain node fixed at zero. The audio graph, its clock and its
    // analysers keep running exactly as in a real browser (games that time themselves off the audio clock behave the
    // same); what reaches the output device is silence.
    const sinks = new WeakMap()
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (target, ...rest) {
        if (target instanceof AudioDestinationNode) {
            let z = sinks.get(target)
            if (!z) {
                z = target.context.createGain()
                z.gain.value = 0
                Object.defineProperty(z, 'gain', { value: Object.freeze({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} }) })
                connect.call(z, target)
                sinks.set(target, z)
            }
            connect.call(this, z, ...rest)
            return target
        }
        return connect.call(this, target, ...rest)
    }
    // Media elements (<audio>, <video>) play muted and cannot be unmuted.
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () { this.muted = true; return play.apply(this, arguments) }
    Object.defineProperty(HTMLMediaElement.prototype, 'muted', { get() { return true }, set() {}, configurable: true })
    Object.defineProperty(HTMLMediaElement.prototype, 'volume', { get() { return 0 }, set() {}, configurable: true })
}

export function quietBrowser(browser) {
    if (!browser || process.env.SHOT_AUDIO === '1') return browser
    const newContext = browser.newContext.bind(browser)
    browser.newContext = async (...a) => { const ctx = await newContext(...a); await ctx.addInitScript(PAGE_MUTE); return ctx }
    // browser.newPage() makes its own context; route it through the wrapped newContext so the page is muted too.
    browser.newPage = async (opts) => (await browser.newContext(opts)).newPage()
    return browser
}
