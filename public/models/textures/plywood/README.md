# textures/plywood — a Poly Haven plate, real PBR maps (#12128)

One of the 15-surface set #12128 adds for GRIND CITY's parks first and any
3D game after that. Category: plywood. Plywood sheet grain — the plywood slot.

| map | file | what it is |
|---|---|---|
| baseColor | `plywood_color.jpg` | the source plate resized to 512² (JPEG q85) |
| normal | `plywood_normal.webp` | the source OpenGL normal map resized to 512² (WebP lossy q88) |
| roughness | `plywood_rough.webp` | the source roughness map resized to 512² (WebP lossy q90) |

Normal and roughness are WebP, not the lossless PNGs of `asphalt_02`: #12128's
size rule — a 512² lossless normal PNG runs ~630 KB, phone-hostile; WebP keeps
the set near 117 KB a plate. These are the source's own maps, not texturize.py
Sobel approximations, so the relief is authored rather than derived.

Provenance:

- source: https://polyhaven.com/a/plywood — CC0-1.0, verified at source on the asset page 2027-01-02
- pulled files: plywood_diff_1k.jpg, plywood_nor_gl_1k.png, plywood_rough_1k.png (md5 color `8032b768029adffbbfb223dd890102de`, normal `6d3ed6894e61733de595a40f68dd1044`, rough `2795dbfd10ecd2377f8fcc091996ebfd`)
- recipe: `magick <map> -resize 512x512!` + `cwebp -q 88`/`-q 90` (lane-side pull, 2027-01-02)
- 4x4 tile review: slot-c contact sheet 2027-01-02; no obvious repeat
- pulled: 2027-01-02
