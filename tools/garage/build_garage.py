import math
import sys
from pathlib import Path

import bpy
import bmesh

OUT = Path(sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else ".").resolve()

PALETTE = {
    "wall": ((0.010, 0.020, 0.068), 0.82, 0.0),
    "block": ((0.014, 0.028, 0.090), 0.9, 0.0),
    "shutter": ((0.022, 0.044, 0.140), 0.4, 0.55),
    "trim": ((0.005, 0.009, 0.028), 0.55, 0.2),
    "ceiling": ((0.002, 0.004, 0.012), 1.0, 0.0),
    "amber": ((1.0, 0.36, 0.012), 0.45, 0.0),
    "steel": ((0.22, 0.25, 0.32), 0.32, 0.9),
    "rubber": ((0.008, 0.010, 0.016), 0.82, 0.0),
    "lamp": ((0.82, 0.87, 0.97), 0.5, 0.0),
    "cobalt": ((0.006, 0.050, 0.46), 0.26, 0.35),
    "deep": ((0.003, 0.016, 0.130), 0.45, 0.2),
    "tint": ((0.80, 0.86, 0.97), 0.32, 0.0),
    "glass": ((0.55, 0.65, 0.85), 0.04, 0.0),
    "solar": ((0.004, 0.010, 0.050), 0.16, 0.55),
    "rim": ((0.06, 0.07, 0.09), 0.28, 0.9),
    "tool": ((0.035, 0.050, 0.110), 0.5, 0.6),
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
    if name == "lamp":
        bsdf.inputs["Emission Color"].default_value = (*color, 1)
        bsdf.inputs["Emission Strength"].default_value = 1.0
    if name == "glass":
        bsdf.inputs["Alpha"].default_value = 0.18
    return mat


def smooth(obj, angle=35):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))


def bevel(obj, width, segments=3):
    mod = obj.modifiers.new("bevel", "BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(40)
    mod.harden_normals = False
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)
    smooth(obj)


def box(name, size, loc, mat, bevel_width=0.0, rot=(0, 0, 0), segments=2):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel_width:
        bevel(obj, bevel_width, segments)
    obj.data.materials.append(material(mat))
    return obj


def cylinder(name, radius, depth, loc, mat, rot=(0, 0, 0), verts=24):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    smooth(obj)
    obj.data.materials.append(material(mat))
    return obj


def torus(name, major, minor, loc, mat, rot=(0, 0, 0), squash=1.0, segments=32):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=segments, minor_segments=12, location=(0, 0, 0))
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (1, 1, squash)
    bpy.ops.object.transform_apply(scale=True)
    obj.rotation_euler = rot
    obj.location = loc
    bpy.ops.object.transform_apply(location=True, rotation=True)
    smooth(obj, 60)
    obj.data.materials.append(material(mat))
    return obj


