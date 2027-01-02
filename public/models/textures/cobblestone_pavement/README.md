# textures/cobblestone_pavement — a Poly Haven plate, real PBR maps (#12128)

One of the 15-surface set #12128 adds for GRIND CITY's parks first and any
3D game after that. Category: paving stones. Grey cobblestone paving — the paving-stones slot.

| map | file | what it is |
|---|---|---|
| baseColor | `cobblestone_pavement_color.jpg` | the source plate resized to 512² (JPEG q85) |
| normal | `cobblestone_pavement_normal.webp` | the source OpenGL normal map resized to 512² (WebP lossy q88) |
| roughness | `cobblestone_pavement_rough.webp` | the source roughness map resized to 512² (WebP lossy q90) |

Normal and roughness are WebP, not the lossless PNGs of `asphalt_02`: #12128's
size rule — a 512² lossless normal PNG runs ~630 KB, phone-hostile; WebP keeps
the set near 117 KB a plate. These are the source's own maps, not texturize.py
Sobel approximations, so the relief is authored rather than derived.

Provenance:

- source: https://polyhaven.com/a/cobblestone_pavement — CC0-1.0, verified at source on the asset page 2027-01-02
- pulled files: cobblestone_pavement_diff_1k.jpg, cobblestone_pavement_nor_gl_1k.png, cobblestone_pavement_rough_1k.png (md5 color `a1b10c497b682a04084316527efb497d`, normal `61fcf95ed890c917877607e7172a13e3`, rough `53f7e0247d84a4fdc6347159b3752487`)
- recipe: `magick <map> -resize 512x512!` + `cwebp -q 88`/`-q 90` (lane-side pull, 2027-01-02)
- 4x4 tile review: slot-c contact sheet 2027-01-02; no obvious repeat
- pulled: 2027-01-02
