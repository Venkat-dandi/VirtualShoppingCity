"""Build three walk-in Market Street stores in metres, with +Z towards the street."""
import json
import math
from pathlib import Path
import struct

import bpy
from mathutils import Vector


ROOT = Path(__file__).resolve().parents[1]
THEMES = {
    "circuit": ("CIRCUIT SUPPLY", "LISTENING ROOM", "263743", "ec7951", "acc9cc", 4.10),
    "orchard": ("ORCHARD MARKET", "THE HARVEST TABLE", "315649", "e6b352", "dbccb4", 4.10),
    "arcade": ("ARCADE MALL", "THE COLLECTORS GALLERY", "593749", "d9ad66", "d5c7c4", 5.75),
}


def world(p):
    return Vector((p[0], -p[2], p[1]))


def material(name, hex_color, metal=0, rough=.54, glow=0, alpha=1):
    def linear(n):
        v = int(n, 16) / 255
        return v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4
    rgb = tuple(linear(hex_color[i:i+2]) for i in (0, 2, 4))
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgb, alpha)
    m.use_nodes = True
    inputs = m.node_tree.nodes.get("Principled BSDF").inputs
    for setting, value in [("Base Color", (*rgb, 1)), ("Metallic", metal), ("Roughness", rough),
                           ("Alpha", alpha), ("Emission Color", (*rgb, 1)), ("Emission Strength", glow)]:
        inputs[setting].default_value = value
    if alpha < 1:
        m.blend_method = 'BLEND'
    return m


