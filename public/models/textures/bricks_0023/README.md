# textures/bricks_0023 — a TextureCan plate, real PBR maps (#12128)

One of the 15-surface set #12128 adds for GRIND CITY's parks first and any
3D game after that. Category: brick floor. Parquet brick floor — a floor brick distinct from the wall brick.

| map | file | what it is |
|---|---|---|
| baseColor | `bricks_0023_color.jpg` | the source plate resized to 512² (JPEG q85) |
| normal | `bricks_0023_normal.webp` | the source OpenGL normal map resized to 512² (WebP lossy q88) |
| roughness | `bricks_0023_rough.webp` | the source roughness map resized to 512² (WebP lossy q90) |

Normal and roughness are WebP, not the lossless PNGs of `asphalt_02`: #12128's
size rule — a 512² lossless normal PNG runs ~630 KB, phone-hostile; WebP keeps
the set near 117 KB a plate. These are the source's own maps, not texturize.py
Sobel approximations, so the relief is authored rather than derived.

Provenance:

- source: https://www.texturecan.com/details/583/ — CC0-1.0, verified at source on the detail page 2027-01-02 (site-wide terms: texturecan.com/terms/)
- pulled files: bricks_0023_color_1k.jpg, bricks_0023_normal_opengl_1k.png, bricks_0023_roughness_1k.jpg (md5 color `5e413cd38a08dec1246856f16e88c7b0`, normal `cbe46dc560d4a6066739e777acfdee67`, rough `849177ee3218447d319fba1f3cdc0d27`)
- recipe: `magick <map> -resize 512x512!` + `cwebp -q 88`/`-q 90` (lane-side pull, 2027-01-02)
- 4x4 tile review: slot-c contact sheet 2027-01-02; no obvious repeat
- pulled: 2027-01-02
