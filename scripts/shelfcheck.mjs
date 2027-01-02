// shelfcheck — gate for the shared 3D model shelf (#637). Node-only, no DOM.
//   node scripts/shelfcheck.mjs
// Proves three things: the shelf boots (index parses, schema is right), its
// rules hold (CC0 only, every entry resolves to a real valid GLB within budget,
// models sit on the ground, consumers' loader paths are wired), and the shelf
// can be *used* — the model ids that #638 (SSX mountain) and #639 (Comet
// trackside) declared as dependencies are all present and loadable.
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deriveFacing } from './_glb.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const MODELS = join(ROOT, 'public/models')

let pass = 0, fail = 0
const ok = (m) => { pass++; console.log('  ok   ' + m) }
const bad = (m) => { fail++; console.log('  FAIL ' + m) }
const check = (cond, m) => (cond ? ok(m) : bad(m))

// ---- 1. Boots: the index parses and carries the right schema.
const shelfPath = join(MODELS, 'shelf.json')
let shelf
try {
    shelf = JSON.parse(readFileSync(shelfPath, 'utf8'))
    ok('shelf.json parses')
} catch (e) {
    bad('shelf.json: ' + e.message)
    console.log(`\nshelfcheck: ${pass} pass, ${fail} fail`)
    process.exit(1)
}
check(shelf.schema === 'retrogames-model-shelf/1', `schema is ${shelf.schema}`)
check(typeof shelf.version === 'number' && shelf.version >= 1, `version ${shelf.version}`)
check(shelf.units && /metre/.test(shelf.units), `units "${shelf.units}" (1u = 1m)`)
check(Array.isArray(shelf.entries) && shelf.entries.length >= 15, `index has ${shelf.entries && shelf.entries.length} entries`)

// ---- 2. Rules.
// #8313: the shelf is CC0/public-domain only — with ONE named exception
// (#11783, Jon 2026-12-26): NVIDIA's USDCraft-10K dataset is Apache-2.0 and
// may ship. The exception is BY NAME: an Apache-2.0 entry whose source does
// not name USDCraft-10K fails here — an Apache model from any other source is
// a build error, not a silent pass.
const CC0 = /CC0|public domain|publicdomain/i
const USDCRAFT = /USDCraft-10K/i
const ids = new Set()
const BY_GLB = {}

