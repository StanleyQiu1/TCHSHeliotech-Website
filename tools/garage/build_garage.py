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


WHEEL_R = 0.34
WHEEL_Y = (-1.25, 1.3)


def wheel(name, x, y, side):
    parts = []
    rot = (0, math.radians(90), 0)
    parts.append(torus(f"{name}_tire", WHEEL_R - 0.08, 0.08, (x, y, WHEEL_R), "rubber", rot=rot, squash=1.35))
    parts.append(cylinder(f"{name}_rim", WHEEL_R - 0.12, 0.17, (x, y, WHEEL_R), "rim", rot=rot, verts=28))
    parts.append(cylinder(f"{name}_hub", 0.055, 0.04, (x + side * 0.08, y, WHEEL_R), "steel", rot=rot, verts=14))
    reach = WHEEL_R - 0.13
    for spoke in range(6):
        angle = spoke * math.pi / 3
        parts.append(box(f"{name}_spoke{spoke}", (0.02, 0.035, reach), (x + side * 0.08, y - math.sin(angle) * reach / 2, WHEEL_R + math.cos(angle) * reach / 2), "steel", rot=(angle, 0, 0)))
    return parts


def side_outline(half, floor_z, rail_z):
    points = [(half - 0.05, floor_z)]
    radius = 0.45
    t0 = math.asin(max(0.0, (floor_z - WHEEL_R) / radius))
    for wy in sorted(WHEEL_Y, reverse=True):
        for step in range(13):
            t = t0 + (math.pi - 2 * t0) * step / 12
            points.append((wy + radius * math.cos(t), WHEEL_R + radius * math.sin(t)))
    points += [
        (-half + 0.5, floor_z), (-half + 0.02, floor_z + 0.2), (-half - 0.03, rail_z - 0.14),
        (-half + 0.12, rail_z), (half - 0.05, rail_z),
    ]
    return points


