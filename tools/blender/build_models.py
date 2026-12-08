"""Build every model for A Rising Tide Raises All Boats and export GLBs.

Run headless from the repo root:
    /opt/blender/blender -b --factory-startup --python tools/blender/build_models.py

Optional: append `-- --sheet /path/models-sheet.png` to also render a contact
sheet of every model (Workbench, no GPU needed).

Conventions (match js/src/three-scene.js)
------------------------------------------
* Blender +Z up, the camera looks from -Y. The glTF exporter turns that into
  three.js +Y up with the front facing +Z.
* 1 unit = one container cell. A cell is 1.0 wide, 0.8 deep; the tank is
  1.25 tall. The table top is at z = 0.
* Soft-toon: every part is a flat named colour (no textures). three.js swaps
  each material for a MeshToonMaterial of the same colour. Materials whose
  name starts with "Glass" become see-through; "Glow" becomes unlit.
* Colour is never the only cue: each blocker has its own silhouette and
  pattern (hazard stripes, chevrons, crosshatch) and high lightness contrast.
"""
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "assets" / "models"
FPS = 24

CELL = 1.0
DEPTH = 0.8
HEIGHT = 1.25
BASE = 0.06

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def srgb(hexstr):
    h = hexstr.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255.0
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)


MATS = {}


def mat(name, hexstr, rough=0.7, metal=0.0, alpha=1.0):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    col = srgb(hexstr)
    m.diffuse_color = (col[0], col[1], col[2], alpha)
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = col
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if alpha < 1:
        b.inputs["Alpha"].default_value = alpha
        m.blend_method = "BLEND" if hasattr(m, "blend_method") else None
    MATS[name] = m
    return m


def link(obj, coll):
    for c in obj.users_collection:
        c.objects.unlink(obj)
    coll.objects.link(obj)


def finish(obj, m, coll, parent=None, smooth=False):
    if m is not None:
        obj.data.materials.clear()
        obj.data.materials.append(m)
    if smooth and hasattr(obj.data, "polygons"):
        obj.data.polygons.foreach_set("use_smooth", [True] * len(obj.data.polygons))
    link(obj, coll)
    if parent is not None:
        obj.parent = parent
    return obj


def apply(obj):
    bpy.context.view_layer.objects.active = obj
    for o in bpy.context.selected_objects:
        o.select_set(False)
    obj.select_set(True)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    obj.select_set(False)


def box(name, size, loc, m, coll, parent=None, bevel=0.0, rot=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = size
    if rot:
        o.rotation_euler = rot
    apply(o)
    if bevel > 0:
        md = o.modifiers.new("bevel", "BEVEL")
        md.width = bevel
        md.segments = 2
        md.limit_method = "ANGLE"
        bpy.ops.object.modifier_apply(modifier=md.name)
    return finish(o, m, coll, parent, smooth=bevel > 0)


def cyl(name, r, depth, loc, m, coll, parent=None, rot=None, verts=16, r2=None):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2, depth=depth, location=loc)
    o = bpy.context.active_object
    o.name = name
    if rot:
        o.rotation_euler = rot
    apply(o)
    return finish(o, m, coll, parent, smooth=True)


def sphere(name, r, loc, m, coll, parent=None, scale=(1, 1, 1), seg=16, rings=10):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=r, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    apply(o)
    return finish(o, m, coll, parent, smooth=True)


