# textures/painted_metal_shutter — a Poly Haven plate, real PBR maps (#12128)

One of the 15-surface set #12128 adds for GRIND CITY's parks first and any
3D game after that. Category: painted metal. Painted sheet metal (shutter blue-grey); flat paint with rib lines.

| map | file | what it is |
|---|---|---|
| baseColor | `painted_metal_shutter_color.jpg` | the source plate resized to 512² (JPEG q85) |
| normal | `painted_metal_shutter_normal.webp` | the source OpenGL normal map resized to 512² (WebP lossy q88) |
| roughness | `painted_metal_shutter_rough.webp` | the source roughness map resized to 512² (WebP lossy q90) |

Normal and roughness are WebP, not the lossless PNGs of `asphalt_02`: #12128's
size rule — a 512² lossless normal PNG runs ~630 KB, phone-hostile; WebP keeps
the set near 117 KB a plate. These are the source's own maps, not texturize.py
Sobel approximations, so the relief is authored rather than derived.

Provenance:

- source: https://polyhaven.com/a/painted_metal_shutter — CC0-1.0, verified at source on the asset page 2027-01-02
- pulled files: painted_metal_shutter_diff_1k.jpg, painted_metal_shutter_nor_gl_1k.png, painted_metal_shutter_rough_1k.png (md5 color `b2b648a56ca737d51999525e857f499a`, normal `1e67fb99512cdc4763e8b781041b8d85`, rough `0d186a01e6b1b2ce190b4f81e7de8df7`)
- recipe: `magick <map> -resize 512x512!` + `cwebp -q 88`/`-q 90` (lane-side pull, 2027-01-02)
- 4x4 tile review: slot-c contact sheet 2027-01-02; no obvious repeat
- pulled: 2027-01-02
