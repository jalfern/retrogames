# textures/rusty_metal_02 — a Poly Haven plate, real PBR maps (#12128)

One of the 15-surface set #12128 adds for GRIND CITY's parks first and any
3D game after that. Category: rusted metal. Heavy orange rust over grey steel — the rusted metal slot.

| map | file | what it is |
|---|---|---|
| baseColor | `rusty_metal_02_color.jpg` | the source plate resized to 512² (JPEG q85) |
| normal | `rusty_metal_02_normal.webp` | the source OpenGL normal map resized to 512² (WebP lossy q88) |
| roughness | `rusty_metal_02_rough.webp` | the source roughness map resized to 512² (WebP lossy q90) |

Normal and roughness are WebP, not the lossless PNGs of `asphalt_02`: #12128's
size rule — a 512² lossless normal PNG runs ~630 KB, phone-hostile; WebP keeps
the set near 117 KB a plate. These are the source's own maps, not texturize.py
Sobel approximations, so the relief is authored rather than derived.

Provenance:

- source: https://polyhaven.com/a/rusty_metal_02 — CC0-1.0, verified at source on the asset page 2027-01-02
- pulled files: rusty_metal_02_diff_1k.jpg, rusty_metal_02_nor_gl_1k.png, rusty_metal_02_rough_1k.png (md5 color `476bff9959bc727bd4b83c0a9ac4aeaa`, normal `7f53ebc2a335631f8168a28867d0aa8e`, rough `8e20b2f00b2f457c3c3afaa27c0c2036`)
- recipe: `magick <map> -resize 512x512!` + `cwebp -q 88`/`-q 90` (lane-side pull, 2027-01-02)
- 4x4 tile review: slot-c contact sheet 2027-01-02; no obvious repeat
- pulled: 2027-01-02
