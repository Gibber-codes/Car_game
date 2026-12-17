"""Blender, in the background: the Geo Metro from the Mobile Mechanic videos made light enough for the phone and
written as the Muscle car's look. Never saves the .blend it opens.

    blender -b "<OneDrive>/Gabes Mobile Mechanic/Models/Geo Metro.blend" --python tools/metro/export_metro.py -- public/models/geo-metro.glb

Two meshes come out, already in the game's car frame (x forward, y up, z to the car's right):
- "Metro body": everything seen from outside that does not turn with a wheel, its origin on the ground halfway
  between the axles.
- "Metro wheel": the front left tyre, rim and lug nuts, its origin at the hub, its outside facing -z (the car's
  left); the game mirrors it for the right-hand wheels.
The paint keeps its Blender name, "Metro red", so the game can paint it the car's own colour.
"""
import sys

import bpy
from mathutils import Matrix, Vector

OUT = sys.argv[sys.argv.index("--") + 1]

# The outside of the car: these collections, less what is only seen with a door open or the car on a lift.
BODY_COLLECTIONS = {"Metro body shell", "Metro doors and hatch", "Metro bumpers and lights", "Metro glass and trim"}
BODY_DROP = {"Body inside"}
WHEEL = ("Tire front left", "Rim front left", "Lug nuts front left")
# The panels were made for close-ups: each with more than BUSY faces keeps KEEP of them.
BUSY, KEEP = 600, 0.25
# Blender's Metro faces -y with its left at +x. Turned a quarter about z its nose is at +x and its left at +y,
# which the glTF export's y-up turn puts at -z: the game's frame.
TURN = Matrix.Rotation(1.5707963267948966, 4, "Z")

scene = bpy.context.scene


def in_collections(obj, names):
    return any(c.name in names for c in obj.users_collection)


def joined(objects, name):
    """These objects as one new mesh object, modifiers applied and placed as they stand in the world."""
    depsgraph = bpy.context.evaluated_depsgraph_get()
    parts = []
    for obj in objects:
        if len(obj.data.polygons) > BUSY:
            thin = obj.modifiers.new("phone", "DECIMATE")
            thin.ratio = KEEP
    depsgraph = bpy.context.evaluated_depsgraph_get()
    for obj in objects:
        mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(depsgraph))
        mesh.transform(obj.matrix_world)
        part = bpy.data.objects.new(obj.name + " part", mesh)
        scene.collection.objects.link(part)
        parts.append(part)
    bpy.ops.object.select_all(action="DESELECT")
    for part in parts:
        part.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    whole = bpy.context.view_layer.objects.active
    whole.name = name
    whole.data.name = name
    return whole


body_parts = [o for o in scene.objects if o.type == "MESH" and in_collections(o, BODY_COLLECTIONS) and o.name not in BODY_DROP]
wheel_parts = [scene.objects[n] for n in WHEEL]

body = joined(body_parts, "Metro body")
body.data.transform(TURN)

wheel = joined(wheel_parts, "Metro wheel")
# The hub: the middle of the tyre.
tyre = scene.objects["Tire front left"]
corners = [tyre.matrix_world @ Vector(c) for c in tyre.bound_box]
hub = sum(corners, Vector()) / 8
wheel.data.transform(TURN @ Matrix.Translation(-hub))

keep = {body, wheel}
for obj in list(scene.objects):
    if obj not in keep:
        bpy.data.objects.remove(obj, do_unlink=True)
for obj in keep:
    obj.select_set(True)
    obj.location = (0, 0, 0)

faces = {o.name: len(o.data.polygons) for o in keep}
print("FACES", faces, "HUB", [round(v, 4) for v in hub])

bpy.ops.export_scene.gltf(
    filepath=OUT, export_format="GLB", use_selection=True, export_apply=True, export_yup=True,
    export_cameras=False, export_lights=False, export_animations=False, export_extras=False,
    export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
)
print("WROTE", OUT)
