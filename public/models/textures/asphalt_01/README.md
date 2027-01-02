# textures/asphalt_01 — a Poly Haven plate, real PBR maps (#12128)

One of the 15-surface set #12128 adds for GRIND CITY's parks first and any
3D game after that. Category: second asphalt. A second asphalt distinct from the shelf’s asphalt_02: cooler, finer aggregate.

| map | file | what it is |
|---|---|---|
| baseColor | `asphalt_01_color.jpg` | the source plate resized to 512² (JPEG q85) |
| normal | `asphalt_01_normal.webp` | the source OpenGL normal map resized to 512² (WebP lossy q88) |
| roughness | `asphalt_01_rough.webp` | the source roughness map resized to 512² (WebP lossy q90) |

Normal and roughness are WebP, not the lossless PNGs of `asphalt_02`: #12128's
size rule — a 512² lossless normal PNG runs ~630 KB, phone-hostile; WebP keeps
the set near 117 KB a plate. These are the source's own maps, not texturize.py
Sobel approximations, so the relief is authored rather than derived.

Provenance:

- source: https://polyhaven.com/a/asphalt_01 — CC0-1.0, verified at source on the asset page 2027-01-02
- pulled files: asphalt_01_diff_1k.jpg, asphalt_01_nor_gl_1k.png, asphalt_01_rough_1k.png (md5 color `43c88946c38109d77a24456686a376f9`, normal `92073fccc4695561000d59383028851e`, rough `8cc6644ba5ff6bf710cfb322a643f24a`)
- recipe: `magick <map> -resize 512x512!` + `cwebp -q 88`/`-q 90` (lane-side pull, 2027-01-02)
- 4x4 tile review: slot-c contact sheet 2027-01-02; no obvious repeat
- pulled: 2027-01-02
