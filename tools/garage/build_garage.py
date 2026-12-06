import math
import sys
from pathlib import Path

import bpy
import bmesh

OUT = Path(sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else ".").resolve()

PALETTE = {
    "concrete": ((0.030, 0.045, 0.105), 0.42, 0.0),
    "wall": ((0.012, 0.024, 0.080), 0.85, 0.0),
    "shutter": ((0.020, 0.045, 0.150), 0.5, 0.4),
    "trim": ((0.006, 0.010, 0.032), 0.7, 0.1),
    "amber": ((1.0, 0.36, 0.012), 0.5, 0.0),
    "steel": ((0.30, 0.33, 0.40), 0.35, 0.9),
    "rubber": ((0.010, 0.012, 0.020), 0.9, 0.0),
    "lamp": ((0.82, 0.87, 1.0), 0.5, 0.0),
    "cobalt": ((0.006, 0.050, 0.46), 0.38, 0.15),
    "deep": ((0.003, 0.018, 0.165), 0.5, 0.1),
    "tint": ((0.80, 0.86, 0.97), 0.45, 0.0),
    "glass": ((0.55, 0.65, 0.85), 0.05, 0.0),
    "solar": ((0.004, 0.010, 0.045), 0.2, 0.6),
    "rim": ((0.55, 0.58, 0.65), 0.3, 0.95),
}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    color, rough, metal = PALETTE[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if name in ("lamp", "amber"):
        bsdf.inputs["Emission Color"].default_value = (*color, 1)
        bsdf.inputs["Emission Strength"].default_value = 3.0 if name == "lamp" else 0.45
    if name == "glass":
        bsdf.inputs["Alpha"].default_value = 0.22
    return mat


def box(name, size, loc, mat, bevel=0.0, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        mod = obj.modifiers.new("bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 2
        bpy.ops.object.modifier_apply(modifier=mod.name)
    obj.data.materials.append(material(mat))
    return obj


def cylinder(name, radius, depth, loc, mat, rot=(0, 0, 0), verts=20):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(material(mat))
    return obj


def torus(name, major, minor, loc, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=28, minor_segments=10, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(material(mat))
    return obj


def join(objects, name):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.join()
    obj = bpy.context.active_object
    obj.name = name
    return obj


def export(path, names):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in bpy.data.objects:
        obj.select_set(obj.name in names)
    bpy.ops.export_scene.gltf(
        filepath=str(path),
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_normals=True,
        export_texcoords=False,
        export_materials="EXPORT",
        export_extras=True,
    )


BAY_X = 2.7
DEPTH = 7.0
WIDTH = 13.0
HEIGHT = 4.2


def build_bay():
    parts = []
    parts.append(box("floor", (WIDTH + 6, DEPTH + 9, 0.1), (0, 1.0, -0.05), "concrete"))
    parts.append(box("back", (WIDTH, 0.3, HEIGHT), (0, -DEPTH / 2 - 0.15, HEIGHT / 2), "wall"))
    for side in (-1, 1):
        parts.append(box(f"side{side}", (0.3, DEPTH, HEIGHT), (side * (WIDTH / 2 + 0.15), 0, HEIGHT / 2), "wall"))
    parts.append(box("ceiling", (WIDTH + 0.6, DEPTH + 0.3, 0.2), (0, 0, HEIGHT + 0.1), "trim"))
    parts.append(box("header", (WIDTH + 0.6, 0.5, 0.7), (0, DEPTH / 2, HEIGHT - 0.25), "trim"))
    parts.append(box("header_light", (WIDTH - 1.0, 0.06, 0.04), (0, DEPTH / 2 - 0.3, HEIGHT - 0.62), "lamp"))
    parts.append(box("center_line", (0.07, DEPTH - 0.6, 0.004), (0, 0.2, 0.003), "amber"))

    for bay in (-1, 1):
        x = bay * BAY_X
        for slat in range(14):
            z = 0.2 + slat * 0.27
            parts.append(box(f"slat{bay}_{slat}", (4.2, 0.08, 0.2), (x, -DEPTH / 2 + 0.04, z), "shutter", bevel=0.015))
        parts.append(box(f"shutter_frame{bay}", (4.5, 0.1, 0.16), (x, -DEPTH / 2 + 0.09, 4.0), "trim"))
        for edge in (-1, 1):
            if edge * bay > 0:
                parts.append(box(f"bayline{bay}{edge}", (0.07, DEPTH - 0.6, 0.004), (x + edge * 2.6, 0.2, 0.003), "amber"))
        parts.append(box(f"stop{bay}", (1.6, 0.18, 0.1), (x, -DEPTH / 2 + 1.0, 0.05), "amber", bevel=0.02))
        for lamp in (-1, 0, 1):
            parts.append(box(f"lamp{bay}{lamp}", (0.09, DEPTH - 1.6, 0.05), (x + lamp * 1.1, -0.3, HEIGHT - 0.02), "lamp"))

    parts.append(box("bench", (2.2, 0.75, 0.9), (-WIDTH / 2 + 1.3, -DEPTH / 2 + 0.6, 0.45), "deep", bevel=0.02))
    parts.append(box("bench_top", (2.3, 0.8, 0.06), (-WIDTH / 2 + 1.3, -DEPTH / 2 + 0.6, 0.93), "steel"))
    for drawer in range(3):
        parts.append(box(f"drawer{drawer}", (0.9, 0.02, 0.2), (-WIDTH / 2 + 0.75, -DEPTH / 2 + 0.98, 0.2 + drawer * 0.27), "trim"))
    parts.append(box("cabinet", (1.0, 0.6, 1.8), (WIDTH / 2 - 0.8, -DEPTH / 2 + 0.5, 0.9), "cobalt", bevel=0.02))
    for drawer in range(6):
        parts.append(box(f"cab_drawer{drawer}", (0.86, 0.02, 0.012), (WIDTH / 2 - 0.8, -DEPTH / 2 + 0.81, 0.3 + drawer * 0.26), "trim"))
    for tire in range(4):
        parts.append(torus(f"tire{tire}", 0.3, 0.1, (WIDTH / 2 - 0.75, -1.2, 0.1 + tire * 0.2), "rubber"))

    bay = join(parts, "garage_bay")
    bpy.ops.object.shade_flat()
    bay.rotation_euler = (math.radians(0), 0, 0)
    return bay


def wheel(name, loc):
    tire = torus(f"{name}_tire", 0.24, 0.07, loc, "rubber", rot=(0, math.radians(90), 0))
    rim = cylinder(f"{name}_rim", 0.2, 0.09, loc, "rim", rot=(0, math.radians(90), 0), verts=18)
    return [tire, rim]


def build_cruiser():
    parts = []
    length, width = 4.3, 1.75
    tub = box("tub", (width, length, 0.55), (0, 0, 0.62), "cobalt", bevel=0.08)
    parts.append(tub)
    bm = bmesh.new()
    bm.from_mesh(tub.data)
    for v in bm.verts:
        if v.co.y > length / 2 - 0.4:
            v.co.z = max(v.co.z, 0.62) - (v.co.z - 0.62) * 0.35 if v.co.z > 0.62 else v.co.z
            v.co.x *= 0.92
    bm.to_mesh(tub.data)
    bm.free()
    parts.append(box("skirt", (width + 0.02, length - 0.4, 0.16), (0, 0, 0.36), "deep", bevel=0.04))
    parts.append(box("stripe_l", (0.01, length - 0.6, 0.06), (width / 2 + 0.006, 0, 0.72), "amber"))
    parts.append(box("stripe_r", (0.01, length - 0.6, 0.06), (-width / 2 - 0.006, 0, 0.72), "amber"))
    parts.append(box("nose", (width - 0.2, 0.3, 0.3), (0, length / 2 - 0.05, 0.55), "deep", bevel=0.06))
    for side in (-1, 1):
        parts.append(box(f"lamp{side}", (0.34, 0.03, 0.07), (side * 0.55, length / 2 + 0.1, 0.62), "lamp"))
    for seat in (-1, 1):
        for row in (0, 1):
            parts.append(box(f"seat{seat}{row}", (0.5, 0.5, 0.08), (seat * 0.42, 0.25 - row * 1.1, 0.92), "deep"))
            parts.append(box(f"back{seat}{row}", (0.5, 0.08, 0.55), (seat * 0.42, -0.02 - row * 1.1, 1.16), "deep", rot=(math.radians(-12), 0, 0)))
    parts.append(box("dash", (width - 0.3, 0.3, 0.25), (0, 1.15, 1.0), "trim", bevel=0.03))
    for sx in (-1, 1):
        for sy in (-1, 1):
            y = 0.95 if sy > 0 else -1.75
            parts.append(cylinder(f"post{sx}{sy}", 0.03, 1.0, (sx * (width / 2 - 0.08), y, 1.38), "steel", verts=10))
    canopy = box("canopy", (width + 0.25, 3.0, 0.05), (0, -0.4, 1.9), "solar", bevel=0.01)
    parts.append(canopy)
    for col in range(5):
        parts.append(box(f"cellx{col}", (0.012, 2.96, 0.002), (-0.78 + col * 0.39, -0.4, 1.926), "tint"))
    for row in range(8):
        parts.append(box(f"celly{row}", (width + 0.2, 0.012, 0.002), (0, -1.75 + row * 0.39, 1.926), "tint"))
    parts.append(box("frame_front", (width + 0.25, 0.05, 0.08), (0, 1.1, 1.86), "steel"))
    for wx in (-1, 1):
        for wy in (1.35, -1.45):
            parts.extend(wheel(f"w{wx}{wy}", (wx * (width / 2 + 0.01), wy, 0.31)))
    body = join(parts, "cruiser_body")
    windshield = box("windshield", (width - 0.15, 0.03, 0.85), (0, 1.05, 1.42), "glass", rot=(math.radians(-24), 0, 0))
    windshield.name = "cruiser_glass"
    bpy.ops.object.select_all(action="DESELECT")
    body.select_set(True)
    windshield.select_set(True)
    bpy.context.view_layer.objects.active = body
    return [body, windshield]


reset()
build_bay()
export(OUT / "garage-bay.glb", {"garage_bay"})
reset()
cruiser = build_cruiser()
export(OUT / "garage-cruiser.glb", {obj.name for obj in cruiser})
print("built", OUT)
