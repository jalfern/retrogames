# texturize.py — the texture-from-image pipeline (#8313): take any image
# (a library plate, a photo, an extracted GLB texture) and produce budget-ready
# game textures.
#
#   scripts/blender.sh texturize.py -- --in plate.png --outdir tex/ \
#       [--size 1024] [--normal] [--roughness] [--jpg] [--quality 85] \
#       [--normal-strength 2.0]
#
# Outputs (per input basename):
#   <stem>_color.png|jpg   resized to --size (max dimension), the baseColor plate
#   <stem>_normal.png      optional approximate tangent-space normal map derived
#                          from luminance-as-height (Sobel gradient) — for
#                          surfaces that need relief without an authored normal
#   <stem>_rough.png       optional approximate roughness map (inverted
#                          luminance, mid-grey biased) — dark areas read rough
# These are STARTING POINTS for stylised/retro work, not photoreal bakes:
# check them in the target renderer before a shelf entry trusts them.
import os
import sys

import bpy
import numpy as np


def parse_argv():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    opts, i = {}, 0
    while i < len(argv):
        a = argv[i]
        if a.startswith("--"):
            if i + 1 < len(argv) and not argv[i + 1].startswith("--"):
                opts[a[2:]] = argv[i + 1]
                i += 2
            else:
                opts[a[2:]] = True
                i += 1
        else:
            i += 1
    return opts


def luminance(a):
    return 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]


def save_array(name, arr, path, fmt):
    h, w = arr.shape[:2]
    im = bpy.data.images.new(name, width=w, height=h, alpha=arr.shape[2] == 4, float_buffer=False)
    im.pixels.foreach_set(np.ascontiguousarray(arr.reshape(-1), dtype=np.float32))
    im.filepath_raw = path
    im.file_format = fmt
    im.save()
    print(f"texturize: wrote {path} ({w}x{h})")


def main():
    o = parse_argv()
    src = o.get("in")
    outdir = o.get("outdir") or "."
    if not src:
        print("texturize: --in is required")
        sys.exit(2)
    os.makedirs(outdir, exist_ok=True)
    size = int(o["size"]) if o.get("size") not in (None, True) else 1024
    strength = float(o["normal-strength"]) if o.get("normal-strength") not in (None, True) else 2.0
    jpg = o.get("jpg") is not None
    quality = int(o["quality"]) if o.get("quality") not in (None, True) else 85
    if jpg:
        iset = bpy.context.scene.render.image_settings
        # Blender 4.4 renamed the JPEG knob: jpeg_quality -> quality
        if hasattr(iset, "quality"):
            iset.quality = quality
        else:
            iset.jpeg_quality = quality

    img = bpy.data.images.load(src)
    w, h = img.size
    if max(w, h) > size:
        f = size / max(w, h)
        img.scale(max(1, int(w * f)), max(1, int(h * f)))
        w, h = img.size
    print(f"texturize: {src} -> {w}x{h}")

    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    a = px.reshape(h, w, 4)  # Blender rows are bottom-up
    lum = luminance(a)

    stem = os.path.splitext(os.path.basename(src))[0]
    ext = "jpg" if jpg else "png"
    fmt = "JPEG" if jpg else "PNG"

    # baseColor plate (keep alpha only when the format can carry it)
    has_alpha = bool((a[..., 3] < 0.999).any())
    color = a if ((not jpg) and has_alpha) else np.dstack([a[..., :3], np.ones((h, w, 1), np.float32)])
    save_array(f"{stem}_color", color, os.path.join(outdir, f"{stem}_color.{ext}"), fmt)

    if o.get("normal"):
        gy, gx = np.gradient(lum)  # axis0 = rows (up in Blender's bottom-up buffer)
        nx, ny = -gx * strength, -gy * strength
        nz = np.ones_like(lum)
        inv = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz)
        n = np.dstack([(nx * inv) * 0.5 + 0.5, (ny * inv) * 0.5 + 0.5, (nz * inv) * 0.5 + 0.5,
                       np.ones((h, w, 1), np.float32)])
        save_array(f"{stem}_normal", n.astype(np.float32), os.path.join(outdir, f"{stem}_normal.png"), "PNG")

    if o.get("roughness"):
        rough = (1.0 - lum) * 0.45 + 0.45  # dark -> rougher, bright -> smoother, mid-biased
        r = np.dstack([rough] * 3 + [np.ones((h, w, 1), np.float32)])
        save_array(f"{stem}_rough", r.astype(np.float32), os.path.join(outdir, f"{stem}_rough.png"), "PNG")


main()