def prism(name, outline, thickness, mat, offset=0.0):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    verts = [bm.verts.new((offset, a, b)) for a, b in outline]
    face = bm.faces.new(verts)
    result = bmesh.ops.extrude_face_region(bm, geom=[face])
    moved = [ele for ele in result["geom"] if isinstance(ele, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=moved, vec=(thickness, 0, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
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
BACK = 4.0
FRONT = 4.0
HALF = 7.6
HEIGHT = 4.7
DOOR_W = 4.3
DOOR_H = 3.5
FIXTURE_Z = 3.75
STRIP_LEN = 3.4
STRIPS_Y = (2.5, -0.4)


def shutter(bay, parts):
    x = bay * BAY_X
    y = BACK - 0.12
    slats = 20
    pitch = DOOR_H / slats
    for slat in range(slats):
        z = pitch / 2 + slat * pitch
        parts.append(box(f"slat{bay}_{slat}", (DOOR_W, 0.05, pitch * 0.9), (x, y, z), "shutter", bevel_width=0.022, segments=3))
    parts.append(box(f"bottom_bar{bay}", (DOOR_W, 0.1, 0.07), (x, y - 0.03, 0.035), "trim", bevel_width=0.015))
    for side in (-1, 1):
        parts.append(box(f"jamb{bay}{side}", (0.16, 0.22, DOOR_H + 0.1), (x + side * (DOOR_W / 2 + 0.08), y - 0.05, (DOOR_H + 0.1) / 2), "steel", bevel_width=0.02))
    parts.append(box(f"hood{bay}", (DOOR_W + 0.5, 0.55, 0.62), (x, y - 0.2, DOOR_H + 0.36), "trim", bevel_width=0.05, segments=3))
    parts.append(box(f"hood_lip{bay}", (DOOR_W + 0.52, 0.04, 0.05), (x, y - 0.49, DOOR_H + 0.06), "steel", bevel_width=0.01))
    parts.append(box(f"handle{bay}", (0.5, 0.04, 0.05), (x, y - 0.05, 0.5), "steel", bevel_width=0.012))


def fixture(name, x, y, length, parts):
    parts.append(box(f"{name}_housing", (length, 0.22, 0.08), (x, y, FIXTURE_Z + 0.04), "trim", bevel_width=0.02))
    parts.append(box(f"{name}_diffuser", (length - 0.08, 0.13, 0.02), (x, y, FIXTURE_Z - 0.005), "lamp"))
    for end in (-1, 1):
        parts.append(cylinder(f"{name}_rod{end}", 0.008, HEIGHT - FIXTURE_Z, (x + end * (length / 2 - 0.3), y, (HEIGHT + FIXTURE_Z) / 2), "steel", verts=6))


def tool_wall(parts):
    cx = -5.9
    y = BACK - 0.08
    parts.append(box("pegboard", (2.6, 0.04, 1.3), (cx, y, 1.95), "trim", bevel_width=0.01))
    parts.append(box("bench", (2.8, 0.75, 0.86), (cx, y - 0.42, 0.43), "deep", bevel_width=0.03, segments=3))
    parts.append(box("bench_top", (2.9, 0.8, 0.05), (cx, y - 0.42, 0.885), "steel", bevel_width=0.01))
    for drawer in range(3):
        parts.append(box(f"drawer{drawer}", (1.0, 0.02, 0.2), (cx - 0.7, y - 0.81, 0.18 + drawer * 0.24), "trim", bevel_width=0.006))
        parts.append(box(f"pull{drawer}", (0.3, 0.02, 0.02), (cx - 0.7, y - 0.83, 0.24 + drawer * 0.24), "steel"))
    for index, height in enumerate((0.36, 0.48, 0.42, 0.56, 0.32, 0.5, 0.44)):
        tx = cx - 1.05 + index * 0.24
        parts.append(box(f"wrench{index}", (0.035, 0.03, height), (tx, y - 0.04, 2.3 - height / 2), "tool", bevel_width=0.01))
        parts.append(cylinder(f"wrench_eye{index}", 0.045, 0.03, (tx, y - 0.04, 2.34), "tool", rot=(math.radians(90), 0, 0), verts=12))
    for index in range(3):
        parts.append(torus(f"tape{index}", 0.09, 0.03, (cx + 0.55 + index * 0.28, y - 0.05, 2.25), "tool", rot=(math.radians(90), 0, 0), segments=18))
    parts.append(box("level", (0.9, 0.035, 0.07), (cx + 0.75, y - 0.04, 1.75), "tool", bevel_width=0.01))
    parts.append(box("case", (0.6, 0.38, 0.24), (cx + 0.6, y - 0.4, 1.03), "cobalt", bevel_width=0.03, segments=3))


def shelving(parts):
    cx = 5.9
    y = BACK - 0.32
    for side in (-1, 1):
        for depth in (-1, 1):
            parts.append(box(f"upright{side}{depth}", (0.05, 0.05, 2.6), (cx + side * 1.2, y + depth * 0.25, 1.3), "steel"))
    for level in range(4):
        z = 0.15 + level * 0.78
        parts.append(box(f"shelf{level}", (2.45, 0.56, 0.035), (cx, y, z), "trim", bevel_width=0.008))
    bins = [(-0.75, 0, 0.5, 0.34), (-0.15, 0, 0.5, 0.34), (0.6, 0, 0.7, 0.4),
            (-0.6, 1, 0.8, 0.3), (0.35, 1, 0.6, 0.42),
            (-0.8, 2, 0.4, 0.26), (-0.3, 2, 0.45, 0.26), (0.55, 2, 0.7, 0.34),
            (-0.4, 3, 1.1, 0.22)]
    for index, (bx, level, width, height) in enumerate(bins):
        mat = "deep"
        parts.append(box(f"bin{index}", (width, 0.44, height), (cx + bx, y, 0.17 + level * 0.78 + height / 2), mat, bevel_width=0.02))
    for tire in range(3):
        parts.append(torus(f"tire{tire}", 0.3, 0.1, (cx + 0.2, y - 1.0, 0.1 + tire * 0.2), "rubber"))


def build_bay():
    parts = []
    parts.append(box("back", (HALF * 2, 0.3, HEIGHT), (0, BACK + 0.15, HEIGHT / 2), "wall"))
    for side in (-1, 1):
        parts.append(box(f"side{side}", (0.3, BACK + FRONT, HEIGHT), (side * (HALF + 0.15), (BACK - FRONT) / 2, HEIGHT / 2), "wall"))
        parts.append(box(f"kick{side}", (0.04, BACK + FRONT, 0.9), (side * (HALF - 0.02), (BACK - FRONT) / 2, 0.45), "block"))
    edges = (-HALF, -BAY_X - DOOR_W / 2 - 0.16, -BAY_X + DOOR_W / 2 + 0.16, BAY_X - DOOR_W / 2 - 0.16, BAY_X + DOOR_W / 2 + 0.16, HALF)
    for index in range(0, len(edges), 2):
        start, end = edges[index], edges[index + 1]
        width = end - start
        parts.append(box(f"kick_back{index}", (width, 0.04, 0.9), ((start + end) / 2, BACK - 0.02, 0.45), "block"))
        parts.append(box(f"rail{index}", (width, 0.05, 0.04), ((start + end) / 2, BACK - 0.03, 0.92), "steel"))
    parts.append(box("pillar", (0.5, 0.2, HEIGHT), (0, BACK - 0.1, HEIGHT / 2), "block", bevel_width=0.03))
    parts.append(box("pillar_light", (0.05, 0.02, 2.2), (0, BACK - 0.205, 2.0), "amber"))
    parts.append(box("ceiling", (HALF * 2 + 0.6, BACK + FRONT + 0.3, 0.1), (0, (BACK - FRONT) / 2, HEIGHT + 0.05), "ceiling"))
    parts.append(box("cove", (HALF * 2, 0.24, 0.12), (0, BACK - 0.12, HEIGHT - 0.06), "trim"))
    for bay in (-1, 1):
        shutter(bay, parts)
        for lane, y in enumerate(STRIPS_Y):
            fixture(f"fix{bay}{lane}", bay * BAY_X, y, STRIP_LEN, parts)
    tool_wall(parts)
    shelving(parts)
    return join(parts, "garage_bay")




reset()
build_bay()
export(OUT / "garage-bay.glb", {"garage_bay"})
print("built", OUT)
