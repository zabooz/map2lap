# Throws the two qualifying d10 in Blender's rigid body physics and keeps the throws the page plays back
# (assets/dice/throws.json): each die's pose per frame and the moments they hit the table, a wall or each other.
# The page renumbers each model so the site's roll lands on top (d10.ts `renumbering`), so a throw is good for any roll.
# A throw is kept when both dice come to rest flat on the table and hit each other at least once.
# Run from ui/:  blender -b --python tools/dice/make_throws.py -- assets/dice/throws.json
import json
import random
import sys
from pathlib import Path

import bpy
import bmesh
from mathutils import Quaternion, Vector

sys.path.insert(0, str(Path(__file__).parent))
from make_d10 import d10_faces  # noqa: E402  (the same faces as the models and d10.ts)

FPS = 60
DIE_SCALE = 1.3                       # unit model to table units, shared with playback
# Dice of radius 1 under real gravity fall like boulders; a stronger pull gives the snap of a 1-2 cm die.
GRAVITY = 9.81 * 3
TABLE = (4.6, 2.3)                    # half the table's width and depth: what the page's camera shows
MAX_FRAMES = 300                      # 5 s: a throw still moving then is dropped
THROWS = 16
MIN_SECONDS = 2.2                     # keep throws with a visible tumble after first contact
STILL = 0.02                          # movement per frame (units) that counts as resting
IMPACT = 2.0                          # change of speed in one frame beyond gravity's (units/s) that counts as a hit


def solid(name, kind, location, size, friction, bounce):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.active_object
    obj.name, obj.scale = name, size
    bpy.ops.rigidbody.object_add(type=kind)
    obj.rigid_body.friction, obj.rigid_body.restitution = friction, bounce
    return obj


def die(name, faces):
    bm = bmesh.new()
    verts = {}
    for f in faces:
        vs = []
        for c in f["corners"]:
            key = tuple(round(x, 6) for x in c)
            if key not in verts:
                verts[key] = bm.verts.new(c * DIE_SCALE)
            vs.append(verts[key])
        bm.faces.new(vs)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.rigidbody.object_add(type="ACTIVE")
    rb = obj.rigid_body
    rb.collision_shape, rb.mass, rb.friction, rb.restitution = "CONVEX_HULL", 1, 0.3, 0.7
    rb.use_margin, rb.collision_margin = True, 0.01
    rb.linear_damping, rb.angular_damping = 0.04, 0.1
    obj.rotation_mode = "QUATERNION"
    return obj


def scene_for_a_throw():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = FPS
    scene.gravity = (0, 0, -GRAVITY)
    bpy.ops.rigidbody.world_add()
    world = scene.rigidbody_world
    world.point_cache.frame_end = MAX_FRAMES
    world.substeps_per_frame, world.solver_iterations = 20, 30
    w, d = TABLE
    solid("table", "PASSIVE", (0, 0, -0.5), (2 * w + 4, 2 * d + 4, 1), 0.6, 0.4)
    for name, loc, size in (("left", (-w - 0.5, 0, 3), (1, 2 * d + 2, 6)), ("right", (w + 0.5, 0, 3), (1, 2 * d + 2, 6)),
                            ("back", (0, d + 0.5, 3), (2 * w + 2, 1, 6)), ("front", (0, -d - 0.5, 3), (2 * w + 2, 1, 6))):
        solid(name, "PASSIVE", loc, size, 0.3, 0.5)
    return scene


def launch(obj, location, turn, velocity, spin):
    """Key the die as animated for three frames, moving at `velocity` and turning at `spin`, then let physics take it:
    Blender hands over the speed of the last animated frame, so the die must still move in it."""
    rb = obj.rigid_body
    step = Quaternion(spin.normalized(), spin.length / FPS)
    rot = turn.copy()
    for frame in (1, 2, 3):
        obj.location, obj.rotation_quaternion = location + velocity * (frame - 1) / FPS, rot
        obj.keyframe_insert("location", frame=frame)
        obj.keyframe_insert("rotation_quaternion", frame=frame)
        rb.kinematic = True
        rb.keyframe_insert("kinematic", frame=frame)
        rot = step @ rot
    rb.kinematic = False
    rb.keyframe_insert("kinematic", frame=4)


def random_turn(rng):
    return Quaternion(Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1))).normalized(), rng.uniform(0, 6.283))


