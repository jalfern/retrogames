// probe: what does ifvms actually emit for the v3 status line through our adapter?
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
const require = createRequire(import.meta.url)
const { ZVM } = require('ifvms/src/index.js')
const { createGlk } = await import('../src/games/Zork/GlkAdapter.js')

for (const story of ['zork1.z3', 'zork2.z3', 'zork3.z3']) {
  const data = readFileSync(`public/games/zork/${story}`)
  let out = ''
  let resolver = null
  const terminal = {
    print(t) { out += t },
    statusLine(t) { console.log('   [status]', JSON.stringify(t)) },
    clear() { out = '' },
    waitForInput(cb) { resolver = cb },
    handleError(m) { console.log('ERR', m) },
  }
  const vm = new ZVM()
  vm.prepare(new Uint8Array(data), { Glk: createGlk(terminal, story) })
  vm.start()
  await new Promise(r => setTimeout(r, 150))
  console.log(`\n===== ${story} after boot =====`)
  console.log(JSON.stringify(out.slice(-260)))
  const send = async (cmd) => {
    out = ''
    const r = resolver; resolver = null
    if (r) r(cmd)
    try { vm.resume(cmd.length) } catch (e) { console.log('resume err', e.message) }
    await new Promise(r2 => setTimeout(r2, 120))
    console.log(`> ${cmd} -> ${JSON.stringify(out.slice(0, 200))}`)
  }
  await send('look')
  await send('n')
  await send('s')
}
