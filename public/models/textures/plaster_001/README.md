# textures/plaster_001 — a ambientCG plate, real PBR maps (#12128)

One of the 15-surface set #12128 adds for GRIND CITY's parks first and any
3D game after that. Category: plaster. White plaster wall, clean tiling — the plaster slot.

| map | file | what it is |
|---|---|---|
| baseColor | `plaster_001_color.jpg` | the source plate resized to 512² (JPEG q85) |
| normal | `plaster_001_normal.webp` | the source OpenGL normal map resized to 512² (WebP lossy q88) |
| roughness | `plaster_001_rough.webp` | the source roughness map resized to 512² (WebP lossy q90) |

Normal and roughness are WebP, not the lossless PNGs of `asphalt_02`: #12128's
size rule — a 512² lossless normal PNG runs ~630 KB, phone-hostile; WebP keeps
the set near 117 KB a plate. These are the source's own maps, not texturize.py
Sobel approximations, so the relief is authored rather than derived.

Provenance:

- source: https://ambientcg.com/view?id=Plaster001 — CC0 / public domain, verified at source on the view page 2027-01-02
- pulled files: Plaster001_1K-JPG_Color.jpg, Plaster001_1K-JPG_NormalGL.jpg, Plaster001_1K-JPG_Roughness.jpg (md5 color `33fb82bd68d8a016bf84f9522c5fe92e`, normal `b80a86121092320a7a41ebe5bbef4c70`, rough `434fbf8026873c3e0d79ea3f43ecb64a`)
- recipe: `magick <map> -resize 512x512!` + `cwebp -q 88`/`-q 90` (lane-side pull, 2027-01-02)
- 4x4 tile review: slot-c contact sheet 2027-01-02; no obvious repeat
- pulled: 2027-01-02
