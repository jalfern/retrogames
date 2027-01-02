# textures/long_white_tiles — a Poly Haven plate, real PBR maps (#12128)

One of the 15-surface set #12128 adds for GRIND CITY's parks first and any
3D game after that. Category: ceramic tile (wall). Off-white ceramic wall-tile grid — the wall ceramic slot.

| map | file | what it is |
|---|---|---|
| baseColor | `long_white_tiles_color.jpg` | the source plate resized to 512² (JPEG q85) |
| normal | `long_white_tiles_normal.webp` | the source OpenGL normal map resized to 512² (WebP lossy q88) |
| roughness | `long_white_tiles_rough.webp` | the source roughness map resized to 512² (WebP lossy q90) |

Normal and roughness are WebP, not the lossless PNGs of `asphalt_02`: #12128's
size rule — a 512² lossless normal PNG runs ~630 KB, phone-hostile; WebP keeps
the set near 117 KB a plate. These are the source's own maps, not texturize.py
Sobel approximations, so the relief is authored rather than derived.

Provenance:

- source: https://polyhaven.com/a/long_white_tiles — CC0-1.0, verified at source on the asset page 2027-01-02
- pulled files: long_white_tiles_diff_1k.jpg, long_white_tiles_nor_gl_1k.png, long_white_tiles_rough_1k.png (md5 color `49f7e4c3a0afd9a8ca3df5ac75747353`, normal `a7fe27bfba929e636d50f168fc0bf78b`, rough `31a94677572b3d03f749b7784f3e4097`)
- recipe: `magick <map> -resize 512x512!` + `cwebp -q 88`/`-q 90` (lane-side pull, 2027-01-02)
- 4x4 tile review: slot-c contact sheet 2027-01-02; no obvious repeat
- pulled: 2027-01-02
