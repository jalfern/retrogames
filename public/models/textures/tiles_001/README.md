# textures/tiles_001 — a ambientCG plate, real PBR maps (#12128)

One of the 15-surface set #12128 adds for GRIND CITY's parks first and any
3D game after that. Category: ceramic tile (floor). Square ceramic floor tiles with grout — the floor ceramic slot.

| map | file | what it is |
|---|---|---|
| baseColor | `tiles_001_color.jpg` | the source plate resized to 512² (JPEG q85) |
| normal | `tiles_001_normal.webp` | the source OpenGL normal map resized to 512² (WebP lossy q88) |
| roughness | `tiles_001_rough.webp` | the source roughness map resized to 512² (WebP lossy q90) |

Normal and roughness are WebP, not the lossless PNGs of `asphalt_02`: #12128's
size rule — a 512² lossless normal PNG runs ~630 KB, phone-hostile; WebP keeps
the set near 117 KB a plate. These are the source's own maps, not texturize.py
Sobel approximations, so the relief is authored rather than derived.

Provenance:

- source: https://ambientcg.com/view?id=Tiles001 — CC0 / public domain, verified at source on the view page 2027-01-02
- pulled files: Tiles001_1K-JPG_Color.jpg, Tiles001_1K-JPG_NormalGL.jpg, Tiles001_1K-JPG_Roughness.jpg (md5 color `638c93b24eb14a6df46aa5506a8aab06`, normal `3f4b19a16c9dbba8dd4401a0da91160a`, rough `9f685a01d054a730d28b45b729dda8f6`)
- recipe: `magick <map> -resize 512x512!` + `cwebp -q 88`/`-q 90` (lane-side pull, 2027-01-02)
- 4x4 tile review: slot-c contact sheet 2027-01-02; no obvious repeat
- pulled: 2027-01-02