def build(store):
    title, collection_name, deep, accent, tile, height = THEMES[store]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    bpy.context.preferences.filepaths.save_version = 0
    dark = material("Enamel", deep)
    trim = material("Inlay", accent, .38)
    floor = material("Honed tile", tile, rough=.43)
    pale = material("Alabaster", "f3e5d2")
    oak = material("Oak", "a8754d")
    steel = material("Brushed graphite", "364348", .58)
    bulb = material("Lit diffuser", "ffe8be", glow=1.6)
    glass = material("Street glass", "98c0cc", .06, .18, alpha=.14)
    art, proxies = [], []

    def finish(obj, name, mat):
        obj.name = name
        if mat is None:
            obj.display_type = 'WIRE'
            obj.hide_render = True
            proxies.append(obj)
        else:
            obj.data.materials.append(mat)
            art.append(obj)
        return obj

    def box(name, p, size, mat):
        bpy.ops.mesh.primitive_cube_add(size=1, location=world(p))
        obj = bpy.context.object
        obj.scale = (size[0], size[2], size[1])
        return finish(obj, name, mat)

    def solid(name, p, size, mat):
        box(name, p, size, mat)
        box("COLLIDER_" + name, p, size, None)

    def ellipsoid(name, p, size, mat):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=6, location=world(p))
        obj = bpy.context.object
        obj.scale = (size[0], size[2], size[1])
        for polygon in obj.data.polygons:
            polygon.use_smooth = True
        return finish(obj, name, mat)

    def lettering(text, p, size, mat):
        font = bpy.data.curves.new(text, 'FONT')
        font.body, font.size = text, size
        font.align_x = font.align_y = 'CENTER'
        font.space_character = 1.12
        font.resolution_u = 4
        obj = bpy.data.objects.new(text, font)
        scene.collection.objects.link(obj)
        obj.location = world(p)
        obj.rotation_euler.x = math.pi/2
        return finish(obj, text, mat)

    solid("Floor", (0,.055,-2.4), (7.8,.11,10.8), floor)
    solid("Roof", (0,height-.09,-2.4), (7.8,.18,10.8), pale)
    for side in (-1, 1):
        solid("Perimeter", (side*3.83,height/2,-2.4), (.14,height,10.8), pale)
        mid = side*2.575
        box("COLLIDER_Window", (mid,1.57,2.94), (2.65,3.14,.12), None)
        box("Enamelled kick panel", (mid,.31,2.93), (2.65,.59,.14), dark)
        box("Plate glass", (mid,1.83,2.94), (2.62,2.48,.035), glass)
        for edge in (-1, 0, 1):
            box("Window mullion", (mid+edge*1.26,1.8,2.94), (.055,2.59,.12), dark)
        for y in (.60,2.68,3.06):
            box("Window transom", (mid,y,2.94), (2.65,.055,.12), dark)
    solid("Lintel", (0,(height+3.08)/2,2.91), (7.8,height-3.08,.17), dark)
    solid("Back wall", (0,height/2,-7.73), (7.8,height,.14), dark)
    lettering(title, (0,3.58,3.011), .48, pale)
    box("Fascia pinstripe", (0,3.17,3.008), (7.65,.045,.017), trim)
    for x in (-3,-1.5,0,1.5,3):
        box("Floor seam", (x,.111,-2.4), (.009,.002,10.69), steel)
    for z in range(-7,3):
        box("Floor seam", (0,.111,z), (7.6,.002,.009), steel)
    for x in (-2.35,0,2.35):
        solid("Display plinth", (x,.49,-5.8), (1.30,.76,1.15), dark)
        box("Display rim", (x,.90,-5.8), (1.39,.06,1.23), trim)
        box("Floating toe light", (x,.195,-5.216), (1.14,.024,.014), bulb)
    lettering(collection_name, (0,2.61,-7.648), .40, pale)
    for x in (-2.78,2.78):
        box("Lettering rule", (x,2.62,-7.64), (.79,.028,.028), trim)
    for z in (1.3,-1.65,-4.5,-6.85):
        box("Ceiling beam", (0,height-.25,z), (7.63,.16,.18), dark)
        for x in (-2,2):
            box("Recessed luminaire", (x,height-.345,z), (1.6,.04,.14), bulb)
    # Side cases furnish the periphery and leave the main aisle open.
    for side in (-1,1):
        x = side*3.41
        solid("Side fixture", (x,1.02,-1.39), (.67,1.82,4.90), dark if store=="circuit" else oak)
        for y in (.38,1.03,1.71):
            box("Cantilever shelf", (x-side*.15,y,-1.39), (.67,.05,4.85), trim)
    if store == "circuit":
        blue = material("LCD phosphor", "64c7d5", glow=.60)
        for side in (-1,1):
            for i in range(5):
                z = .53-i*.93
                x = side*3.13
                box("Monitor foot", (x,1.78,z), (.23,.055,.38), steel)
                box("Monitor neck", (x,1.87,z), (.035,.17,.07), steel)
                box("Display housing", (x,2.11,z), (.06,.40,.69), steel)
                box("LCD glass", (x-side*.033,2.11,z), (.01,.345,.63), blue)
                for k in range(3):
                    box("Display calibration bars", (x-side*.041,2.03+k*.045,z+.08*k), (.009,.018,.31-.07*k), pale)
        for x in (-3.2,3.2):
            for i in range(6):
                box("Acoustic diffuser", (x+i*.077-.19,1.65,-7.60), (.033,2.8,.11), oak)
    elif store == "orchard":
        produce = [material("Apples", "c74a37"), material("Citrus","eb9d35"),material("Limes","94aa54")]
        for side in (-1,1):
            for i in range(5):
                z = .52-i*.95
                x = side*3.18
                box("Orchard crate", (x,1.85,z), (.55,.23,.74), oak)
                for row in range(2):
                    for col in range(3):
                        ellipsoid("Fresh produce", (x+(row-.5)*.21,1.99,z+(col-1)*.208), (.105,.109,.105), produce[(i+side)%3])
        for i in range(16):
            x = (i-7.5)*.473
            box("Striped canvas valance", (x,3.12,3.18), (.475,.24,.48), pale if i%2 else dark)
    else:
        teal = material("Velvet teal","467775")
        for side in (-1,1):
            for i in range(5):
                z = .56-i*.96
                x = side*3.18
                box("Collector case", (x,1.96,z), (.57,.45,.73), glass)
                ellipsoid("Glazed objet", (x,1.94,z), (.16,.21,.16), teal if i%2 else trim)
            for z in (1.4,-2.1,-5.65):
                x = side*3.66
                box("Gallery pilaster", (x,2.78,z), (.21,5.34,.30), dark)
                box("Gilt capital", (x,4.5,z), (.42,.13,.51), trim)
        for z in (.2,-3.9):
            for tier,r in enumerate((.55,.34)):
                y = 4.55-tier*.25
                bpy.ops.mesh.primitive_torus_add(major_segments=32,minor_segments=8,location=world((0,y,z)),major_radius=r,minor_radius=.035)
                finish(bpy.context.object,"Suspended halo",bulb)
            box("Pendant stem", (0,5.08,z), (.055,1.10,.055),trim)
    def aim(obj,p):
        obj.rotation_euler = (world(p)-obj.location).to_track_quat('-Z','Y').to_euler()
    for x,z in ((0,2),(-2,-1),(2,-3),(0,-5.9)):
        bpy.ops.object.light_add(type='AREA',location=world((x,height-.48,z)))
        light = bpy.context.object
        light.data.energy, light.data.size = 260, 2.6
        aim(light,(x*.6,1,z-.6))
    bpy.ops.object.camera_add(location=world((-.56,1.87,2.50)))
    scene.camera = bpy.context.object
    aim(scene.camera,(0,1.62,-4.8))
    scene.camera.data.lens = 19
    scene.world = bpy.data.worlds.new("Daylight")
    scene.world.color = (.47,.47,.47)
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 16
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 4
    # Use the installed compositor; this Blender image omits OpenImageDenoise.
    scene.view_layers[0].use_pass_diffuse_color = True
    scene.use_nodes = True
    tree = scene.node_tree
    layers = tree.nodes.get("Render Layers")
    smooth = tree.nodes.new("CompositorNodeBilateralblur")
    smooth.iterations = 3
    smooth.sigma_space = 3.0
    smooth.sigma_color = .12
    tree.links.new(layers.outputs["Image"],smooth.inputs["Image"])
    tree.links.new(layers.outputs["DiffCol"],smooth.inputs["Determinator"])
    tree.links.new(smooth.outputs["Image"],tree.nodes.get("Composite").inputs["Image"])
    scene.render.threads_mode,scene.render.threads = 'FIXED',4
    scene.render.resolution_x,scene.render.resolution_y = 720,480
    scene.render.resolution_percentage = 100
    stem = store+"-showroom"
    scene.render.filepath = "//../output/"+stem+".png"
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/"source"/(stem+".blend")))
    # Bake each material into one draw batch while retaining editable source pieces.
    batches = {}
    graph = bpy.context.evaluated_depsgraph_get()
    for obj in art:
        mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(graph))
        mesh.transform(obj.matrix_world)
        baked = bpy.data.objects.new("Batch",mesh)
        scene.collection.objects.link(baked)
        batches.setdefault(mesh.materials[0].name,[]).append(baked)
    exports = []
    for name,items in batches.items():
        bpy.ops.object.select_all(action='DESELECT')
        for obj in items:
            obj.select_set(True)
        bpy.context.view_layer.objects.active = items[0]
        if len(items)>1:
            bpy.ops.object.join()
        obj = bpy.context.object
        obj.name = stem+" "+name
        exports.append(obj)
    bpy.ops.object.select_all(action='DESELECT')
    for obj in proxies + exports:
        obj.select_set(True)
        obj.hide_render = False
    path = ROOT/"output"/(stem+".glb")
    bpy.ops.export_scene.gltf(filepath=str(path),use_selection=True,export_yup=True,export_texcoords=False,export_animations=False)
    raw = path.read_bytes()
    assert raw[:4]==b'glTF' and struct.unpack_from('<I',raw,8)[0]==len(raw)
    doc = json.loads(raw[20:20+struct.unpack_from('<I',raw,12)[0]])
    assert len([n for n in doc["nodes"] if n["name"].startswith("COLLIDER_")]) == len(proxies)
    triangles = sum(doc["accessors"][p["indices"]]["count"]//3 for m in doc["meshes"] for p in m["primitives"])
    assert triangles < 35000 and len(exports)<=14 and "cameras" not in doc
    print(f"Validated {stem}: {triangles} triangles; {len(exports)} visual batches; {len(proxies)} collision boxes",flush=True)
    for obj in proxies + exports:
        obj.hide_render = True
    scene.render.filepath = str(ROOT/"output"/(stem+".png"))
    bpy.ops.render.render(write_still=True)


for shop in THEMES:
    build(shop)
