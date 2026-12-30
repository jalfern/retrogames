# textures/concrete_floor_02 — a Poly Haven plate through texturize.py (#12129 version B)

The colour+normal set for GRIND CITY's ground, version B of the
#12129 concrete triptych (A painted tile / B real plate / C procedural shader).
Same pipeline and budgets as `textures/asphalt_02/` (#8313 Stage 2).

| map | file | what it is |
|---|---|---|
| baseColor | `concrete_floor_02_color.jpg` | the source plate resized to 512² (JPEG q85) |
| normal | `concrete_floor_02_normal.png` | approximate tangent-space normal, Sobel gradient of luminance-as-height (strength 2.0) |

Normal stays PNG (lossless) by pipeline design; only the colour map takes
`--jpg`. The texturize run also produced a roughness map, but `loadConcretePlate`
fetches only colour+normal, so it was deleted — the roughness slider on version B's
material is left at the painted tile's value.

Provenance:

- source: <https://polyhaven.com/a/concrete_floor_02> — CC0-1.0, verified at source 2026-12-30
- pulled file: `concrete_floor_02_diff_1k.jpg` (1024², md5 `1cfee53d2f82fa59726ab7ae6a2e8c09`, matches the Poly Haven API listing)
- recipe: `scripts/blender.sh texturize.py -- --in concrete_floor_02.jpg --outdir public/models/textures/concrete_floor_02/ --size 512 --normal --roughness --jpg`
- pulled: 2026-12-30

Why this plate: the #12129 ground is sun-baked poured concrete with weather
stains; of the CC0 candidates read on 2026-12-30 (`concrete_pavement_03` is a
brown checkerboard of paver tiles — wrong read for a plaza), `concrete_floor_02`
is the mottled poured slab with scratches and damp blooms the park already
paints by hand in version A.