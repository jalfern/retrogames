# textures/smooth_concrete_floor — a Poly Haven plate, real PBR maps (#12128)

One of the 15-surface set #12128 adds for GRIND CITY's parks first and any
3D game after that. Category: smooth concrete. The smooth poured slab the plaza reads as; soft stain mottle, no seam at 4x4.

| map | file | what it is |
|---|---|---|
| baseColor | `smooth_concrete_floor_color.jpg` | the source plate resized to 512² (JPEG q85) |
| normal | `smooth_concrete_floor_normal.webp` | the source OpenGL normal map resized to 512² (WebP lossy q88) |
| roughness | `smooth_concrete_floor_rough.webp` | the source roughness map resized to 512² (WebP lossy q90) |

Normal and roughness are WebP, not the lossless PNGs of `asphalt_02`: #12128's
size rule — a 512² lossless normal PNG runs ~630 KB, phone-hostile; WebP keeps
the set near 117 KB a plate. These are the source's own maps, not texturize.py
Sobel approximations, so the relief is authored rather than derived.

Provenance:

- source: https://polyhaven.com/a/smooth_concrete_floor — CC0-1.0, verified at source on the asset page 2027-01-02
- pulled files: smooth_concrete_floor_diff_1k.jpg, smooth_concrete_floor_nor_gl_1k.png, smooth_concrete_floor_rough_1k.png (md5 color `321efe0af2d0809ab958b78a008fa116`, normal `da9344e29599ceb9d992232d766e59be`, rough `e739c0368c0af9067c0a62241f3afff0`)
- recipe: `magick <map> -resize 512x512!` + `cwebp -q 88`/`-q 90` (lane-side pull, 2027-01-02)
- 4x4 tile review: slot-c contact sheet 2027-01-02; no obvious repeat
- pulled: 2027-01-02
