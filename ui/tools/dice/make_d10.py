# Builds the two qualifying d10 (tens, ones) in Blender: bevelled kites with engraved numbers. Shape and digit layout
# must stay those of ui/src/components/d10.ts (apex on +z, no y-up turn on export): the page turns the dice to rest on a
# digit with d10.ts's faces, so a change of one is a change of both.
# Run from ui/:  blender -b --python tools/dice/make_d10.py -- assets/dice
# With --preview after the folder it also renders d10_preview.png and saves d10_scene.blend there, to look at.
import math
import sys
from pathlib import Path

import bpy
import bmesh
from mathutils import Matrix, Vector

STEP = 0.105
APEX = STEP * (1 + math.cos(math.pi / 5)) / (1 - math.cos(math.pi / 5))


def ring(i):
    a = (i % 10) * math.pi / 5
    return Vector((math.cos(a), math.sin(a), -STEP if i % 2 else STEP))


def face(digit, corners):
    """The same face record as d10.ts: corners counter-clockwise from outside, normal, upright, number centre."""
    apex, tip = corners[0], corners[2]
    normal = (tip - apex).cross(corners[3] - corners[1]).normalized()
    if normal.dot(apex + tip) < 0:
        normal = -normal
        corners = [corners[0], corners[3], corners[2], corners[1]]
    to_apex = apex - tip
    up = (to_apex - normal * to_apex.dot(normal)).normalized()
    sides = (corners[1] + corners[3]) * 0.5
    return dict(digit=digit, corners=corners, normal=normal, up=up, centre=sides.lerp(apex, 0.3))


def d10_faces():
    top, bottom = Vector((0, 0, APEX)), Vector((0, 0, -APEX))
    faces = []
    for k in range(5):
        faces.append(face(2 * k, [top, ring(2 * k), ring(2 * k + 1), ring(2 * k + 2)]))
        faces.append(face(9 - 2 * ((k + 3) % 5), [bottom, ring(2 * k + 1), ring(2 * k + 2), ring(2 * k + 3)]))
    return faces


def frame(f):
    """The face's frame: x along the number, y upright, z out of the die."""
    right = f["up"].cross(f["normal"])
    m = Matrix((right, f["up"], f["normal"])).transposed().to_4x4()
    m.translation = f["centre"]
    return m


def material(name, colour, metallic=0.0, roughness=0.4, coat=0.0):
    m = bpy.data.materials.new(name)
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*colour, 1)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Coat Weight"].default_value = coat
    return m


def baked(obj):
    """The object's evaluated mesh (modifiers applied) in place of its own."""
    deps = bpy.context.evaluated_depsgraph_get()
    mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(deps))
    obj.modifiers.clear()
    obj.data = mesh
    return obj


def die(name, faces, labels, body, ink, size):
    bm = bmesh.new()
    verts = {}
    for f in faces:
        vs = []
        for c in f["corners"]:
            key = tuple(round(x, 6) for x in c)
            if key not in verts:
                verts[key] = bm.verts.new(c)
            vs.append(verts[key])
        bm.faces.new(vs)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(body)
    bevel = obj.modifiers.new("bevel", "BEVEL")
    bevel.width, bevel.segments, bevel.limit_method = 0.045, 4, "ANGLE"
    baked(obj)

    cutters = []
    for f in faces:
        curve = bpy.data.curves.new(f"{name}_{f['digit']}", "FONT")
        curve.body = labels(f["digit"])
        curve.size, curve.extrude = size, 0.03
        curve.align_x, curve.align_y = "CENTER", "CENTER"
        text = bpy.data.objects.new(curve.name, curve)
        bpy.context.collection.objects.link(text)
        text.matrix_world = frame(f)
        cutters.append(baked(bpy.data.objects.new(text.name + "_m", bpy.data.meshes.new_from_object(
            text.evaluated_get(bpy.context.evaluated_depsgraph_get())))))
        cutters[-1].matrix_world = frame(f)
        bpy.data.objects.remove(text)
    for c in cutters:
        bpy.context.collection.objects.link(c)
    bpy.ops.object.select_all(action="DESELECT")
    for c in cutters:
        c.select_set(True)
    bpy.context.view_layer.objects.active = cutters[0]
    bpy.ops.object.join()
    cutter = bpy.context.view_layer.objects.active
    cutter.data.materials.clear()
    cutter.data.materials.append(ink)
    cut = obj.modifiers.new("engrave", "BOOLEAN")
    cut.operation, cut.object, cut.solver = "DIFFERENCE", cutter, "EXACT"
    cut.material_mode = "TRANSFER"
    baked(obj)
    bpy.data.objects.remove(cutter)
    obj.data.set_sharp_from_angle(angle=math.radians(35))
    obj.data.shade_smooth()
    return obj


