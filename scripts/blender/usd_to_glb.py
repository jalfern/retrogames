# usd_to_glb.py — pull a USD object (USDCraft-10K and friends, #11783) down to
# the shelf's budget. Blender's USD import gives Z-up metres with the source's
# part hierarchy and articulation empties; the shelf wants ONE static Y-up GLB
# in metres with the part joins baked.
#
#   scripts/blender.sh usd_to_glb.py -- --in raw.usdc --out lean.glb \
#       [--tris 3000] [--texsize 512] [--rotz 180] [--rotx -90] [--ground] \
#       [--webp] [--report report.json]
#
# import USD → decimate (collapse, iterated) to a triangle target → drop the
# articulation empties → join the parts into one mesh (material slots survive)
# → optional --rotx/--rotz turns (some USDCraft sources ship props lying on
# their side; --rotx stands them, --rotz aims the front) → --ground (bottom on
# z=0; the glTF exporter's +Y-up flip makes that origin-on-ground) → downscale
# every embedded texture to --texsize → export GLB. NEVER Draco: no shelf
# loader carries a DRACOLoader (#8734). The --report JSON carries before/after
# triangles and bytes — the numbers a shelf entry's sizeBytes/triangles fields
# must be honest about.
import json
import math
import os
import sys

import bpy
import mathutils


def parse_argv():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    opts, i = {}, 0
    while i < len(argv):
        a = argv[i]
        if a.startswith("--") and a != "--":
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
    lo = mathutils.Vector((1e30,) * 3)
    hi = mathutils.Vector((-1e30,) * 3)
    for obj in objs:
        for corner in obj.bound_box:
            wc = obj.matrix_world @ mathutils.Vector(corner)
            lo = mathutils.Vector(map(min, lo, wc))
            hi = mathutils.Vector(map(max, hi, wc))
    return lo, hi


def main():
    o = parse_argv()
    src, dst = o.get("in"), o.get("out")
    if not src or not dst:
        print("usd_to_glb: --in and --out are required")
        sys.exit(2)
    tris_target = int(o["tris"]) if o.get("tris") not in (None, True) else 3000
    texsize = int(o["texsize"]) if o.get("texsize") not in (None, True) else 512
    rotz = math.radians(float(o["rotz"])) if o.get("rotz") not in (None, True) else 0.0
    rotx = math.radians(float(o["rotx"])) if o.get("rotx") not in (None, True) else 0.0

    # --factory-startup ships a default Cube/Light/Camera; start empty so the
    # export contains ONLY the pulled asset.
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.wm.usd_import(filepath=src)
    meshes = [ob for ob in bpy.context.scene.objects if ob.type == "MESH"]
    if not meshes:
        print("usd_to_glb: no meshes in the USD stage")
        sys.exit(2)
    bytes_before = os.path.getsize(src)
    tris_before = sum(mesh_tris(m) for m in meshes)
    lo0, hi0 = world_bounds(meshes)
    print(f"usd_to_glb: {src} — {len(meshes)} meshes, {tris_before} tris, "
          f"{bytes_before} bytes, dims {[round(v, 3) for v in (hi0 - lo0)]} m")

    # ---- decimate to the triangle target (same ratio across meshes).
    # USD import can hand out LINKED duplicates — modifier_apply refuses a
    # multi-user mesh, so make every mesh single-user first. And a single
    # collapse pass can stall above the target on dense meshes (the trash bin
    # probe: 21,232 tris froze at 3,582 on a 0.1 ratio) — so iterate: re-ratio
    # against what is left, up to 4 passes. Collapse never grows a mesh, so
    # this converges on the target or stops at the geometry's true floor.
    if tris_before > tris_target:
        for m in meshes:
            if m.data.users > 1:
                m.data = m.data.copy()
        for m in meshes:
            bpy.context.view_layer.objects.active = m
            m.select_set(True)
        for _pass in range(4):
            cur = sum(mesh_tris(m) for m in meshes)
            if cur <= tris_target * 1.02:
                break
            r = min(tris_target / max(cur, 1), 1.0)
            for m in meshes:
                mod = m.modifiers.new("usd_decimate", "DECIMATE")
                mod.ratio = r
                bpy.context.view_layer.objects.active = m
                bpy.ops.object.modifier_apply(modifier=mod.name)
            print(f"usd_to_glb: decimate pass {_pass + 1} at ratio {r:.4f} -> {sum(mesh_tris(m) for m in meshes)} tris")

    # ---- join the parts into one static mesh (material slots survive), then
    # drop the articulation empties the USD stage carried.
    meshes = [ob for ob in bpy.context.scene.objects if ob.type == "MESH"]
    bpy.context.view_layer.objects.active = meshes[0]
    for m in meshes:
        m.select_set(True)
    bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    for ob in list(bpy.context.scene.objects):
        if ob.type != "MESH":
            bpy.data.objects.remove(ob, do_unlink=True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # ---- facing turns (declare the shelf's +Z front honestly). --rotx first
    # (stand a source that ships lying on its side), then --rotz (aim it).
    if rotx:
        obj.rotation_euler = (rotx, 0.0, 0.0)
        bpy.ops.object.transform_apply(rotation=True)
    if rotz:
        obj.rotation_euler = (0.0, 0.0, rotz)
        bpy.ops.object.transform_apply(rotation=True)

    # ---- ground (bottom on z=0 in Blender = origin-on-ground after the
    # exporter's +Y-up flip).
    if o.get("ground"):
        lo, _ = world_bounds([obj])
        obj.location.z -= lo.z
        bpy.ops.object.transform_apply(location=True)

    # ---- texture budget: downscale anything larger than --texsize (max dim).
    for img in bpy.data.images:
        if not texsize:
            break
        w, h = img.size
        if max(w, h) > texsize:
            f = texsize / max(w, h)
            img.scale(max(1, int(w * f)), max(1, int(h * f)))
            print(f"usd_to_glb: texture '{img.name}' {w}x{h} -> {img.size[0]}x{img.size[1]}")

    # ---- export GLB (never Draco, #8734; WEBP where the installed Blender
    # supports it).
    kwargs = dict(filepath=dst, export_format="GLB")
    if o.get("webp"):
        kwargs.update(export_image_format="WEBP", export_image_quality=80)
    try:
        bpy.ops.export_scene.gltf(**kwargs)
    except TypeError:
        for k in ("export_image_format", "export_image_quality"):
            kwargs.pop(k, None)
        bpy.ops.export_scene.gltf(**kwargs)
        print("usd_to_glb: note — this Blender dropped unsupported export options")

    lo1, hi1 = world_bounds([obj])
    tris_after = mesh_tris(obj)
    bytes_after = os.path.getsize(dst)
    report = {
        "in": src, "out": dst,
        "bytes_before": bytes_before, "bytes_after": bytes_after,
        "tris_before": tris_before, "tris_after": tris_after,
        "saved_pct": round(100 * (1 - bytes_after / max(bytes_before, 1)), 1),
        "meters": {"w": round(hi1.x - lo1.x, 3), "h": round(hi1.z - lo1.z, 3), "d": round(hi1.y - lo1.y, 3)},
        "materials": len(obj.data.materials),
        "images": [{"name": im.name, "w": im.size[0], "h": im.size[1]} for im in bpy.data.images],
    }
    if o.get("report") not in (None, True):
        with open(o["report"], "w") as f:
            json.dump(report, f, indent=2)
    print(json.dumps(report, indent=2))


main()
