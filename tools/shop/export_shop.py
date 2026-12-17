"""Blender, in the background: the Car Repair Shop from the Mobile Mechanic videos made light enough for the
phone and written as the game's Garage (DSM-55). Never saves the .blend it opens.

    blender -b "<OneDrive>/Gabes Mobile Mechanic/Models/Car Repair Shop.blend" --python tools/shop/export_shop.py -- public/models/repair-shop.glb
"""
import sys

import bpy

OUT = sys.argv[sys.argv.index("--") + 1]
# The longest side of any picture in the game's copy, pixels: the video's are up to 4096.
MOST_PIXELS = 512
# The Stadium's concrete is at 0: the shop's floor sits a hair over it, as the old Garage's did, or the two flicker.
LIFT = 0.02
# What the game has no use for: the video's cameras and lights, and the ground round the shop (the Stadium has its own).
DROP_COLLECTIONS = {"Cameras"}
DROP = {"Ground_Asphalt", "Apron", "Path_Rear_Apron", "Floor_Markings"}

scene = bpy.context.scene


def drop(obj):
    bpy.data.objects.remove(obj, do_unlink=True)


for obj in list(scene.objects):
    if obj.type in {"CAMERA", "LIGHT", "LIGHT_PROBE", "SPEAKER"} or obj.name in DROP \
            or any(c.name in DROP_COLLECTIONS for c in obj.users_collection) or not obj.visible_get():
        drop(obj)

# Every bay's door open, as door 2's is in the video, so a car drives in and out of each.
for door in (1, 4):
    for obj in [o for o in scene.objects if o.name.startswith(f"Sectional_Door_{door}_Section_")]:
        drop(obj)
for door, shift in ((1, -4.375), (4, 8.75)):
    for obj in [o for o in scene.objects if o.name.startswith("Sectional_Door_2_Section_")]:
        copy = obj.copy()
        copy.data = obj.data
        copy.name = obj.name.replace("Door_2", f"Door_{door}")
        copy.location.x += shift
        for c in obj.users_collection:
            c.objects.link(copy)

# The lifts down, so a car put on the floor in a bay is not inside the 4-post's platform or the scissor's pads.
for obj in scene.objects:
    if obj.name.startswith(("Lift_4Post_Platform", "Lift_4Post_Rolling_Jack")):
        obj.location.z -= 0.48
    elif obj.name.startswith("Lift_Scissor_Platform"):
        obj.location.z -= 0.15

for obj in scene.objects:
    if obj.parent is None:
        obj.location.z += LIFT

for image in bpy.data.images:
    if image.size[0] == 0 or image.type != "IMAGE":
        continue
    w, h = image.size
    if max(w, h) > MOST_PIXELS:
        k = MOST_PIXELS / max(w, h)
        image.scale(max(1, round(w * k)), max(1, round(h * k)))
    image.pack()

# The props made for close-ups (chairs, carts, the engine) have far more faces than a phone needs from a car's
# seat: each with more than BUSY faces keeps KEEP of them. The walls and floor are a few faces each and stay.
BUSY, KEEP = 1500, 0.3
for obj in scene.objects:
    if obj.type == "MESH" and len(obj.data.polygons) > BUSY:
        thin = obj.modifiers.new("phone", "DECIMATE")
        thin.ratio = KEEP

bpy.ops.export_scene.gltf(
    filepath=OUT, export_format="GLB", export_apply=True, export_yup=True,
    export_cameras=False, export_lights=False, export_animations=False,
    export_image_format="WEBP", export_image_quality=75, export_extras=False,
    export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
)
print("WROTE", OUT)
