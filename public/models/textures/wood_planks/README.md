# textures/wood_planks — a Poly Haven plate, real PBR maps (#12128)

One of the 15-surface set #12128 adds for GRIND CITY's parks first and any
3D game after that. Category: wood planks. Sawn wood planks with visible seams — the plank slot.

| map | file | what it is |
|---|---|---|
| baseColor | `wood_planks_color.jpg` | the source plate resized to 512² (JPEG q85) |
| normal | `wood_planks_normal.webp` | the source OpenGL normal map resized to 512² (WebP lossy q88) |
| roughness | `wood_planks_rough.webp` | the source roughness map resized to 512² (WebP lossy q90) |

Normal and roughness are WebP, not the lossless PNGs of `asphalt_02`: #12128's
size rule — a 512² lossless normal PNG runs ~630 KB, phone-hostile; WebP keeps
the set near 117 KB a plate. These are the source's own maps, not texturize.py
Sobel approximations, so the relief is authored rather than derived.

Provenance:

- source: https://polyhaven.com/a/wood_planks — CC0-1.0, verified at source on the asset page 2027-01-02
- pulled files: wood_planks_diff_1k.jpg, wood_planks_nor_gl_1k.png, wood_planks_rough_1k.png (md5 color `922505c35c2d0dc6a44da7ac77757134`, normal `5e1006892b116203e732984d0c0a09a4`, rough `1d46baf0758ea215e32d332bf4786ab5`)
- recipe: `magick <map> -resize 512x512!` + `cwebp -q 88`/`-q 90` (lane-side pull, 2027-01-02)
- 4x4 tile review: slot-c contact sheet 2027-01-02; no obvious repeat
- pulled: 2027-01-02