def lathe(name, profile, m, coll, parent=None, segs=24, loc=(0, 0, 0), cap_bottom=True, cap_top=False):
    """profile: list of (radius, z) from bottom to top."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rings = []
    for (r, z) in profile:
        ring = []
        for i in range(segs):
            a = 2 * math.pi * i / segs
            ring.append(bm.verts.new((r * math.cos(a), r * math.sin(a), z)))
        rings.append(ring)
    for k in range(len(rings) - 1):
        for i in range(segs):
            j = (i + 1) % segs
            bm.faces.new((rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]))
    if cap_bottom:
        bm.faces.new(list(reversed(rings[0])))
    if cap_top:
        bm.faces.new(rings[-1])
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    o.location = loc
    return finish(o, m, coll, parent, smooth=True)


def tube(name, points, radius, m, coll, parent=None, reso=6, bevel_res=2):
    cu = bpy.data.curves.new(name + "_c", "CURVE")
    cu.dimensions = "3D"
    cu.resolution_u = reso
    cu.bevel_depth = radius
    cu.bevel_resolution = bevel_res
    cu.fill_mode = "FULL"
    sp = cu.splines.new("BEZIER")
    sp.bezier_points.add(len(points) - 1)
    for bp, p in zip(sp.bezier_points, points):
        bp.co = Vector(p)
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    o = bpy.data.objects.new(name, cu)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    for s in bpy.context.selected_objects:
        s.select_set(False)
    o.select_set(True)
    bpy.ops.object.convert(target="MESH")
    o = bpy.context.active_object
    o.name = name
    return finish(o, m, coll, parent, smooth=True)


def prism(name, poly, thick, m, coll, parent=None, y=0.0, loc=(0, 0, 0)):
    """Extrude a 2D polygon given in the XZ plane, thickness along Y (toward camera)."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    front = [bm.verts.new((x, y - thick / 2, z)) for (x, z) in poly]
    back = [bm.verts.new((x, y + thick / 2, z)) for (x, z) in poly]
    bm.faces.new(front)
    bm.faces.new(list(reversed(back)))
    n = len(poly)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((front[i], back[i], back[j], front[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    o.location = loc
    return finish(o, m, coll, parent)


def empty(name, loc, coll, parent=None):
    o = bpy.data.objects.new(name, None)
    o.location = loc
    coll.objects.link(o)
    if parent is not None:
        o.parent = parent
    return o


def rebase(holder):
    """Children were placed in world coordinates; make them relative to the holder empty."""
    for ch in holder.children:
        ch.location = ch.location - holder.location


def clip_poly(poly, xmin, xmax, zmin, zmax):
    """Sutherland-Hodgman clip of a 2D polygon to a rectangle."""
    def clip(pts, inside, inter):
        out = []
        for i in range(len(pts)):
            a, b = pts[i - 1], pts[i]
            if inside(b):
                if not inside(a):
                    out.append(inter(a, b))
                out.append(b)
            elif inside(a):
                out.append(inter(a, b))
        return out
    def ix(x0):
        return lambda a, b: (x0, a[1] + (b[1] - a[1]) * (x0 - a[0]) / (b[0] - a[0]))
    def iz(z0):
        return lambda a, b: (a[0] + (b[0] - a[0]) * (z0 - a[1]) / (b[1] - a[1]), z0)
    pts = poly
    for inside, inter in ((lambda p: p[0] >= xmin, ix(xmin)), (lambda p: p[0] <= xmax, ix(xmax)),
                          (lambda p: p[1] >= zmin, iz(zmin)), (lambda p: p[1] <= zmax, iz(zmax))):
        if not pts:
            break
        pts = clip(pts, inside, inter)
    return pts


def circle_poly(r, n=20, cx=0.0, cz=0.0):
    return [(cx + r * math.cos(2 * math.pi * i / n), cz + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def new_coll(name):
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    return c


# ---------------------------------------------------------------------------
# Palette (Blender sRGB hexes; lightness contrast first, hue second)
# ---------------------------------------------------------------------------
def palette():
    return {
        "wood": mat("Wood", "#8A5A3C"), "woodDark": mat("WoodDark", "#5E3B26"),
        "frame": mat("Frame", "#9EC0FF", rough=0.4, metal=0.3), "slate": mat("Slate", "#1C2C46"),
        "glass": mat("Glass", "#CFE8FF", rough=0.05, alpha=0.18),
        "tick": mat("Tick", "#F4F8FF"), "tickDark": mat("TickDark", "#0E1A2C"),
        "wall": mat("WallPanel", "#5C6F8E"), "wallB": mat("WallPanelB", "#6E809E"), "wallLine": mat("WallMortar", "#2A3850"),
        "bolt": mat("Bolt", "#D8E2F2", rough=0.3, metal=0.6),
        "hazLight": mat("HazardLight", "#F2F2EE"), "hazDark": mat("HazardDark", "#141414"),
        "crack": mat("CrackDark", "#05070A"), "crackLine": mat("CrackLine", "#F7FBFF"), "seal": mat("SealDisc", "#DCE6F0", rough=0.3), "sealRim": mat("SealRim", "#1A2333"), "patch": mat("PatchPlate", "#C9D2DE", rough=0.5, metal=0.4),
        "amber": mat("NeckAmber", "#F5B94A"), "amberDark": mat("NeckChevron", "#3A2606"),
        "lid": mat("LidGrey", "#D9DEE7"), "lidRib": mat("LidRib", "#2B3240"),
        "ceramic": mat("JugCeramic", "#F3EEE2", rough=0.35), "jugBand": mat("JugBand", "#2AA7C9"),
        "jugWater": mat("JugWater", "#7EE7DF"), "jugInside": mat("JugInside", "#B9C4CF"),
        "suit": mat("DiverSuit", "#FF8A3D"), "suitDark": mat("DiverTrim", "#1A1F2B"),
        "skin": mat("Skin", "#E9B48A"), "lens": mat("MaskLens", "#E8FBFF", rough=0.05),
        "tank": mat("AirTank", "#9AA8BA", rough=0.3, metal=0.5), "fin": mat("Fin", "#F4F1E6"),
        "tool": mat("ToolSteel", "#BFC9D6", rough=0.3, metal=0.7), "toolGrip": mat("ToolGrip", "#E04848"),
        "cream": mat("Cream", "#F4F1E6"), "jetSuit": mat("JetSuit", "#F2F4F8"), "jetPack": mat("JetPack", "#3A4A66", metal=0.4),
        "visor": mat("Visor", "#1E2A3A", rough=0.1), "flame": mat("GlowFlame", "#FFD27A"),
        "flameCore": mat("GlowFlameCore", "#FFFFFF"),
        "sailWhite": mat("Sail", "#F7F5EE"), "mast": mat("Mast", "#6B4A32"), "waterline": mat("Waterline", "#1A1F2B"),
        "hullA": mat("HullIndividuals", "#E8584A"), "hullB": mat("HullFamilies", "#F0C24A"),
        "hullC": mat("HullTeams", "#F7F7F2"), "hullD": mat("HullCommunities", "#8E6CF0"),
        "hullE": mat("HullServices", "#3C82F0"), "cabin": mat("Cabin", "#FFFFFF"), "emblem": mat("Emblem", "#151A24"),
        "window": mat("Window", "#24344F"), "funnel": mat("Funnel", "#E8584A"), "trayMetal": mat("Tray", "#8C9AB0", metal=0.5, rough=0.4),
    }


# ---------------------------------------------------------------------------
# Models
# ---------------------------------------------------------------------------
def build_table(P):
    c = new_coll("table")
    root = empty("Table", (0, 0, 0), c)
    box("TableTop", (6.6, 2.2, 0.14), (0, 0.1, -0.07), P["wood"], c, root, bevel=0.02)
    for i in range(1, 8):  # plank grooves on the front edge and top
        x = -3.3 + i * 6.6 / 8
        box(f"Groove{i}", (0.012, 2.21, 0.01), (x, 0.1, 0.0), P["woodDark"], c, root)
    box("Apron", (6.2, 1.9, 0.14), (0, 0.1, -0.21), P["woodDark"], c, root)
    for sx in (-2.95, 2.95):
        for sy in (-0.75, 0.95):
            box(f"Leg{sx}{sy}", (0.18, 0.18, 1.3), (sx, sy, -0.79), P["woodDark"], c, root, bevel=0.02)
    return c


def build_tray(P):
    c = new_coll("tray")
    root = empty("Tray", (0, 0, 0), c)
    w, d, h, t = 0.7, 0.42, 0.09, 0.02
    box("TrayFloor", (w, d, t), (0, 0, t / 2), P["trayMetal"], c, root)
    box("TrayFront", (w, t, h), (0, -d / 2, h / 2), P["trayMetal"], c, root)
    box("TrayBack", (w, t, h), (0, d / 2, h / 2), P["trayMetal"], c, root)
    box("TrayL", (t, d, h), (-w / 2, 0, h / 2), P["trayMetal"], c, root)
    box("TrayR", (t, d, h), (w / 2, 0, h / 2), P["trayMetal"], c, root)
    # lightness stripe on the front lip so the tray reads against the table
    box("TrayLip", (w + 0.01, t + 0.004, 0.018), (0, -d / 2, h - 0.01), P["tick"], c, root)
    return c


def build_tank(P):
    c = new_coll("tank")
    root = empty("Tank", (0, 0, 0), c)
    W = CELL * 5
    g = 0.016
    box("Plinth", (W + 0.16, DEPTH + 0.16, BASE), (0, 0, BASE / 2), P["slate"], c, root, bevel=0.015)
    box("PlinthEdge", (W + 0.17, 0.02, 0.014), (0, -(DEPTH + 0.16) / 2, BASE - 0.008), P["frame"], c, root)
    box("GlassFront", (W, g, HEIGHT), (0, -DEPTH / 2, BASE + HEIGHT / 2), P["glass"], c, root)
    box("GlassBack", (W, g, HEIGHT), (0, DEPTH / 2, BASE + HEIGHT / 2), P["glass"], c, root)
    box("GlassLeft", (g, DEPTH, HEIGHT), (-W / 2, 0, BASE + HEIGHT / 2), P["glass"], c, root)
    box("GlassRight", (g, DEPTH, HEIGHT), (W / 2, 0, BASE + HEIGHT / 2), P["glass"], c, root)
    r = 0.04
    top = BASE + HEIGHT
    for y in (-DEPTH / 2, DEPTH / 2):
        box(f"RimX{y}", (W + r, r, r), (0, y, top), P["frame"], c, root, bevel=0.008)
    for x in (-W / 2, W / 2):
        box(f"RimY{x}", (r, DEPTH + r, r), (x, 0, top), P["frame"], c, root, bevel=0.008)
        for y in (-DEPTH / 2, DEPTH / 2):
            box(f"Post{x}{y}", (r, r, HEIGHT), (x, y, BASE + HEIGHT / 2), P["frame"], c, root, bevel=0.008)
    # Level ticks on the front glass, at the left edge of every cell.
    for cell in range(5):
        x0 = -W / 2 + cell * CELL + 0.05
        for k in range(1, 8):
            frac = k / 8
            long = k % 2 == 0
            box(f"Tick{cell}_{k}", (0.09 if long else 0.05, 0.006, 0.012),
                (x0 + (0.045 if long else 0.025), -DEPTH / 2 - 0.012, BASE + 0.02 + frac * (HEIGHT - 0.04)),
                P["tick"], c, root)
        # divider slot marks in the plinth (where the walls stand)
        if cell > 0:
            box(f"Slot{cell}", (0.08, DEPTH, 0.012), (-W / 2 + cell * CELL, 0, BASE + 0.002), P["tickDark"], c, root)
    return c


def chunk_yz(name, quad, t, m, coll, parent):
    """A wall chunk: a quad in the YZ plane, extruded through the wall (X).
    The object origin is the chunk centre, so it can tumble and shrink on its own."""
    cy = sum(p[0] for p in quad) / len(quad)
    cz = sum(p[1] for p in quad) / len(quad)
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    a = [bm.verts.new((-t / 2, y - cy, z - cz)) for (y, z) in quad]
    b = [bm.verts.new((t / 2, y - cy, z - cz)) for (y, z) in quad]
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    n = len(quad)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    o.location = (0, cy, cz)
    return finish(o, m, coll, parent)


def build_divider(P):
    """A stone wall made of irregular chunks over a dark core.

    The scene opens the gaps between chunks (dark cracks over the core) as the
    divers chip away, then lets the chunks tumble into rubble on the tank floor.
    """
    import random
    rng = random.Random(11)
    c = new_coll("divider")
    root = empty("Divider", (0, 0, 0), c)
    t = 0.06
    h = HEIGHT - 0.06
    d = DEPTH - 0.03
    rows, cols = 7, 3
    grid = {}
    for r in range(rows + 1):
        for k in range(cols + 1):
            y = -d / 2 + d * k / cols
            z = h * r / rows
            if 0 < k < cols:
                y += rng.uniform(-0.07, 0.07)
            if 0 < r < rows:
                z += rng.uniform(-0.05, 0.05)
            grid[(r, k)] = (y, z)
    for r in range(rows):
        for k in range(cols):
            quad = [grid[(r, k)], grid[(r, k + 1)], grid[(r + 1, k + 1)], grid[(r + 1, k)]]
            chunk_yz(f"Chunk_{r}_{k}", quad, t, P["wall"] if (r + k) % 2 else P["wallB"], c, root)
    box("WallCore", (t - 0.012, d - 0.02, h - 0.02), (0, 0, h / 2), P["wallLine"], c, root)
    cap = empty("Cap", (0, 0, h + 0.02), c, root)
    box("CapTop", (t + 0.03, d + 0.02, 0.04), (0, 0, h + 0.02), P["frame"], c, cap, bevel=0.008)
    rebase(cap)
    return c


def build_leak(P):
    """A spider crack in the front glass, and the round seal that repairs it.

    The crack is bright white lines over a dark shadow line (lightness contrast
    on the teal water, no colour needed). The scene shrinks the crack closed and
    pops the seal in as the diver works on it.
    """
    c = new_coll("leak")
    root = empty("Leak", (0, 0, 0), c)
    crack = empty("Crack", (0, 0, 0), c, root)
    import random
    rng = random.Random(7)

    def seg(name, a, b, w):
        ax, az = a
        bx, bz = b
        dx, dz = bx - ax, bz - az
        length = math.hypot(dx, dz)
        ang = math.atan2(dz, dx)
        mid = ((ax + bx) / 2, (az + bz) / 2)
        box(name + "Dark", (length + w, 0.006, w * 2.2), (mid[0], 0.004, mid[1]), P["crack"], c, crack, rot=(0, -ang, 0))
        box(name, (length, 0.008, w), (mid[0], -0.002, mid[1]), P["crackLine"], c, crack, rot=(0, -ang, 0))

    n = 8
    tips = []
    for i in range(n):
        ang = 2 * math.pi * (i + rng.uniform(-0.25, 0.25)) / n
        r = 0.015
        pt = (r * math.cos(ang), r * math.sin(ang))
        pts = [pt]
        for k in range(3):
            r += rng.uniform(0.045, 0.07)
            ang += rng.uniform(-0.35, 0.35)
            pts.append((r * math.cos(ang), r * math.sin(ang)))
        for k in range(len(pts) - 1):
            seg(f"Branch{i}_{k}", pts[k], pts[k + 1], 0.009 - k * 0.002)
        tips.append(pts)
    # Web rings between neighbouring branches.
    for ring in (1, 2):
        for i in range(n):
            a = tips[i][ring]
            b = tips[(i + 1) % n][ring]
            if rng.random() < 0.8:
                seg(f"Web{ring}_{i}", a, b, 0.005)
    prism("Hole", [(0.022 * math.cos(t) * (1 + 0.25 * math.sin(3 * t)), 0.022 * math.sin(t) * (1 + 0.25 * math.sin(3 * t))) for t in [k * math.pi / 7 for k in range(14)]],
          0.012, P["crack"], c, crack, y=-0.003)
    # The seal: a round, frosted repair disc with a dark rim and four rivets.
    seal = empty("Seal", (0, 0, 0), c, root)
    prism("SealDisc", circle_poly(0.13, 32), 0.012, P["seal"], c, seal, y=-0.008)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.13, minor_radius=0.013, major_segments=32, minor_segments=8, location=(0, -0.01, 0), rotation=(math.pi / 2, 0, 0))
    rim = bpy.context.active_object
    rim.name = "SealRim"
    apply(rim)
    finish(rim, P["sealRim"], c, seal, smooth=True)
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        sphere(f"SealRivet{k}", 0.014, (0.085 * math.cos(a), -0.016, 0.085 * math.sin(a)), P["sealRim"], c, seal, seg=8, rings=6)
    return c


def build_neck(P):
    c = new_coll("neck")
    root = empty("Neck", (0, 0, 0), c)
    w, d, t = CELL - 0.04, DEPTH - 0.02, 0.05
    box("NeckPlate", (w, d, t), (0, 0, t / 2), P["amber"], c, root, bevel=0.01)
    # chevron pattern on the plate (dark V bands pointing at the neck)
    for k, off in enumerate((0.16, 0.30, 0.42)):
        for side in (-1, 1):
            box(f"Chev{k}{side}", (0.2, 0.035, 0.012), (side * off, -d / 2 + 0.08, t + 0.004), P["amberDark"], c, root,
                rot=(0, 0, math.radians(35 * side)))
            box(f"ChevB{k}{side}", (0.2, 0.035, 0.012), (side * off, d / 2 - 0.08, t + 0.004), P["amberDark"], c, root,
                rot=(0, 0, math.radians(-35 * side)))
    # The pinched neck itself: a funnel that narrows to a slot, an hourglass
    prof = [(0.2, t), (0.17, t + 0.04), (0.06, t + 0.14), (0.028, t + 0.2), (0.06, t + 0.26), (0.18, t + 0.34), (0.2, t + 0.36)]
    lathe("NeckFunnel", prof, P["amber"], c, root, segs=28, cap_bottom=False)
    lathe("NeckFunnelInner", [(r * 0.86, z) for (r, z) in prof], P["amberDark"], c, root, segs=28, cap_bottom=False)
    for k, z in enumerate((t + 0.1, t + 0.3)):
        lathe(f"NeckBand{k}", [(0.0, z - 0.012), (0.0, z + 0.012)], None, c, root)  # placeholder removed below
    for o in list(c.objects):
        if o.name.startswith("NeckBand"):
            bpy.data.objects.remove(o, do_unlink=True)
    cyl("NeckRing", 0.205, 0.03, (0, 0, t + 0.36), P["amberDark"], c, root, verts=28)
    # lifting eyes for the jetpacks
    for side in (-1, 1):
        tube(f"Eye{side}", [(side * 0.36, -0.06, t), (side * 0.36, 0, t + 0.08), (side * 0.36, 0.06, t)], 0.012, P["amberDark"], c, root)
    return c


def build_lid(P):
    c = new_coll("lid")
    root = empty("Lid", (0, 0, 0), c)
    w, d, t = CELL + 0.06, DEPTH + 0.06, 0.06
    box("LidSlab", (w, d, t), (0, 0, t / 2), P["lid"], c, root, bevel=0.015)
    box("LidSkirtF", (w, 0.02, 0.08), (0, -d / 2, -0.02), P["lidRib"], c, root)
    box("LidSkirtB", (w, 0.02, 0.08), (0, d / 2, -0.02), P["lidRib"], c, root)
    # Crosshatch ribs on top: a dark grid on the light slab.
    for i in range(-3, 4):
        box(f"RibA{i}", (0.022, d - 0.06, 0.02), (i * 0.13, 0, t + 0.008), P["lidRib"], c, root)
    for j in range(-2, 3):
        box(f"RibB{j}", (w - 0.06, 0.022, 0.02), (0, j * 0.15, t + 0.008), P["lidRib"], c, root)
    # Handle: an arched bar with two feet.
    tube("Handle", [(-0.2, 0, t + 0.01), (-0.15, 0, t + 0.15), (0.15, 0, t + 0.15), (0.2, 0, t + 0.01)], 0.028, P["lidRib"], c, root)
    for side in (-1, 1):
        cyl(f"HandleFoot{side}", 0.045, 0.03, (side * 0.2, 0, t + 0.015), P["lidRib"], c, root, verts=14)
    return c


def build_jug(P):
    c = new_coll("jug")
    # The pivot sits at the spout tip so tilting pours from the lip.
    pivot = empty("JugPivot", (0, 0, 0), c)
    body = empty("JugBody", (-0.25, 0, -0.42), c, pivot)
    prof = [(0.0, 0.0), (0.15, 0.0), (0.19, 0.04), (0.23, 0.14), (0.24, 0.24), (0.21, 0.34), (0.17, 0.4), (0.18, 0.44), (0.185, 0.45)]
    lathe("JugShell", prof, P["ceramic"], c, body, segs=32)
    lathe("JugInner", [(r * 0.9, z + 0.01) for (r, z) in prof[2:]], P["jugInside"], c, body, segs=32, cap_bottom=False)
    lathe("JugBand", [(0.243, 0.2), (0.245, 0.24), (0.243, 0.28)], P["jugBand"], c, body, segs=32, cap_bottom=False)
    lathe("JugBand2", [(0.236, 0.31), (0.232, 0.33)], P["jugBand"], c, body, segs=32, cap_bottom=False)
    cyl("JugWater", 0.16, 0.01, (0, 0, 0.38), P["jugWater"], c, body, verts=28)
    # Spout: a pinched lip pulled out toward +X.
    sp = [(0.16, -0.06, 0.38), (0.16, 0.06, 0.38), (0.27, 0.035, 0.44), (0.27, -0.035, 0.44)]
    me = bpy.data.meshes.new("Spout")
    bm = bmesh.new()
    lo = [bm.verts.new(v) for v in sp]
    hi = [bm.verts.new((v[0], v[1], v[2] + 0.04)) for v in sp]
    bm.faces.new(lo)
    bm.faces.new(list(reversed(hi)))
    for i in range(4):
        j = (i + 1) % 4
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    spo = bpy.data.objects.new("Spout", me)
    bpy.context.collection.objects.link(spo)
    finish(spo, P["ceramic"], c, body)
    # Handle on the far side (-X).
    tube("JugHandle", [(-0.2, 0, 0.36), (-0.36, 0, 0.36), (-0.37, 0, 0.16), (-0.22, 0, 0.1)], 0.032, P["ceramic"], c, body)
    tube("JugHandleBand", [(-0.33, 0, 0.32), (-0.37, 0, 0.26), (-0.36, 0, 0.2)], 0.036, P["jugBand"], c, body, reso=4)
    body.location = (-0.27, 0, -0.46)
    # Pour clip: tilt the pivot so the top swings toward the spout (+X).
    pivot.rotation_mode = "XYZ"
    act = bpy.data.actions.new("Pour")
    pivot.animation_data_create()
    pivot.animation_data.action = act
    for f, deg in ((0, 0), (8, 30), (18, 72), (24, 82)):
        pivot.rotation_euler = (0, math.radians(deg), 0)
        pivot.keyframe_insert("rotation_euler", frame=f)
    track = pivot.animation_data.nla_tracks.new()
    track.name = "Pour"
    strip = track.strips.new("Pour", 0, act)
    strip.name = "Pour"
    pivot.animation_data.action = None
    pivot.rotation_euler = (0, 0, 0)
    return c


def limb(name, p0, p1, r0, r1, m, coll, parent=None, verts=12):
    """A tapered limb segment from p0 (radius r0) to p1 (radius r1)."""
    a, b = Vector(p0), Vector(p1)
    d = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r0, radius2=r1, depth=d.length, location=(a + b) / 2)
    o = bpy.context.active_object
    o.name = name
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    apply(o)
    return finish(o, m, coll, parent, smooth=True)


def plate_xy(name, poly, thick, loc, rot_y, m, coll, parent=None, rot_x=0.0):
    """A flat blade: polygon in the XY plane, thin along Z, then pitched about Y."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    lo = [bm.verts.new((x, y, -thick / 2)) for (x, y) in poly]
    hi = [bm.verts.new((x, y, thick / 2)) for (x, y) in poly]
    bm.faces.new(list(reversed(lo)))
    bm.faces.new(hi)
    n = len(poly)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (rot_x, rot_y, 0)
    apply(o)
    return finish(o, m, coll, parent, smooth=True)


def build_diver(P):
    """A human diver: hood, tan face, big mask, tank, kicking legs, a hammer.

    Swim frame: forward +X, up +Z, belly down. The whole body is pitched head-up
    about 35 degrees so the silhouette is a diagonal (narrow, not a flat tube);
    the scene also turns it about 30 degrees toward the camera.
    """
    c = new_coll("diver")
    root = empty("Diver", (0, 0, 0), c)
    body = empty("Body", (0, 0, 0), c, root)
    body.rotation_euler = (0, math.radians(-32), 0)
    suit, trim, dark, skin = P["suit"], P["cream"], P["suitDark"], P["skin"]
    # Torso, belt and a pale side stripe that reads in profile.
    sphere("Torso", 0.1, (0.05, 0, 0), suit, c, body, scale=(1.5, 0.9, 0.82))
    for side in (-1, 1):
        box(f"SideStripe{side}", (0.2, 0.012, 0.022), (0.07, side * 0.088, 0.005), trim, c, body, bevel=0.004)
    box("Belt", (0.03, 0.19, 0.16), (-0.06, 0, 0), dark, c, body, bevel=0.01)
    box("BeltBuckle", (0.034, 0.05, 0.05), (-0.06, -0.09, 0), P["bolt"], c, body, bevel=0.006)
    # Head: dark hood behind, tan face in front, strap, big mask, red snorkel.
    sphere("Hood", 0.08, (0.215, 0, 0.03), dark, c, body, seg=14, rings=9)
    sphere("Face", 0.07, (0.26, 0, 0.022), skin, c, body, seg=14, rings=9)
    cyl("MaskStrap", 0.081, 0.014, (0.235, 0, 0.045), dark, c, body, rot=(0, math.pi / 2, 0), verts=16)
    box("MaskFrame", (0.05, 0.14, 0.08), (0.315, 0, 0.035), dark, c, body, bevel=0.014)
    box("MaskLens", (0.036, 0.115, 0.058), (0.335, 0, 0.035), P["lens"], c, body, bevel=0.012)
    box("MaskGlint", (0.006, 0.026, 0.034), (0.355, -0.03, 0.042), P["tick"], c, body)
    limb("SnorkelA", (0.2, -0.082, 0.05), (0.17, -0.094, 0.17), 0.012, 0.012, P["toolGrip"], c, body, verts=8)
    sphere("SnorkelTop", 0.018, (0.168, -0.094, 0.178), P["toolGrip"], c, body, seg=8, rings=6)
    # Tank on the back with straps, valve and a hose to the mouth.
    cyl("AirTank", 0.056, 0.3, (0.0, 0, 0.125), P["tank"], c, body, rot=(0, math.pi / 2, 0), verts=16)
    for xx in (-0.07, 0.07):
        cyl(f"TankStrap{xx}", 0.059, 0.022, (xx, 0, 0.125), dark, c, body, rot=(0, math.pi / 2, 0), verts=16)
    sphere("TankCap", 0.056, (-0.15, 0, 0.125), P["tank"], c, body, seg=14, rings=8)
    cyl("Valve", 0.022, 0.05, (0.155, 0, 0.125), P["bolt"], c, body, rot=(0, math.pi / 2, 0), verts=10)
    tube("Hose", [(0.17, 0, 0.13), (0.2, 0.05, 0.1), (0.26, 0.052, 0.03)], 0.01, dark, c, body, reso=5)
    # Far arm (away from camera): reaching forward.
    limb("FarUpperArm", (0.13, 0.09, 0.0), (0.2, 0.125, -0.05), 0.04, 0.034, suit, c, body)
    limb("FarForearm", (0.2, 0.125, -0.05), (0.28, 0.105, -0.075), 0.032, 0.027, suit, c, body)
    sphere("FarGlove", 0.034, (0.295, 0.1, -0.08), dark, c, body, seg=10, rings=7)
    # Legs and fins (an empty at the hips so the scene can flutter them).
    legs = empty("Fins", (-0.09, 0, 0), c, body)
    # near leg: bent knee, a kick
    limb("NearThigh", (-0.09, -0.05, 0.0), (-0.2, -0.055, -0.07), 0.052, 0.042, suit, c, legs)
    sphere("NearKnee", 0.045, (-0.2, -0.055, -0.07), suit, c, legs, seg=10, rings=7)
    limb("NearShin", (-0.2, -0.055, -0.07), (-0.31, -0.05, -0.01), 0.04, 0.03, suit, c, legs)
    sphere("NearBoot", 0.036, (-0.315, -0.05, -0.008), dark, c, legs, seg=10, rings=7)
    plate_xy("NearFin", [(0.0, -0.028), (-0.06, -0.06), (-0.17, -0.085), (-0.215, -0.02), (-0.215, 0.02), (-0.17, 0.085), (-0.06, 0.06), (0.0, 0.028)],
             0.016, (-0.33, -0.05, 0.0), math.radians(22), P["fin"], c, legs, rot_x=math.radians(58))
    plate_xy("NearFinStripe", [(-0.07, -0.012), (-0.2, -0.012), (-0.2, 0.012), (-0.07, 0.012)], 0.02, (-0.33, -0.05, 0.0), math.radians(22), dark, c, legs, rot_x=math.radians(58))
    # far leg: stretched back
    limb("FarThigh", (-0.09, 0.05, 0.0), (-0.22, 0.055, 0.02), 0.05, 0.04, suit, c, legs)
    limb("FarShin", (-0.22, 0.055, 0.02), (-0.34, 0.055, 0.05), 0.04, 0.03, suit, c, legs)
    sphere("FarBoot", 0.036, (-0.345, 0.055, 0.052), dark, c, legs, seg=10, rings=7)
    plate_xy("FarFin", [(0.0, -0.028), (-0.06, -0.06), (-0.17, -0.085), (-0.215, -0.02), (-0.215, 0.02), (-0.17, 0.085), (-0.06, 0.06), (0.0, 0.028)],
             0.016, (-0.36, 0.055, 0.052), math.radians(-8), P["fin"], c, legs, rot_x=math.radians(-48))
    plate_xy("FarFinStripe", [(-0.07, -0.012), (-0.2, -0.012), (-0.2, 0.012), (-0.07, 0.012)], 0.02, (-0.36, 0.055, 0.052), math.radians(-8), dark, c, legs, rot_x=math.radians(-48))
    # Near arm with the hammer (an empty at the shoulder so it can swing).
    arm = empty("Arm", (0.13, -0.09, -0.01), c, body)
    limb("UpperArm", (0.13, -0.09, -0.01), (0.19, -0.135, -0.1), 0.042, 0.035, suit, c, arm)
    sphere("Elbow", 0.036, (0.19, -0.135, -0.1), suit, c, arm, seg=10, rings=7)
    limb("Forearm", (0.19, -0.135, -0.1), (0.3, -0.125, -0.14), 0.034, 0.029, suit, c, arm)
    sphere("Glove", 0.037, (0.315, -0.125, -0.145), dark, c, arm, seg=10, rings=7)
    limb("HammerHandle", (0.315, -0.125, -0.145), (0.43, -0.125, -0.02), 0.016, 0.014, P["toolGrip"], c, arm, verts=8)
    box("HammerHead", (0.06, 0.06, 0.13), (0.435, -0.125, -0.005), P["tool"], c, arm, bevel=0.012)
    box("HammerFace", (0.065, 0.065, 0.03), (0.435, -0.125, 0.07), dark, c, arm, bevel=0.008)
    rebase(legs)
    rebase(arm)
    return c


def build_jetpack(P):
    c = new_coll("jetpack")
    root = empty("Jetpack", (0, 0, 0), c)
    # Upright, origin at the feet.
    sphere("JetBody", 0.075, (0, 0, 0.17), P["jetSuit"], c, root, scale=(1, 0.9, 1.35))
    for side in (-1, 1):
        cyl(f"JetLeg{side}", 0.028, 0.12, (side * 0.035, 0, 0.06), P["jetSuit"], c, root, verts=10)
        sphere(f"JetBoot{side}", 0.034, (side * 0.035, -0.01, 0.0), P["suitDark"], c, root, scale=(1, 1.3, 0.7))
        # arms raised to grab what they lift
        tube(f"JetArm{side}", [(side * 0.07, 0, 0.22), (side * 0.12, 0, 0.3), (side * 0.11, 0, 0.38)], 0.022, P["jetSuit"], c, root)
        sphere(f"JetGlove{side}", 0.028, (side * 0.11, 0, 0.39), P["suitDark"], c, root)
    sphere("Helmet", 0.075, (0, 0, 0.32), P["jetSuit"], c, root)
    sphere("JetVisor", 0.06, (0, -0.035, 0.325), P["visor"], c, root, scale=(1.05, 0.7, 0.75))
    box("VisorShine", (0.04, 0.01, 0.012), (-0.02, -0.08, 0.35), P["lens"], c, root)
    box("PackFrame", (0.12, 0.06, 0.16), (0, 0.08, 0.2), P["jetPack"], c, root, bevel=0.012)
    for side in (-1, 1):
        cyl(f"Canister{side}", 0.035, 0.2, (side * 0.045, 0.11, 0.19), P["jetPack"], c, root, verts=12)
        cyl(f"Nozzle{side}", 0.03, 0.04, (side * 0.045, 0.11, 0.07), P["suitDark"], c, root, verts=12, r2=0.022)
    flame = empty("Flame", (0, 0.11, 0.05), c, root)
    for side in (-1, 1):
        cyl(f"FlameOuter{side}", 0.026, 0.14, (side * 0.045, 0.11, -0.02), P["flame"], c, flame, verts=10, r2=0.003, rot=(math.pi, 0, 0))
        cyl(f"FlameCore{side}", 0.013, 0.08, (side * 0.045, 0.11, 0.01), P["flameCore"], c, flame, verts=8, r2=0.002, rot=(math.pi, 0, 0))
    rebase(flame)
    return c


def hull(name, length, width, depth, m, wl, c, parent, x=0.0, y=0.0, bow=0.6):
    """A rounded hull: lathe-like loft with a pointed bow toward +X."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    nx, nz = 12, 5
    rows = []
    for i in range(nx + 1):
        u = i / nx
        xx = -length / 2 + u * length
        taper = 1.0 if u < bow else math.cos((u - bow) / (1 - bow) * math.pi / 2)
        taper = max(taper, 0.04)
        stern = 0.75 + 0.25 * min(1, u / 0.15)
        row = []
        for k in range(nz + 1):
            v = k / nz  # 0 deck edge front -> 1 deck edge back, around the keel
            a = math.pi * v
            yy = -math.cos(a) * width / 2 * taper * stern
            zz = -math.sin(a) * depth * (0.55 + 0.45 * taper)
            row.append(bm.verts.new((x + xx, y + yy, zz + depth * 0.45)))
        rows.append(row)
    for i in range(nx):
        for k in range(nz):
            bm.faces.new((rows[i][k], rows[i + 1][k], rows[i + 1][k + 1], rows[i][k + 1]))
    bm.faces.new([rows[0][k] for k in range(nz + 1)])
    deck = [rows[i][0] for i in range(nx + 1)] + [rows[i][nz] for i in range(nx, -1, -1)]
    bm.faces.new(deck)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    finish(o, m, c, parent, smooth=True)
    # waterline band (dark) at z ~ 0
    box(name + "_WL", (length * 0.86, width * 0.9 + 0.012, 0.03), (x - length * 0.04, y, 0.0), wl, c, parent)
    return o


def sail_with_emblem(prefix, P, c, parent, x, base_z, height, width, emblem):
    tri = [(x, base_z), (x, base_z + height), (x + width, base_z + 0.02)]
    prism(prefix + "Sail", tri, 0.012, P["sailWhite"], c, parent)
    cx, cz = x + width * 0.34, base_z + height * 0.34
    s = min(height, width) * 0.16
    shapes = []
    if emblem == "dot":
        shapes = [circle_poly(s * 1.1, 18, cx, cz)]
    elif emblem == "house":
        shapes = [[(cx - s, cz - s), (cx + s, cz - s), (cx + s, cz + s * 0.3), (cx, cz + s * 1.3), (cx - s, cz + s * 0.3)]]
    elif emblem == "three":
        shapes = [circle_poly(s * 0.5, 12, cx - s * 0.75, cz - s * 0.5), circle_poly(s * 0.5, 12, cx + s * 0.75, cz - s * 0.5),
                  circle_poly(s * 0.5, 12, cx, cz + s * 0.7)]
    elif emblem == "ring":
        shapes = [circle_poly(s * 0.32, 10, cx + s * math.cos(a), cz + s * math.sin(a)) for a in [i * math.pi / 3 for i in range(6)]]
    elif emblem == "plus":
        w = s * 0.42
        shapes = [[(cx - w, cz - s * 1.1), (cx + w, cz - s * 1.1), (cx + w, cz - w), (cx + s * 1.1, cz - w), (cx + s * 1.1, cz + w),
                   (cx + w, cz + w), (cx + w, cz + s * 1.1), (cx - w, cz + s * 1.1), (cx - w, cz + w), (cx - s * 1.1, cz + w),
                   (cx - s * 1.1, cz - w), (cx - w, cz - w)]]
    for i, poly in enumerate(shapes):
        prism(f"{prefix}Emblem{i}", poly, 0.022, P["emblem"], c, parent)


def build_boats(P):
    out = []
    # Individuals: a dinghy with one sail, emblem a single dot.
    c = new_coll("boat_individuals"); r = empty("Boat_Individuals", (0, 0, 0), c)
    hull("Hull", 0.42, 0.17, 0.09, P["hullA"], P["waterline"], c, r)
    cyl("Mast", 0.01, 0.34, (-0.04, 0, 0.21), P["mast"], c, r, verts=8)
    sail_with_emblem("A", P, c, r, -0.035, 0.08, 0.3, 0.2, "dot")
    out.append(c)
    # Families: a cabin sailboat, emblem a house.
    c = new_coll("boat_families"); r = empty("Boat_Families", (0, 0, 0), c)
    hull("Hull", 0.5, 0.2, 0.1, P["hullB"], P["waterline"], c, r)
    box("Cabin", (0.16, 0.12, 0.07), (-0.08, 0, 0.08), P["cabin"], c, r, bevel=0.012)
    for wx in (-0.12, -0.05):
        box(f"Win{wx}", (0.03, 0.124, 0.025), (wx, 0, 0.085), P["window"], c, r)
    cyl("Mast", 0.011, 0.4, (0.03, 0, 0.25), P["mast"], c, r, verts=8)
    sail_with_emblem("B", P, c, r, 0.035, 0.1, 0.34, 0.2, "house")
    prism("Jib", [(0.025, 0.1), (0.025, 0.4), (-0.12, 0.13)], 0.01, P["sailWhite"], c, r)
    out.append(c)
    # Teams: a catamaran (two hulls), emblem three dots.
    c = new_coll("boat_teams"); r = empty("Boat_Teams", (0, 0, 0), c)
    for yy in (-0.09, 0.09):
        hull(f"Hull{yy}", 0.48, 0.08, 0.07, P["hullC"], P["waterline"], c, r, y=yy, bow=0.7)
    box("Deck", (0.3, 0.24, 0.025), (-0.02, 0, 0.055), P["emblem"], c, r)
    cyl("Mast", 0.011, 0.42, (-0.02, 0, 0.27), P["mast"], c, r, verts=8)
    sail_with_emblem("C", P, c, r, -0.015, 0.09, 0.38, 0.22, "three")
    out.append(c)
    # Communities: a ferry with a long cabin and a flag, emblem a ring of dots.
    c = new_coll("boat_communities"); r = empty("Boat_Communities", (0, 0, 0), c)
    hull("Hull", 0.56, 0.22, 0.1, P["hullD"], P["waterline"], c, r, bow=0.75)
    box("Cabin", (0.34, 0.16, 0.09), (-0.03, 0, 0.09), P["cabin"], c, r, bevel=0.012)
    for wx in (-0.15, -0.08, -0.01, 0.06):
        box(f"Win{wx}", (0.035, 0.164, 0.03), (wx, 0, 0.1), P["window"], c, r)
    box("Roof", (0.36, 0.18, 0.02), (-0.03, 0, 0.145), P["hullD"], c, r)
    cyl("FlagPole", 0.008, 0.26, (-0.14, 0, 0.27), P["mast"], c, r, verts=8)
    prism("Flag", [(-0.135, 0.3), (-0.135, 0.4), (0.03, 0.4), (0.03, 0.3)], 0.01, P["sailWhite"], c, r)
    for i, a in enumerate([k * math.pi / 3 for k in range(6)]):
        prism(f"FlagDot{i}", circle_poly(0.009, 8, -0.052 + 0.03 * math.cos(a), 0.35 + 0.03 * math.sin(a)), 0.018, P["emblem"], c, r)
    out.append(c)
    # Services: a tug with a funnel and a flag with a plus.
    c = new_coll("boat_services"); r = empty("Boat_Services", (0, 0, 0), c)
    hull("Hull", 0.5, 0.22, 0.11, P["hullE"], P["waterline"], c, r, bow=0.65)
    box("Wheelhouse", (0.14, 0.14, 0.12), (-0.02, 0, 0.11), P["cabin"], c, r, bevel=0.012)
    box("WhWin", (0.1, 0.144, 0.035), (-0.02, 0, 0.13), P["window"], c, r)
    cyl("Funnel", 0.035, 0.12, (-0.14, 0, 0.14), P["funnel"], c, r, verts=12)
    box("FunnelBand", (0.074, 0.074, 0.02), (-0.14, 0, 0.18), P["emblem"], c, r)
    for k in range(4):  # fenders: tyres along the side, a tug's silhouette
        cyl(f"Fender{k}", 0.022, 0.02, (-0.15 + k * 0.09, -0.11, 0.03), P["emblem"], c, r, rot=(math.pi / 2, 0, 0), verts=10)
    cyl("FlagPole", 0.008, 0.26, (0.06, 0, 0.25), P["mast"], c, r, verts=8)
    prism("Flag", [(0.065, 0.28), (0.065, 0.38), (0.2, 0.38), (0.2, 0.28)], 0.01, P["sailWhite"], c, r)
    w, s, cx, cz = 0.012, 0.035, 0.132, 0.33
    prism("Plus", [(cx - w, cz - s), (cx + w, cz - s), (cx + w, cz - w), (cx + s, cz - w), (cx + s, cz + w), (cx + w, cz + w),
                   (cx + w, cz + s), (cx - w, cz + s), (cx - w, cz + w), (cx - s, cz + w), (cx - s, cz - w), (cx - w, cz - w)],
          0.018, P["emblem"], c, r)
    out.append(c)
    return out


# ---------------------------------------------------------------------------
# Export and sheet
# ---------------------------------------------------------------------------
def tri_count(coll):
    n = 0
    for o in coll.all_objects:
        if o.type == "MESH":
            n += sum(len(p.vertices) - 2 for p in o.data.polygons)
    return n


def export(coll, filename, animations=False):
    for o in bpy.context.selected_objects:
        o.select_set(False)
    for o in coll.all_objects:
        o.select_set(True)
    path = OUT / filename
    bpy.ops.export_scene.gltf(
        filepath=str(path), export_format="GLB", use_selection=True, export_apply=True,
        export_yup=True, export_cameras=False, export_lights=False, export_materials="EXPORT",
        export_texcoords=False, export_normals=True, export_animations=animations,
        export_animation_mode="NLA_TRACKS" if animations else "ACTIONS", export_extras=False,
        export_copyright="A Rising Tide Raises All Boats",
    )
    print(f"exported {filename}: {path.stat().st_size} bytes, {tri_count(coll)} tris")


def render_sheet(colls, path):
    """Contact sheet: every model fitted into its own grid cell, with its name."""
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    sh = scene.display.shading
    sh.light = "STUDIO"
    sh.color_type = "MATERIAL"
    sh.show_shadows = False
    sh.show_cavity = True
    sh.cavity_type = "BOTH"
    sh.show_object_outline = True
    sh.object_outline_color = (0.02, 0.03, 0.06)
    try:
        scene.view_settings.view_transform = "Standard"
    except Exception:
        pass
    world = bpy.data.worlds.new("SheetWorld")
    world.color = (0.035, 0.06, 0.11)
    scene.world = world
    sh.background_type = "WORLD"
    cols, cell = 5, 1.25
    rows = (len(colls) + cols - 1) // cols
    scene.render.resolution_x = 2000
    scene.render.resolution_y = int(2000 * (rows * cell * 1.08) / (cols * cell))
    label_mat = mat("SheetLabel", "#EEF3FC")
    view = Matrix.Rotation(math.radians(-24), 4, "Z")
    for idx, c in enumerate(colls):
        roots = [o for o in c.objects if o.parent is None]
        holder = empty("Hold_" + c.name, (0, 0, 0), bpy.context.scene.collection)
        for o in roots:
            o.parent = holder
        holder.matrix_world = view
        bpy.context.view_layer.update()
        pts = [o.matrix_world @ Vector(corner) for o in c.all_objects if o.type == "MESH" for corner in o.bound_box]
        lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
        hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
        size = max(hi.x - lo.x, hi.z - lo.z, 1e-6)
        k = 0.82 * cell / size
        r, q = divmod(idx, cols)
        cx = (q - (cols - 1) / 2) * cell
        cz = ((rows - 1) / 2 - r) * cell * 1.08
        centre = (lo + hi) / 2
        holder.matrix_world = Matrix.Translation((cx, 0, cz + 0.06)) @ Matrix.Scale(k, 4) @ Matrix.Translation(-centre) @ view
        bpy.ops.object.text_add(location=(cx, -1.0, cz - cell * 0.5))
        txt = bpy.context.active_object
        txt.data.body = c.name.replace("boat_", "boat: ").replace("_", " ")
        txt.data.size = 0.1
        txt.data.align_x = "CENTER"
        txt.rotation_euler = (math.radians(90), 0, 0)
        txt.data.materials.append(label_mat)
    cam_data = bpy.data.cameras.new("SheetCam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = cols * cell * 1.02
    cam = bpy.data.objects.new("SheetCam", cam_data)
    scene.collection.objects.link(cam)
    cam.location = (0, -12, 0)
    cam.rotation_euler = (math.radians(90), 0, 0)
    scene.camera = cam
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    print("sheet:", path)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    sheet = argv[argv.index("--sheet") + 1] if "--sheet" in argv else None
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = FPS
    scene.frame_start, scene.frame_end = 0, 24
    OUT.mkdir(parents=True, exist_ok=True)
    P = palette()
    built = [
        (build_table(P), "table.glb", False), (build_tray(P), "tray.glb", False), (build_tank(P), "tank.glb", False),
        (build_divider(P), "divider.glb", False), (build_leak(P), "leak.glb", False), (build_neck(P), "neck.glb", False),
        (build_lid(P), "lid.glb", False), (build_jug(P), "jug.glb", True), (build_diver(P), "diver.glb", False),
        (build_jetpack(P), "jetpack.glb", False),
    ]
    for c in build_boats(P):
        built.append((c, c.name + ".glb", False))
    for coll, fn, anim in built:
        export(coll, fn, anim)
    total = sum((OUT / fn).stat().st_size for _, fn, _ in built)
    print("total bytes", total)
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "tools" / "blender" / "models.blend"), compress=True)
    if sheet:
        render_sheet([c for c, _, _ in built], sheet)


main()