def resting(f, view):
    """The die's turn that shows face f to the camera (rotation `view`), its number upright on screen."""
    right = f["up"].cross(f["normal"])
    rest = Matrix((right, f["up"], f["normal"]))         # rows: turns the face frame onto x, y, z
    return view.to_4x4() @ rest.to_4x4()


def main():
    args = sys.argv[sys.argv.index("--") + 1:]
    out, preview = Path(args[0]), "--preview" in args
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    faces = d10_faces()

    black = material("tens_body", (0.012, 0.012, 0.012), roughness=0.30, coat=0.45)
    gold = material("tens_ink", (1.0, 0.76, 0.33), metallic=1.0, roughness=0.28)
    ivory = material("ones_body", (0.86, 0.83, 0.76), roughness=0.32, coat=0.4)
    dark = material("ones_ink", (0.03, 0.03, 0.035), roughness=0.55)
    tens = die("d10_tens", faces, lambda d: f"{d}0", black, gold, 0.36)
    ones = die("d10_ones", faces, lambda d: f"{d}." if d in (6, 9) else str(d), ivory, dark, 0.5)

    for obj in (tens, ones):
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.export_scene.gltf(filepath=str(out / f"{obj.name}.glb"), export_format="GLB", use_selection=True,
                                  export_yup=False)

    if not preview:
        return

    # Preview: both dice resting on 60 and 3 toward a camera above a dark table.
    cam_data = bpy.data.cameras.new("cam")
    cam_data.lens = 50
    cam = bpy.data.objects.new("cam", cam_data)
    scene.collection.objects.link(cam)
    cam.location = (0, -8.0, 6.4)
    cam.rotation_euler = (Vector((0, 0, 0.9)) - Vector(cam.location)).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam
    bpy.context.view_layer.update()
    view = cam.matrix_world.to_3x3()
    for obj, digit, x in ((tens, 6, -1.25), (ones, 3, 1.25)):
        obj.matrix_world = resting(next(f for f in faces if f["digit"] == digit), view)
        lowest = min((obj.matrix_world @ v.co).z for v in obj.data.vertices)
        obj.location = (x, 0, -lowest)

    floor = bpy.data.objects.new("floor", bpy.data.meshes.new("floor"))
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=20)
    bm.to_mesh(floor.data)
    floor.data.materials.append(material("felt", (0.035, 0.05, 0.06), roughness=0.9))
    scene.collection.objects.link(floor)

    for name, loc, energy, size in (("key", (-3, -4, 6), 420, 4), ("rim", (4, 5, 4), 300, 3), ("fill", (5, -5, 2), 80, 5)):
        light = bpy.data.objects.new(name, bpy.data.lights.new(name, "AREA"))
        light.data.energy, light.data.size = energy, size
        light.location = loc
        direction = Vector((0, 0, 0.6)) - Vector(loc)
        light.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(light)
    world = bpy.data.worlds.new("world")
    world.color = (0.02, 0.025, 0.03)
    scene.world = world

    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 128
    scene.render.resolution_x, scene.render.resolution_y = 1400, 800
    scene.render.filepath = str(out / "d10_preview.png")
    bpy.ops.render.render(write_still=True)
    for screen in bpy.data.screens:                            # (open in colour, not the grey solid view)
        for area in screen.areas:
            if area.type == "VIEW_3D":
                area.spaces[0].shading.type = "MATERIAL"
    bpy.ops.wm.save_as_mainfile(filepath=str(out / "d10_scene.blend"))
    print("DONE", out)


if __name__ == "__main__":
    main()