def simulate(seed, edge):
    """One throw: each die's (location, rotation) per frame until both rest, or None when they never do."""
    rng = random.Random(seed)
    scene = scene_for_a_throw()
    faces = d10_faces()
    dice = [die("tens", faces), die("ones", faces)]
    inward = Vector(((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0))[edge])
    across = Vector((-inward.y, inward.x, 0))
    start = -inward * (TABLE[0 if inward.x else 1] - DIE_SCALE - rng.uniform(0.05, 0.35))
    for i, obj in enumerate(dice):
        side = -1 if i == 0 else 1             # (one die from each side of the middle, both aimed at it)
        # On the narrow axis stagger the pair along the throw so the spinning hulls start apart.
        spacing = rng.uniform(0.85, 0.95) if inward.x else rng.uniform(1.55, 1.8)
        location = start + across * side * spacing
        if inward.x and i:
            location += inward * 2.2
        location.z = rng.uniform(2.1, 2.7)
        velocity = inward * rng.uniform(8, 14) - across * side * rng.uniform(2, 5)
        velocity.z = rng.uniform(1, 4)
        spin = Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1))).normalized() * rng.uniform(16, 32)
        launch(obj, location, random_turn(rng), velocity, spin)
    poses, still = [], 0
    for frame in range(1, MAX_FRAMES + 1):
        scene.frame_set(frame)
        pose = [obj.matrix_world.decompose()[:2] for obj in dice]
        if poses and frame > 30:
            moved = max((a[0] - b[0]).length + 2 * a[1].rotation_difference(b[1]).angle for a, b in zip(pose, poses[-1]))
            still = still + 1 if moved < STILL else 0
        poses.append(pose)
        if still >= 15:
            return poses[:len(poses) - 10]
    return None


def resting_flat(pose, faces):
    """Whether a die lies on a face on the table (not leaning on the other die or a wall). Pure."""
    location, turn = pose
    top = max((turn @ f["normal"]).z for f in faces)
    lying = DIE_SCALE * faces[0]["normal"].dot(faces[0]["centre"]) + 0.05     # inradius and margin
    return top > 0.995 and location.z < lying and abs(location.x) < TABLE[0] and abs(location.y) < TABLE[1]


def jolts(poses, i):
    """Die i's hits: {frame: change of speed beyond gravity's}, one per hit (its first frame). Pure."""
    fall = Vector((0, 0, -GRAVITY / FPS))
    speeds = [(b[i][0] - a[i][0]) * FPS for a, b in zip(poses, poses[1:])]
    found, last = {}, -10
    for f in range(4, len(speeds)):                 # (from the release on: frame 4)
        jolt = (speeds[f] - speeds[f - 1] - fall).length
        if jolt > IMPACT and f - last > 5:
            found[f + 1] = jolt
            last = f
    return found


def impacts(poses):
    """The hits of a throw: the time, how hard (0-1) and whether the dice hit each other or the table/a wall. A
    dice-on-dice hit jolts both dice in the same frame (give or take one) while they touch: one click. Pure."""
    a, b = jolts(poses, 0), jolts(poses, 1)
    touching = lambda f: (poses[f][0][0] - poses[f][1][0]).length < 2.1 * DIE_SCALE
    hits = []
    for f, jolt in a.items():
        pair = next((g for g in (f - 1, f, f + 1) if g in b and touching(f)), None)
        if pair is not None:
            hits.append({"t": round(f / FPS, 3), "strength": round(min(1.0, max(jolt, b.pop(pair)) / 25), 2), "kind": "dice"})
        else:
            hits.append({"t": round(f / FPS, 3), "strength": round(min(1.0, jolt / 25), 2), "kind": "table"})
    hits += [{"t": round(f / FPS, 3), "strength": round(min(1.0, jolt / 25), 2), "kind": "table"} for f, jolt in b.items()]
    return sorted(hits, key=lambda h: h["t"])


def frames(poses, i):
    """Die i's frames as [x, y, z, qx, qy, qz, qw] (three.js's quaternion order). Pure."""
    return [[round(v, 4) for v in (*p[i][0], p[i][1].x, p[i][1].y, p[i][1].z, p[i][1].w)] for p in poses]


def main():
    out = Path(sys.argv[sys.argv.index("--") + 1])
    faces = d10_faces()
    kept, seed = [], 0
    while len(kept) < THROWS:
        seed += 1
        poses = simulate(seed, len(kept) % 4)
        if poses is None:
            print(f"THROW seed {seed}: still moving after {MAX_FRAMES} frames")
            continue
        hits = impacts(poses)
        flat = all(resting_flat(poses[-1][i], faces) for i in range(2))
        clash = any(h["kind"] == "dice" for h in hits)
        duration = (len(poses) - 1) / FPS
        low_throw = all(location.z <= 3.2 for pose in poses for location, _ in pose)
        keep = flat and clash and low_throw and duration >= MIN_SECONDS
        print(f"THROW seed {seed}: {duration:.2f} s, {len(hits)} hits ({sum(h['kind'] == 'dice' for h in hits)} dice), "
              f"flat {flat}, {'kept' if keep else 'dropped'}")
        if keep:
            kept.append({"seed": seed, "dice": [frames(poses, 0), frames(poses, 1)], "impacts": hits})
    out.write_text(json.dumps({"fps": FPS, "dieScale": DIE_SCALE, "table": TABLE, "throws": kept}, separators=(",", ":")))
    print("DONE", out, f"{out.stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
