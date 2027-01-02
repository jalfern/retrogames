# textures/metal_0081 — a TextureCan plate, real PBR maps (#12128)

One of the 15-surface set #12128 adds for GRIND CITY's parks first and any
3D game after that. Category: bare metal. Scratched, dented bare steel plate with rust bloom — the bare/rusted metal slot.

| map | file | what it is |
|---|---|---|
| baseColor | `metal_0081_color.jpg` | the source plate resized to 512² (JPEG q85) |
| normal | `metal_0081_normal.webp` | the source OpenGL normal map resized to 512² (WebP lossy q88) |
| roughness | `metal_0081_rough.webp` | the source roughness map resized to 512² (WebP lossy q90) |

Normal and roughness are WebP, not the lossless PNGs of `asphalt_02`: #12128's
size rule — a 512² lossless normal PNG runs ~630 KB, phone-hostile; WebP keeps
the set near 117 KB a plate. These are the source's own maps, not texturize.py
Sobel approximations, so the relief is authored rather than derived.

Provenance:

- source: https://www.texturecan.com/details/635/ — CC0-1.0, verified at source on the detail page 2027-01-02 (site-wide terms: texturecan.com/terms/)
- pulled files: metal_0081_color_1k.jpg, metal_0081_normal_opengl_1k.png, metal_0081_roughness_1k.jpg (md5 color `ad611e01cf4e24213d437bbe534c94ce`, normal `a8eb74b081403421d47cad5206afb7c3`, rough `eb916c1d39bb9523ff3d22e1564f1776`)
- recipe: `magick <map> -resize 512x512!` + `cwebp -q 88`/`-q 90` (lane-side pull, 2027-01-02)
- 4x4 tile review: slot-c contact sheet 2027-01-02; no obvious repeat
- pulled: 2027-01-02
