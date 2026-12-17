# render.py — turntable / still PNG renders of a GLB, for shelf previews and
# docs (#8313). Headless, Eevee (Next on 4.2+, legacy name otherwise).
#
#   scripts/blender.sh render.py -- --in lean.glb --outdir preview/ \
#       [--frames 8] [--res 512] [--elev 25] [--bg 202430] [--stills-only]
#
# --stills-only renders a single hero frame instead of an orbit. The orbit is
# the cheap way to prove a model's facing law and silhouette before it ships:
# +Z-front models should read their front at frame 0 of the orbit start.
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
    src = o.get("in")
    outdir = o.get("outdir") or "render"
    if not src:
        print("render: --in is required")
        sys.exit(2)
    os.makedirs(outdir, exist_ok=True)
    frames = int(o["frames"]) if o.get("frames") not in (None, True) else 8
    res = int(o["res"]) if o.get("res") not in (None, True) else 512
    elev = math.radians(float(o["elev"])) if o.get("elev") not in (None, True) else math.radians(25)
    stills = o.get("stills-only") is not None
    bg = o.get("bg") if isinstance(o.get("bg"), str) else "202430"
    bgr, bgg, bgb = (int(bg[i:i + 2], 16) / 255 for i in (0, 2, 4))

    # --factory-startup ships a default Cube/Light/Camera; start empty so the
    # render shows ONLY the asset under review.
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src)
    objs = list(bpy.context.scene.objects)
    lo, hi = world_bounds(objs)
    center = (lo + hi) / 2
    radius = max((hi - lo).length / 2, 0.01)
    dist = radius * 2.6

    # engine: Eevee Next on 4.2+, legacy name before
    for engine in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE"):
        try:
            bpy.context.scene.render.engine = engine
            break
        except TypeError:
            continue

    # background colour
    world = bpy.data.worlds.get("World") or bpy.data.worlds.new("World")
    bpy.context.scene.world = world
    world.use_nodes = True
    bg_node = world.node_tree.nodes.get("Background")
    if bg_node:
        bg_node.inputs[0].default_value = (bgr, bgg, bgb, 1.0)

    # sun key light, angled with the camera
    sun_data = bpy.data.lights.new("key", "SUN")
    sun_data.energy = 3.0
    sun = bpy.data.objects.new("key", sun_data)
    bpy.context.scene.collection.objects.link(sun)
    sun.rotation_euler = (math.radians(50), 0, math.radians(30))

    # camera — clip planes from scene scale: a 4 cm prop at 10 cm distance
    # vanishes behind the default 0.1 m near clip.
    cam_data = bpy.data.cameras.new("cam")
    cam_data.clip_start = max(dist - radius * 2, radius * 0.05)
    cam_data.clip_end = dist + radius * 4
    cam = bpy.data.objects.new("cam", cam_data)
    bpy.context.scene.collection.objects.link(cam)
    bpy.context.scene.camera = cam

    scene = bpy.context.scene
    scene.render.resolution_x = res
    scene.render.resolution_y = res
    scene.render.image_settings.file_format = "PNG"

    count = 1 if stills else frames
    for i in range(count):
        ang = 2 * math.pi * i / frames
        cam.location = center + mathutils.Vector((
            dist * math.cos(elev) * math.sin(ang),
            -dist * math.cos(elev) * math.cos(ang),
            dist * math.sin(elev),
        ))
        direction = center - cam.location
        cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        path = os.path.join(outdir, f"frame_{i:04d}.png")
        scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        print(f"render: {path}")


main()