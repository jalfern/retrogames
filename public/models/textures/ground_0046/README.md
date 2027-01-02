# textures/ground_0046 — a TextureCan plate, real PBR maps (#12128)

One of the 15-surface set #12128 adds for GRIND CITY's parks first and any
3D game after that. Category: worn concrete. Cracked, spalled worn concrete — deep crack network, tiles without repeat.

| map | file | what it is |
|---|---|---|
| baseColor | `ground_0046_color.jpg` | the source plate resized to 512² (JPEG q85) |
| normal | `ground_0046_normal.webp` | the source OpenGL normal map resized to 512² (WebP lossy q88) |
| roughness | `ground_0046_rough.webp` | the source roughness map resized to 512² (WebP lossy q90) |

Normal and roughness are WebP, not the lossless PNGs of `asphalt_02`: #12128's
size rule — a 512² lossless normal PNG runs ~630 KB, phone-hostile; WebP keeps
the set near 117 KB a plate. These are the source's own maps, not texturize.py
Sobel approximations, so the relief is authored rather than derived.

Provenance:

- source: https://www.texturecan.com/details/652/ — CC0-1.0, verified at source on the detail page 2027-01-02 (site-wide terms: texturecan.com/terms/)
- pulled files: ground_0046_color_1k.jpg, ground_0046_normal_opengl_1k.png, ground_0046_roughness_1k.jpg (md5 color `5f3546100f726954d1aa62088f2fa1d7`, normal `aaa9d2791fa2258d7af7cafe8038ca96`, rough `fa4e4c7d3d19088dd3682f1e232c7cc3`)
- recipe: `magick <map> -resize 512x512!` + `cwebp -q 88`/`-q 90` (lane-side pull, 2027-01-02)
- 4x4 tile review: slot-c contact sheet 2027-01-02; no obvious repeat
- pulled: 2027-01-02
