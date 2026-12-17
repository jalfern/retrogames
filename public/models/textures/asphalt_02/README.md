# textures/asphalt_02 — a Poly Haven plate through texturize.py (#8313 Stage 2)

The texture half of the library pipeline: a free-library plate in, budget-ready
game texture maps out. Not a shelf entry — the shelf indexes GLBs only; these
maps are starting points for stylised use and must be checked in the target
renderer before anything trusts them.

| map | file | what it is |
|---|---|---|
| baseColor | `asphalt_02_color.jpg` | the source plate resized to 512² (JPEG q85) |
| normal | `asphalt_02_normal.png` | approximate tangent-space normal, Sobel gradient of luminance-as-height (strength 2.0) |
| roughness | `asphalt_02_rough.png` | approximate roughness, inverted luminance, mid-grey biased |

Normal/rough stay PNG (lossless) by pipeline design; only the colour map takes
`--jpg`.

Provenance:

- source: <https://polyhaven.com/a/asphalt_02> — CC0-1.0, verified at source 2026-12-17
- pulled file: `asphalt_02_diff_1k.jpg` (1024², md5 `fa19772d4817754c3efab708c651f5a8`, matches the Poly Haven API listing)
- recipe: `scripts/blender.sh texturize.py -- --in asphalt_02.jpg --outdir public/models/textures/asphalt_02/ --size 512 --normal --roughness --jpg`
- pulled: 2026-12-17