def build_cruiser():
    parts = []
    length, width = 4.3, 1.66
    half = length / 2
    floor_z, rail_z, roof_z = 0.46, 1.08, 2.0
    panel = 0.06
    outline = side_outline(half, floor_z, rail_z)
    for s in (-1, 1):
        shell = prism(f"side_panel{s}", outline, -s * panel, "cobalt", offset=s * width / 2)
        bevel(shell, 0.02)
        parts.append(shell)
    inner = width / 2 - 0.22
    hood = [(-half + 0.5, floor_z), (-half + 0.02, floor_z + 0.2), (-half - 0.03, rail_z - 0.14), (-half + 0.12, rail_z), (-1.5, rail_z), (-1.5, floor_z)]
    hood_obj = prism("hood", hood, inner * 2 + 0.24, "cobalt", offset=-inner - 0.12)
    bevel(hood_obj, 0.03)
    parts.append(hood_obj)
    parts.append(box("rear_wall", (width - 0.02, 0.06, rail_z - floor_z), (0, half - 0.08, (rail_z + floor_z) / 2), "cobalt", bevel_width=0.015))
    parts.append(box("cabin_floor", (inner * 2, 3.6, 0.05), (0, 0.25, 0.6), "trim"))
    parts.append(box("belly", (inner * 2, length - 0.4, 0.1), (0, 0, floor_z), "trim"))
    parts.append(box("bumper", (width - 0.1, 0.08, 0.1), (0, -half + 0.05, floor_z + 0.06), "trim", bevel_width=0.03, segments=3))
    parts.append(box("rear_bumper", (width - 0.1, 0.08, 0.1), (0, half - 0.02, floor_z + 0.06), "trim", bevel_width=0.03, segments=3))
    for s in (-1, 1):
        sx = s * (width / 2 + 0.002)
        band = [(-half + 0.35, 0.66), (-0.2, 0.66), (0.55, 0.94), (half - 0.15, 0.94), (half - 0.15, 0.99), (0.45, 0.99), (-0.3, 0.72), (-half + 0.35, 0.72)]
        parts.append(prism(f"livery_tint{s}", band, s * 0.006, "tint", offset=sx))
        bolt = [(1.65, 0.86), (0.35, 0.86), (-0.35, 0.56), (-1.45, 0.56), (-1.45, 0.6), (-0.4, 0.6), (0.3, 0.9), (1.65, 0.9)]
        parts.append(prism(f"livery_amber{s}", bolt, s * 0.009, "amber", offset=sx))
        parts.append(box(f"rail{s}", (0.08, length - 0.15, 0.05), (s * (width / 2 - 0.03), 0, rail_z + 0.02), "steel", bevel_width=0.015))
        parts.append(box(f"head{s}", (0.34, 0.03, 0.07), (s * 0.5, -half - 0.035, rail_z - 0.25), "lamp", bevel_width=0.012))
        parts.append(box(f"marker{s}", (0.1, 0.03, 0.07), (s * (width / 2 - 0.12), -half - 0.035, rail_z - 0.25), "amber", bevel_width=0.012))
        parts.append(box(f"tail{s}", (0.26, 0.03, 0.07), (s * 0.55, half + 0.035, floor_z + 0.42), "amber", bevel_width=0.012))
    parts.append(box("grille", (0.6, 0.03, 0.1), (0, -half - 0.04, floor_z + 0.32), "trim", bevel_width=0.01))
    for seat_x in (-1, 1):
        for row in range(3):
            y = -0.6 + row * 0.95
            parts.append(box(f"cushion{seat_x}{row}", (0.5, 0.48, 0.1), (seat_x * 0.38, y, 0.86), "deep", bevel_width=0.04, segments=3))
            parts.append(box(f"seatback{seat_x}{row}", (0.5, 0.09, 0.56), (seat_x * 0.38, y + 0.29, 1.15), "deep", bevel_width=0.04, segments=3, rot=(math.radians(10), 0, 0)))
            parts.append(box(f"pedestal{seat_x}{row}", (0.3, 0.3, 0.24), (seat_x * 0.38, y, 0.7), "trim"))
    parts.append(box("dash", (width - 0.24, 0.34, 0.16), (0, -1.38, rail_z + 0.02), "trim", bevel_width=0.04, segments=3))
    parts.append(cylinder("column", 0.025, 0.42, (-0.38, -1.12, rail_z + 0.06), "steel", rot=(math.radians(-55), 0, 0), verts=8))
    parts.append(torus("steering", 0.16, 0.02, (-0.38, -0.98, rail_z + 0.18), "rubber", rot=(math.radians(-35), 0, 0), segments=20))
    front_y, rear_y = -1.3, half - 0.16
    screen_base = -half + 0.15
    rise = roof_z - rail_z
    run = front_y - screen_base
    lean = math.atan2(run, rise)
    for sx in (-1, 1):
        px = sx * (width / 2 - 0.05)
        for y in (front_y, 0.35, rear_y):
            parts.append(cylinder(f"post{sx}{y:.2f}", 0.024, rise, (px, y, (roof_z + rail_z) / 2), "steel", verts=10))
        parts.append(cylinder(f"strut{sx}", 0.02, math.hypot(rise, run), (px, (front_y + screen_base) / 2, (roof_z + rail_z) / 2), "steel", rot=(-lean, 0, 0), verts=8))
    canopy_len = rear_y - front_y + 0.3
    canopy_y = (rear_y + front_y) / 2
    parts.append(box("canopy", (width + 0.18, canopy_len, 0.05), (0, canopy_y, roof_z + 0.035), "solar", bevel_width=0.012))
    parts.append(box("canopy_frame", (width + 0.24, canopy_len + 0.06, 0.035), (0, canopy_y, roof_z), "trim", bevel_width=0.01))
    cells_x, cells_y = 6, 10
    for col in range(1, cells_x):
        parts.append(box(f"cellx{col}", (0.01, canopy_len - 0.06, 0.003), (-(width + 0.18) / 2 + col * (width + 0.18) / cells_x, canopy_y, roof_z + 0.061), "deep"))
    for row in range(1, cells_y):
        parts.append(box(f"celly{row}", (width + 0.14, 0.01, 0.003), (0, canopy_y - canopy_len / 2 + row * canopy_len / cells_y, roof_z + 0.061), "deep"))
    for wx in (-1, 1):
        for wy in WHEEL_Y:
            parts.extend(wheel(f"w{wx}{wy}", wx * (width / 2 - 0.1), wy, wx))
    body = join(parts, "cruiser_body")
    screen = prism("windscreen", [(screen_base, rail_z), (front_y, roof_z - 0.01), (front_y + 0.03, roof_z - 0.01), (screen_base + 0.03, rail_z)], width - 0.14, "glass", offset=-(width - 0.14) / 2)
    screen.name = "cruiser_glass"
    return [body, screen]


reset()
build_bay()
export(OUT / "garage-bay.glb", {"garage_bay"})
reset()
cruiser = build_cruiser()
export(OUT / "garage-cruiser.glb", {obj.name for obj in cruiser})
print("built", OUT)
