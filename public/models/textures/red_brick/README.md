# textures/red_brick — a Poly Haven plate, real PBR maps (#12128)

One of the 15-surface set #12128 adds for GRIND CITY's parks first and any
3D game after that. Category: brick. Classic red brick wall with mortar joints — the park’s brick slot.

| map | file | what it is |
|---|---|---|
| baseColor | `red_brick_color.jpg` | the source plate resized to 512² (JPEG q85) |
| normal | `red_brick_normal.webp` | the source OpenGL normal map resized to 512² (WebP lossy q88) |
| roughness | `red_brick_rough.webp` | the source roughness map resized to 512² (WebP lossy q90) |

Normal and roughness are WebP, not the lossless PNGs of `asphalt_02`: #12128's
size rule — a 512² lossless normal PNG runs ~630 KB, phone-hostile; WebP keeps
the set near 117 KB a plate. These are the source's own maps, not texturize.py
Sobel approximations, so the relief is authored rather than derived.

Provenance:

- source: https://polyhaven.com/a/red_brick — CC0-1.0, verified at source on the asset page 2027-01-02
- pulled files: red_brick_diff_1k.jpg, red_brick_nor_gl_1k.png, red_brick_rough_1k.png (md5 color `269e69449755abd1ede473e634b670e7`, normal `f3f92057f5af1b90d747dd01717740ab`, rough `a86ad40678c6173197e7af89d5fa6bf9`)
- recipe: `magick <map> -resize 512x512!` + `cwebp -q 88`/`-q 90` (lane-side pull, 2027-01-02)
- 4x4 tile review: slot-c contact sheet 2027-01-02; no obvious repeat
- pulled: 2027-01-02
