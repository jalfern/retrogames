# optimize_glb.py — pull a heavy GLB down to the arcade's iPhone budget (#8313).
#
#   scripts/blender.sh optimize_glb.py -- --in raw.glb --out lean.glb \
#       [--tris 60000 | --ratio 0.3] [--texsize 512] [--fit 1.75] [--ground] \
#       [--webp] [--report report.json]
#
# Steps: import → (optional) decimate to a triangle target → downscale every
# embedded texture to --texsize (max dimension) → optional uniform --fit to a
# height in metres and --ground (bottom on z=0; the glTF exporter's +Y-up flip
# makes that the shelf's "origin on the ground") → export GLB.
# The --report JSON carries before/after triangles and bytes — the numbers a
# shelf entry's sizeBytes/triangles fields must be honest about.
import json
import os
import sys

import bpy
from mathutils import Vector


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


def mesh_tris(obj):
    return sum(len(p.vertices) - 2 for p in obj.data.polygons) if obj.type == "MESH" else 0


def world_bounds(objs):
    lo = Vector((1e30,) * 3)
    hi = Vector((-1e30,) * 3)
    for obj in objs:
        for corner in obj.bound_box:
            wc = obj.matrix_world @ Vector(corner)
            lo = Vector(map(min, lo, wc))
            hi = Vector(map(max, hi, wc))
    return lo, hi


def main():
    o = parse_argv()
    src, dst = o.get("in"), o.get("out")
    if not src or not dst:
        print("optimize_glb: --in and --out are required")
        sys.exit(2)
    texsize = int(o["texsize"]) if o.get("texsize") not in (None, True) else 0
    fit = float(o["fit"]) if o.get("fit") not in (None, True) else 0.0
    ratio_target = int(o["tris"]) if o.get("tris") not in (None, True) else 0

    # --factory-startup ships a default Cube/Light/Camera; start empty so the
    # export contains ONLY the pulled asset.
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src)
    objs = [ob for ob in bpy.context.scene.objects]
    meshes = [ob for ob in objs if ob.type == "MESH"]
    bytes_before = os.path.getsize(src)
    tris_before = sum(mesh_tris(m) for m in meshes)
    print(f"optimize_glb: {src} — {len(meshes)} meshes, {tris_before} tris, {bytes_before} bytes")

    # ---- decimate to the triangle target (same ratio across meshes).
    if o.get("tris") not in (None, True) or o.get("ratio") not in (None, True):
        r = float(o["ratio"]) if o.get("ratio") not in (None, True) else ratio_target / max(tris_before, 1)
        r = min(max(r, 0.001), 1.0)
        for m in meshes:
            bpy.context.view_layer.objects.active = m
            m.select_set(True)
            mod = m.modifiers.new("optimize_decimate", "DECIMATE")
            mod.ratio = r
            bpy.ops.object.modifier_apply(modifier=mod.name)
        print(f"optimize_glb: decimated at ratio {r:.4f}")

    # ---- texture budget: downscale anything larger than --texsize (max dim).
    for img in bpy.data.images:
        if not texsize:
            break
        w, h = img.size
        if max(w, h) > texsize:
            f = texsize / max(w, h)
            img.scale(max(1, int(w * f)), max(1, int(h * f)))
            print(f"optimize_glb: texture '{img.name}' {w}x{h} -> {img.size[0]}x{img.size[1]}")

    # ---- fit / ground (shelf convention: metres, origin on the ground).
    if fit or o.get("ground"):
        lo, hi = world_bounds(meshes)
        height = max(hi.z - lo.z, 1e-6)
        s = (fit / height) if fit else 1.0
        center = (lo + hi) / 2
        for ob in objs:
            ob.location = center + (ob.location - center) * s
            ob.scale = ob.scale * s
        if o.get("ground"):
            bpy.context.view_layer.update()  # matrix_world is stale after the fit
            lo2, _ = world_bounds(meshes)
            dz = -lo2.z
            for ob in objs:
                ob.location.z += dz
        print(f"optimize_glb: fitted (scale {s:.4f}, ground {'yes' if o.get('ground') else 'no'})")

    # ---- export GLB (Draco + WEBP where the installed Blender supports them).
    kwargs = dict(filepath=dst, export_format="GLB")
    if o.get("webp"):
        kwargs.update(export_image_format="WEBP", export_image_quality=80)
    try:
        if o.get("draco"):
            kwargs.update(export_draco_mesh_compression_enable=True,
                          export_draco_mesh_compression_level=6)
        bpy.ops.export_scene.gltf(**kwargs)
    except TypeError:
        for k in ("export_draco_mesh_compression_enable", "export_draco_mesh_compression_level",
                  "export_image_format", "export_image_quality"):
            kwargs.pop(k, None)
        bpy.ops.export_scene.gltf(**kwargs)
        print("optimize_glb: note — this Blender dropped unsupported export options")

    tris_after = sum(mesh_tris(m) for m in meshes)
    bytes_after = os.path.getsize(dst)
    report = {
        "in": src, "out": dst,
        "bytes_before": bytes_before, "bytes_after": bytes_after,
        "tris_before": tris_before, "tris_after": tris_after,
        "saved_pct": round(100 * (1 - bytes_after / max(bytes_before, 1)), 1),
        "images": [{"name": im.name, "w": im.size[0], "h": im.size[1]} for im in bpy.data.images],
    }
    if o.get("report") not in (None, True):
        with open(o["report"], "w") as f:
            json.dump(report, f, indent=2)
    print(json.dumps(report, indent=2))


main()