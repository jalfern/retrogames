# textures/mossy_cobblestone — a Poly Haven plate, real PBR maps (#12128)

One of the 15-surface set #12128 adds for GRIND CITY's parks first and any
3D game after that. Category: mossy paving. Cobblestone with moss growth — the moss/grass paving slot.

| map | file | what it is |
|---|---|---|
| baseColor | `mossy_cobblestone_color.jpg` | the source plate resized to 512² (JPEG q85) |
| normal | `mossy_cobblestone_normal.webp` | the source OpenGL normal map resized to 512² (WebP lossy q88) |
| roughness | `mossy_cobblestone_rough.webp` | the source roughness map resized to 512² (WebP lossy q90) |

Normal and roughness are WebP, not the lossless PNGs of `asphalt_02`: #12128's
size rule — a 512² lossless normal PNG runs ~630 KB, phone-hostile; WebP keeps
the set near 117 KB a plate. These are the source's own maps, not texturize.py
Sobel approximations, so the relief is authored rather than derived.

Provenance:

- source: https://polyhaven.com/a/mossy_cobblestone — CC0-1.0, verified at source on the asset page 2027-01-02
- pulled files: mossy_cobblestone_diff_1k.jpg, mossy_cobblestone_nor_gl_1k.png, mossy_cobblestone_rough_1k.png (md5 color `e400e051cac040e67d759dbd9a51ca3d`, normal `abfb716da36800307d70e669d6f458cf`, rough `74969620068f15e770ecb6a818dd7ce4`)
- recipe: `magick <map> -resize 512x512!` + `cwebp -q 88`/`-q 90` (lane-side pull, 2027-01-02)
- 4x4 tile review: slot-c contact sheet 2027-01-02; no obvious repeat
- pulled: 2027-01-02