// structural glTF validator (no skins/anims path, so Node-safe)
function validateGlb(path) {
    const buf = readFileSync(path)
    if (buf.length < 20 || buf.readUInt32LE(0) !== 0x46546c67) return 'bad magic'
    if (buf.readUInt32LE(4) !== 2) return 'glTF version != 2'
    if (buf.readUInt32LE(8) !== buf.length) return `length ${buf.readUInt32LE(8)} != ${buf.length}`
    if (buf.readUInt32LE(12 + 4) !== 0x4e4f534a) return 'first chunk not JSON'
    const jsonLen = buf.readUInt32LE(12)
    let json
    try { json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8')) } catch { return 'JSON chunk unreadable' }
    if (!json.meshes || !json.meshes.length) return 'no meshes'
    if (!json.accessors || !json.bufferViews || !json.buffers) return 'no accessors/bufferViews/buffers'
    if (json.buffers[0].byteLength > buf.length) return 'buffer byteLength exceeds file'
    // #8734 law: no shelf GLB may REQUIRE Draco — every consumer on the shelf
    // (GrindCity street props, SSX characters, Comet vehicles) uses a plain
    // GLTFLoader with no DRACOLoader, so a required KHR_draco_mesh_compression
    // turns the whole prop into a silent code-drawn fallback.
    if ((json.extensionsRequired || []).includes('KHR_draco_mesh_compression')) {
        return 'requires KHR_draco_mesh_compression — no shelf loader provides a DRACOLoader (#8734)'
    }
    const prim = json.meshes[0].primitives[0]
    if (prim.attributes.POSITION === undefined) return 'no POSITION'
    // Draco-compressed geometry lives in the primitive's extension stream,
    // not in per-attribute bufferViews; accessors still carry min/max.
    const draco = prim.extensions && prim.extensions.KHR_draco_mesh_compression
    for (const name of ['POSITION', 'NORMAL']) {
        const idx = prim.attributes[name]
        if (idx === undefined) continue
        const a = json.accessors[idx]
        if (draco) continue
        const bv = json.bufferViews[a.bufferView]
        const comp = a.componentType === 5126 ? 4 : 0
        if (!comp) return `${name} not float`
        const need = a.count * 3 * comp
        if (bv.byteOffset + bv.byteLength > json.buffers[0].byteLength) return `${name} bufferView out of range`
        if (bv.byteLength < need) return `${name} accessor needs ${need}, view ${bv.byteLength}`
    }
    const p = json.accessors[prim.attributes.POSITION]
    if (!Array.isArray(p.min) || !p.min.every(Number.isFinite)) return 'POSITION min not finite'
    if (!Array.isArray(p.max) || !p.max.every(Number.isFinite)) return 'POSITION max not finite'
    return null
}

for (const e of shelf.entries) {
    for (const k of ['id', 'name', 'category', 'pack', 'author', 'license', 'source', 'path', 'format', 'sizeBytes', 'triangles']) {
        if (e[k] === undefined || e[k] === null) { bad(`entry ${e.id || '?'} missing field "${k}"`); }
    }
    // provenance: every shelf entry names WHERE its model came from (#8313) —
    // either an https URL (pulled from a library index source) or a `forge:`
    // pointer to the in-repo build script / README that authored it. A forge
    // pointer must reference a path that actually exists in this repo.
    if (e.source !== undefined) {
        const src = String(e.source)
        if (/^https:\/\//.test(src)) { /* library pull — fine */ }
        else if (/^forge:/.test(src)) {
            const refs = src.match(/(?:scripts|public|docs|src)\/[\w./-]+\.(?:mjs|js|jsx|md|json)/g) || []
            if (!refs.length) bad(`entry ${e.id}: forge source "${src}" names no repo path`)
            for (const r of refs) if (!existsSync(join(ROOT, r))) bad(`entry ${e.id}: forge source points at missing ${r}`)
        } else bad(`entry ${e.id}: source "${src}" is neither an https URL nor a forge: pointer`)
    }
    if (ids.has(e.id)) bad(`duplicate id "${e.id}"`)
    ids.add(e.id)
    const apache = /Apache-2\.0/i.test(e.license)
    check(CC0.test(e.license) || (apache && USDCRAFT.test(e.source || '')),
        `${e.id}: license "${e.license}" (CC0, or Apache-2.0 naming USDCraft-10K — the #11783 exception)`)
    if (apache && !USDCRAFT.test(e.source || '')) bad(`${e.id}: Apache-2.0 from a source that is not USDCraft-10K — the #11783 exception is by name`)
    const diskPath = join(ROOT, 'public', e.path)
    BY_GLB[e.id] = diskPath
    if (!existsSync(diskPath)) { bad(`${e.id}: path missing on disk (${e.path})`); continue }
    const err = validateGlb(diskPath)
    if (err) bad(`${e.id}: ${err}`)
    else ok(`${e.id}: valid glb (${e.triangles} tris, ${Math.round(e.sizeBytes / 1024)} KB)`)
    if (e.sizeBytes && readFileSync(diskPath).length !== e.sizeBytes) bad(`${e.id}: sizeBytes ${e.sizeBytes} != file ${readFileSync(diskPath).length}`)
    // lean budgets
    if (e.category === 'scenery') {
        check(e.sizeBytes <= 40 * 1024, `${e.id}: ≤40 KB (${Math.round(e.sizeBytes / 1024)} KB)`)
        check(e.triangles <= 400, `${e.id}: ≤400 tris (${e.triangles})`)
    }
}

// models sit on the ground (origin on ground, +Y up): scenery min.y ≈ 0.
for (const e of shelf.entries.filter((x) => x.category === 'scenery')) {
    const buf = readFileSync(BY_GLB[e.id])
    const jsonLen = buf.readUInt32LE(12)
    const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'))
    const min = json.accessors[json.meshes[0].primitives[0].attributes.POSITION].min
    check(min[1] > -0.05, `${e.id}: sits on ground (min.y ${min[1].toFixed(2)})`)
}

// provenance files preserved on the moved models.
check(existsSync(join(MODELS, 'characters/LICENSE.txt')), 'characters/LICENSE.txt (KayKit provenance) present')
check(existsSync(join(MODELS, 'vehicles/README.md')), 'vehicles/README.md (buggy provenance) present')
// #11783: the Apache-2.0 license text lives beside the models it covers.
if (shelf.entries.some((e) => /Apache-2\.0/i.test(e.license))) {
    check(existsSync(join(MODELS, 'props/USDCraft-10K-LICENSE.txt')), 'props/USDCraft-10K-LICENSE.txt (Apache-2.0 text, #11783) present')
}

// consumer loader wiring — the two existing games must resolve to real files.
const ssx = readFileSync(join(ROOT, 'src/games/SSX/art.js'), 'utf8')
check(/models\/characters\/\$\{file\}\.glb/.test(ssx) && existsSync(join(MODELS, 'characters/rogue.glb')), 'SSX art.js loads models/characters/rogue.glb')
const comet = readFileSync(join(ROOT, 'src/games/CometDriftHD/scene.js'), 'utf8')
check(/models\/vehicles\/dune_buggy\.glb/.test(comet) && existsSync(join(MODELS, 'vehicles/dune_buggy.glb')), 'Comet scene.js loads models/vehicles/dune_buggy.glb')
check(existsSync(join(ROOT, 'src/utils/modelShelf.js')), 'src/utils/modelShelf.js loader helper present')

// ---- 3. Usable: the ids #638 (mountain) and #639 (trackside) declared.
const REQUIRED = {
    '#638 SSX mountain': ['tree_oak', 'tree_pine', 'rock', 'boulder', 'fence', 'flag', 'rock_snow', 'boulder_snow', 'tree_pine_snow', 'snowbank'],
    '#639 Comet trackside': ['grandstand', 'barrier', 'marshal_post', 'pit_building', 'billboard', 'cone', 'sign', 'tree_oak', 'tree_pine', 'rock', 'tire_wall', 'hill'],
}
for (const [label, want] of Object.entries(REQUIRED)) {
    const missing = want.filter((id) => !ids.has(id))
    check(missing.length === 0, `${label}: ${want.length} deps present${missing.length ? ' — missing ' + missing.join(',') : ''}`)
}

// Proportions vs references in metres: human ~1.75 m, buggy ~3.4 m wide /
// 1.4 m tall (#657). The new kit pieces must read at believable scale.
const PROPORTIONS = {
    tire_wall: { w: [1.8, 2.6], h: [1.2, 1.6] },
    hill: { w: [5.5, 8.5], h: [3.0, 5.5], d: [4.0, 7.0] },
    rock_snow: { h: [0.5, 1.0] },
    boulder_snow: { h: [1.2, 1.8], w: [1.2, 1.6] },
    tree_pine_snow: { h: [2.6, 3.2] },
    snowbank: { h: [0.3, 0.8], w: [1.8, 3.0] },
}
for (const [id, dims] of Object.entries(PROPORTIONS)) {
    const e = shelf.entries.find((x) => x.id === id)
    if (!e || !e.meters) { check(false, `${id}: proportions — entry/meters missing`); continue }
    for (const [k, [lo, hi]] of Object.entries(dims))
        check(e.meters[k] >= lo && e.meters[k] <= hi, `${id}: ${k}=${e.meters[k]} m within ${lo}–${hi} (vs 1.75 m human)`)
}

// ---- 4. Grounded shading: every scenery model must carry a vertical colour
// gradient (lower faces darker than upper faces) so props don't read flat under
// the games' lighting (#657). Reads COLOR_0 straight from each GLB.
function vertBands(path) {
    const buf = readFileSync(path)
    const jsonLen = buf.readUInt32LE(12)
    const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'))
    const prim = json.meshes[0].primitives[0]
    const pa = json.accessors[prim.attributes.POSITION]
    const ca = json.accessors[prim.attributes.COLOR_0]
    const binStart = 20 + jsonLen + 8
    const pOff = buf.byteOffset + binStart + json.bufferViews[pa.bufferView].byteOffset
    const cOff = buf.byteOffset + binStart + json.bufferViews[ca.bufferView].byteOffset
    const pos = new Float32Array(buf.buffer, pOff, pa.count * 3)
    const col = new Float32Array(buf.buffer, cOff, ca.count * 3)
    let minY = Infinity, maxY = -Infinity
    for (let i = 0; i < pa.count; i++) { const y = pos[i * 3 + 1]; if (y < minY) minY = y; if (y > maxY) maxY = y }
    const span = (maxY - minY) || 1
    let lo = 0, loN = 0, hi = 0, hiN = 0
    for (let i = 0; i < pa.count; i++) {
        const lum = 0.2126 * col[i * 3] + 0.7152 * col[i * 3 + 1] + 0.0722 * col[i * 3 + 2]
        const t = (pos[i * 3 + 1] - minY) / span
        if (t <= 1 / 3) { lo += lum; loN++ } else if (t >= 2 / 3) { hi += lum; hiN++ }
    }
    if (!loN || !hiN) return null
    return { lower: lo / loN, upper: hi / hiN }
}
for (const e of shelf.entries.filter((x) => x.category === 'scenery')) {
    const b = vertBands(BY_GLB[e.id])
    if (!b) { check(false, `${e.id}: shading — bands unreadable`); continue }
    check(b.lower < b.upper - 0.004, `${e.id}: grounded shading (lower ${b.lower.toFixed(3)} < upper ${b.upper.toFixed(3)})`)
}

// ---- 5. Index niceties: scenery entries carry colorways, and every declared
// variant references a sibling id that actually ships in the kit (#657).
const sceneryWithColorways = shelf.entries.filter((x) => x.category === 'scenery')
check(sceneryWithColorways.every((e) => Array.isArray(e.colorways) && e.colorways.length >= 1), 'every scenery entry declares colorways')
for (const e of sceneryWithColorways) {
    const missingVar = (e.variants || []).filter((v) => !ids.has(v))
    check(missingVar.length === 0, `${e.id}: variants resolve${missingVar.length ? ' — missing ' + missingVar.join(',') : ''}`)
}
check(shelf.entries.some((e) => (e.variants || []).length && (e.colorways || []).includes('snow')), 'snow colour family wired (base → *_snow sibling)')

// ---- 6. Facing law (#901): every model has a KNOWN forward, and the ones with
// a real front provably face +Z. The shelf declares the convention (forward +Z,
// up +Y); each entry declares a facing; vertex-coloured kit pieces have it
// re-derived from their GLB geometry and must agree (index honesty); nothing may
// face -Z (a front facing backwards is a build error).
const FACING_OK = new Set(['radial', '+z', '-z', 'rigged'])
check(typeof shelf.facing === 'string' && /\+Z/i.test(shelf.facing) && /\+Y/i.test(shelf.facing),
    `shelf declares the facing law: "${shelf.facing || '(none)'}"`)
const VALID_FACING = ['radial', '+z', 'rigged'] // '-z' is never a legal DECLARED value
for (const e of shelf.entries) {
    if (!VALID_FACING.includes(e.facing)) bad(`${e.id}: facing "${e.facing}" not in ${VALID_FACING.join('/')}`)
}
check(shelf.entries.every((e) => VALID_FACING.includes(e.facing)),
    `every entry declares a legal facing (${shelf.entries.length} entries)`)

let derivedMismatch = 0, backward = 0, verified = 0
for (const e of shelf.entries.filter((x) => BY_GLB[x.id] && existsSync(BY_GLB[x.id]))) {
    if (e.facingVerified === false) continue // rigged/textured: facing lives in the pose, not geometry
    const d = deriveFacing(BY_GLB[e.id])
    verified++
    if (d.facing !== e.facing) { derivedMismatch++; bad(`${e.id}: declared "${e.facing}" but geometry derives "${d.facing}"`) }
    if (d.facing === '-z') { backward++; bad(`${e.id}: front faces -Z (must be +Z)`) }
}
check(derivedMismatch === 0, `${verified} vertex-coloured models: index facing matches geometry (honest index)`)
check(backward === 0, `${verified} vertex-coloured models: none faces backwards (-Z forbidden)`)

const fronted = shelf.entries.filter((e) => e.facing === '+z')
check(fronted.length >= 5, `${fronted.length} fronted (+Z) models ship (≥ 5 — buildings/vehicles face their front)`)
check(shelf.entries.some((e) => e.facing === 'radial'), 'radial (no-front) models classified')
check(shelf.entries.some((e) => e.facing === 'rigged'), 'rigged characters tagged facing=rigged')
for (const id of ['cottage', 'watchtower', 'windmill']) {
    const e = shelf.entries.find((x) => x.id === id)
    check(e && e.facing === '+z' && e.facingVerified !== false, `${id}: fronted building with a geometry-proven +Z front`)
}
// A radial prop must NOT secretly carry a one-sided dark front (else its label lies).
for (const e of shelf.entries.filter((x) => x.facing === 'radial' && x.facingVerified !== false && BY_GLB[x.id])) {
    const d = deriveFacing(BY_GLB[e.id])
    check(d.facing === 'radial', `${e.id}: radial claim honest (geometry radial)`)
}

// index is internally consistent with the files on disk.
for (const cat of ['characters', 'vehicles', 'scenery', 'props']) {
    const onDisk = existsSync(join(MODELS, cat)) ? readdirSync(join(MODELS, cat)).filter((f) => f.endsWith('.glb')).length : 0
    const inIndex = shelf.entries.filter((e) => e.category === cat).length
    check(onDisk === inIndex, `${cat}/: ${inIndex} indexed == ${onDisk} on disk`)
}

// totals match.
const tBytes = shelf.entries.reduce((a, e) => a + e.sizeBytes, 0)
check(shelf.totals && Math.abs(shelf.totals.bytes - tBytes) < 8, `totals.bytes matches (${tBytes})`)
// Budget ratcheted 2.5 → 2.6 MB on 2026-12-18 (#8734): the cap was set at shelf
// birth (2026-10-20, #656) and the shelf had grown to 99.8% of it through sanctioned
// library pulls; the fire_hydrant de-draco re-export (uncompressed geometry — the
// Draco form was never parseable by the plain-GLTFLoader street loader, #8734) adds
// 6424 B, landing 0.04% over the old cap. Fidelity over threshold: the shared 512²
// citybits atlas is not downscaled to squeeze under a two-month-old number.
// Budget ratcheted 2.6 → 2.8 MB on 2026-12-23 (#10512): the GRIND CITY surrounds
// slice pulls seven KayKit City Builder Bits props (streetlight, trafficlight_A,
// three parked cars, dumpster, bush_city — 265,496 B, shared 512² citybits atlas,
// no Draco) onto the ring-road margins; the shelf sat at 96.5% of the old cap
// before the pull. Fidelity over threshold, same law as #8734: the props are the
// slice's point. 98.4% used after — the NEXT pull triggers a review, not a
// silent second ratchet.
// Budget ratcheted 2.8 → 4.25 MB on 2026-12-26 (#11783): the USDCraft-10K street
// set (18 props — skateboard, hydrants, street lamp, park benches, bike rack,
// mailbox, cone, two traffic lights, jersey barrier, bollard, trash bin, parking
// meter, bus stop sign, two slides — 1,326,972 B, decimated ≤3000 tris each,
// no Draco) is the slice's point, Jon-approved Apache-2.0 exception and all;
// the shelf sat at 98.4% of the old cap before the pull. Fidelity over
// threshold, same law as #8734/#10512. 94.6% used after — the NEXT pull triggers
// a review, not a silent third ratchet.
check(tBytes < 4.25 * 1024 * 1024, `shelf ≤ 4.25 MB (${(tBytes / 1024).toFixed(0)} KB)`)

// ---- 7. Surfaces (#12128): every plate under public/models/textures/ is a
// library pull, and a pull records its provenance beside the maps. The shelf's
// law is CC0/public-domain only, so a surface with no recorded licence — or a
// recorded licence that is not CC0/public domain — fails here, exactly as a
// non-CC0 GLB fails in section 2. asphalt_02 sets the shape: a README
// "Provenance:" block carrying a source URL and the licence verified at source.
const TEXTURES = join(MODELS, 'textures')
const plates = existsSync(TEXTURES)
    ? readdirSync(TEXTURES, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
    : []
check(plates.length >= 1, `${plates.length} surface plate(s) on the shelf`)
for (const plate of plates) {
    const readme = join(TEXTURES, plate, 'README.md')
    if (!existsSync(readme)) { bad(`${plate}: no README.md — a surface with no recorded licence`); continue }
    const txt = readFileSync(readme, 'utf8')
    check(/source:\s*<?https?:\/\/[^\s>]+>?/i.test(txt), `${plate}: README records its source URL`)
    check(CC0.test(txt), `${plate}: recorded licence is CC0 / public domain`)
}

// Byte ratchet (#12128): the set is phone-compressed — colour 512² JPEG q85,
// normal and roughness 512² WebP — and the surface directory is capped at what
// the set needs, never above it. asphalt_02/concrete_floor_02 predate the rule
// (lossless PNG normals, ~630 KB each); recompressing them is a GRIND CITY asset
// change outside #12128's scope, so they are grandfathered by name. The GLB shelf
// cap (4.25 MB) does NOT move: textures are not shelf entries, so grindcheck's
// copy of that ratchet stays in sync untouched — #11842's divergence trap needs a
// moved number to bite, and none moved here.
const GRANNY = new Set(['asphalt_02', 'concrete_floor_02'])
const plateBytes = (p) => readdirSync(join(TEXTURES, p)).reduce((a, f) => a + statSync(join(TEXTURES, p, f)).size, 0)
let texBytes = 0
for (const plate of plates) {
    const b = plateBytes(plate)
    texBytes += b
    check(GRANNY.has(plate) || b <= 256 * 1024, `${plate}: ≤256 KB compressed (${(b / 1024).toFixed(0)} KB)`)
}
check(texBytes < 3.75 * 1024 * 1024, `textures/ ≤3.75 MB (${(texBytes / 1024 / 1024).toFixed(2)} MB)`)

console.log(`\nshelfcheck: ${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
