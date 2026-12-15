// freeze the knight's death at a given deadT so shot.mjs can capture it
const TARGET = +process.env.DEAD_T || 4
export const evalJs = `(async () => {
  const T = window.__armoroptionalTest
  T.start()
  await new Promise(r => setTimeout(r, 120))
  T.give("inv")
  window.dispatchEvent(new KeyboardEvent("keydown", { code: "ArrowRight", bubbles: true }))
  const t0 = Date.now()
  let deathTick = -1
  while (Date.now() - t0 < 20000) {
    const s = T.probe()
    if (s.dead) { deathTick = s.tick; break }
    await new Promise(r => setTimeout(r, 20))
  }
  if (deathTick < 0) return "NO-DEATH"
  while (T.probe().tick - deathTick < ${TARGET}) await new Promise(r => setTimeout(r, 5))
  window.requestAnimationFrame = () => 0
  await new Promise(r => setTimeout(r, 60))
  return "frozen deadT=" + (T.probe().tick - deathTick)
})()`