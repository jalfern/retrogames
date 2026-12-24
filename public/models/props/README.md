# props/ — textured library props (#8313 Stage 2)

Textured PBR props pulled from free-library sources and run through
`scripts/blender.sh` (the pipeline docs/MODELS.md describes). Unlike
`scenery/`, these are NOT vertex-coloured kit pieces: they keep their original
textures, so the scenery budgets (≤40 KB, ≤400 tris, COLOR_0 grounded bands)
do not apply to them — the shelf index still governs their bytes/triangles and
provenance, and both are textured (no COLOR_0), so their `facing` declarations
carry `facingVerified: false` per shelfcheck's textured-model exemption.

| file | source | license | credit | recipe |
|---|---|---|---|---|
| `boom_box.glb` | [Khronos glTF Sample Assets — Models/BoomBox](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/BoomBox) | CC0-1.0 (model files), CC-BY-4.0 (metadata) — see `BoomBox-LICENSE.md` | Microsoft | `optimize_glb.py --ratio 0.25 --texsize 256 --fit 0.25 --ground --webp --draco` |
| `fire_hydrant.glb` | [KayKit: City Builder Bits 1.0 — firehydrant](https://github.com/KayKit-Game-Assets/KayKit-City-Builder-Bits-1.0) | CC0 (custom text, credit optional) — see `LICENSE.txt` | Kay Lousberg | `optimize_glb.py --texsize 512` on the pack's `.gltf` + `.bin` + shared `citybits_texture.png` atlas |
| `streetlight.glb` | [KayKit: City Builder Bits 1.0 — streetlight](https://github.com/KayKit-Game-Assets/KayKit-City-Builder-Bits-1.0) | CC0 (custom text, credit optional) — see `LICENSE.txt` | Kay Lousberg | `optimize_glb.py --texsize 512 --webp` on the pack's `.gltf` + `.bin` + shared atlas |
| `trafficlight_A.glb` | [KayKit: City Builder Bits 1.0 — trafficlight_A](https://github.com/KayKit-Game-Assets/KayKit-City-Builder-Bits-1.0) | CC0 (custom text, credit optional) — see `LICENSE.txt` | Kay Lousberg | `optimize_glb.py --texsize 512 --webp` on the pack's `.gltf` + `.bin` + shared atlas |
| `car_sedan.glb` | [KayKit: City Builder Bits 1.0 — car_sedan](https://github.com/KayKit-Game-Assets/KayKit-City-Builder-Bits-1.0) | CC0 (custom text, credit optional) — see `LICENSE.txt` | Kay Lousberg | `optimize_glb.py --texsize 512 --webp`; root node rebased (GLB JSON edit) so wheels sit on the origin |
| `car_taxi.glb` | [KayKit: City Builder Bits 1.0 — car_taxi](https://github.com/KayKit-Game-Assets/KayKit-City-Builder-Bits-1.0) | CC0 (custom text, credit optional) — see `LICENSE.txt` | Kay Lousberg | `optimize_glb.py --texsize 512 --webp`; root node rebased (GLB JSON edit) so wheels sit on the origin |
| `car_hatchback.glb` | [KayKit: City Builder Bits 1.0 — car_hatchback](https://github.com/KayKit-Game-Assets/KayKit-City-Builder-Bits-1.0) | CC0 (custom text, credit optional) — see `LICENSE.txt` | Kay Lousberg | `optimize_glb.py --texsize 512 --webp`; root node rebased (GLB JSON edit) so wheels sit on the origin |
| `dumpster.glb` | [KayKit: City Builder Bits 1.0 — dumpster](https://github.com/KayKit-Game-Assets/KayKit-City-Builder-Bits-1.0) | CC0 (custom text, credit optional) — see `LICENSE.txt` | Kay Lousberg | `optimize_glb.py --texsize 512 --webp` on the pack's `.gltf` + `.bin` + shared atlas |
| `bush_city.glb` | [KayKit: City Builder Bits 1.0 — bush](https://github.com/KayKit-Game-Assets/KayKit-City-Builder-Bits-1.0) | CC0 (custom text, credit optional) — see `LICENSE.txt` | Kay Lousberg | `optimize_glb.py --texsize 512 --webp` on the pack's `.gltf` + `.bin` + shared atlas |

Pulled 2026-12-17; both licenses re-checked at the source at pull time
(BoomBox via `Models/BoomBox/metadata.json` `legal[]`, KayKit via the repo's
`LICENSE.txt` beside the asset). The seven City Builder Bits street props were
pulled 2026-12-23 (#10512, GRIND CITY surrounds) from the same GitHub repo under
the same `LICENSE.txt`; none uses `--draco` (shelf law #8734/#8739 — the plain-
GLTFLoader street path cannot parse Draco).

Scale notes: the BoomBox source mesh is 0.02 u tall (Khronos' tiny-scale
sample), so it is `--fit 0.25`-fitted to a believable 0.25 m and grounded.
The hydrant keeps KayKit's native pack scale (0.225 m tall) — the same family
as the shelf's KayKit characters (`characters/`), which a game scales in-scene.

Facing proofs: `render.py` frame 0 of `boom_box.glb` shows its PLAY face
(front = +Z, declared); the hydrant has no meaningful front (`radial`).