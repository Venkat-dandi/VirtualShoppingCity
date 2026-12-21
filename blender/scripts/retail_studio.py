"""Build the nine physical display samples. Blender XY is the floor; fronts face -Y."""
import math
import random
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
rng = random.Random(118)
parts = []
products = []


def mat(name, color, rough=.45, metallic=0):
    value = bpy.data.materials.new(name)
    value.diffuse_color = (*color, 1)
    value.use_nodes = True
    bs = value.node_tree.nodes['Principled BSDF']
    bs.inputs['Base Color'].default_value = (*color, 1)
    bs.inputs['Roughness'].default_value = rough
    bs.inputs['Metallic'].default_value = metallic
    return value


sage = mat('Headphone enamel', (.18, .28, .215), .36)
steel = mat('Brushed steel', (.38, .42, .42), .28, .75)
rubber = mat('Soft graphite', (.018, .024, .029), .72)
brass = mat('Spun brass', (.62, .36, .102), .29, .68)
cream = mat('Parchment', (.94, .80, .59), .7)
oak = mat('Smoked walnut', (.24, .11, .05), .55)
green = mat('Pressed leaf', (.11, .27, .063), .61)
linen = mat('Sage linen', (.18, .30, .245), .91)
gold = mat('Printed ochre', (.75, .42, .11), .48)
navy = mat('Slate lacquer', (.066, .095, .14), .37)
amber = mat('Amber glass', (.61, .19, .032), .17, .23)
honey = mat('Wildflower honey', (.8, .33, .033), .21)
crust = mat('Baked crust', (.49, .205, .065), .77)
crumb = mat('Wheat and flour', (.80, .51, .26), .79)
apples = [mat('Apple blush '+str(i), rgb, .27) for i,rgb in enumerate([
    (.47,.035,.027), (.63,.064,.028), (.37,.025,.035)])]


def part(obj, material):
    obj.data.materials.append(material)
    parts.append(obj)
    return obj


def smooth(obj):
    for poly in obj.data.polygons:
        poly.use_smooth = True


def box(pos, size, material, bevel=.015):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    obj = bpy.context.object
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        mod = obj.modifiers.new('Corner radius','BEVEL')
        mod.width = bevel
        mod.segments = 3
        bpy.ops.object.modifier_apply(modifier=mod.name)
        if hasattr(obj.data, 'use_auto_smooth'):
            obj.data.use_auto_smooth = True
        mod = obj.modifiers.new('Flat panels','WEIGHTED_NORMAL')
        bpy.ops.object.modifier_apply(modifier=mod.name)
    return part(obj, material)


def oval(pos, radii, material, segments=24, rings=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, location=pos)
    obj = bpy.context.object
    obj.scale = radii
    smooth(obj)
    return part(obj, material)


def lathe(pos, rings, material, sides=48, flute=0, cap_top=True):
    vs, fs = [], []
    for j,(r,h) in enumerate(rings):
        for i in range(sides):
            a = math.tau*i/sides
            radius = max(.0001, r) * (1 + flute * math.cos(12*a))
            vs.append((radius*math.cos(a), radius*math.sin(a), h))
            if j:
                k = (j-1)*sides+i
                n = (j-1)*sides+(i+1)%sides
                fs.append((k,n,n+sides,k+sides))
    fs.append(tuple(reversed(range(sides))))
    if cap_top:
        fs.append(tuple(range(len(vs)-sides,len(vs))))
    mesh = bpy.data.meshes.new('Turned profile')
    mesh.from_pydata(vs, [], fs)
    mesh.update()
    obj = bpy.data.objects.new(material.name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = pos
    smooth(obj)
    return part(obj, material)


def line(points, radius, material):
    data = bpy.data.curves.new('Piping','CURVE')
    data.dimensions = '3D'
    data.bevel_depth = radius
    data.bevel_resolution = 2
    data.use_fill_caps = True
    spline = data.splines.new('POLY')
    spline.points.add(len(points)-1)
    for point, xyz in zip(spline.points,points):
        point.co = (*xyz,1)
    obj = bpy.data.objects.new(material.name, data)
    bpy.context.collection.objects.link(obj)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.convert(target='MESH')
    return part(obj,material)


def label(text,pos,size,material):
    data = bpy.data.curves.new('Letterpress', 'FONT')
    data.body = text
    data.size = size
    data.align_x = 'CENTER'
    obj = bpy.data.objects.new(text,data)
    bpy.context.collection.objects.link(obj)
    obj.location = pos
    obj.rotation_euler.x = math.pi/2
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.convert(target='MESH')
    return part(obj,material)


def finish(sku):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in parts: obj.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1:
        bpy.ops.object.join()
    obj = bpy.context.object
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    corners = [Vector(c) for c in obj.bound_box]
    lo, hi = [Vector([fn(p[a] for p in corners) for a in range(3)]) for fn in (min,max)]
    center = Vector(((lo.x+hi.x)/2,(lo.y+hi.y)/2,lo.z))
    factor = .85/max(hi-lo)
    for vertex in obj.data.vertices:
        vertex.co = (vertex.co-center)*factor
    obj.name = sku
    obj.data.name = sku+' mesh'
    obj['sku'] = sku
    i = len(products)
    obj.location = ((i%3-1)*1.5, (1-i//3)*1.5, 0)
    parts.clear()
    products.append(obj)


def export_preview(asset, center_y=0, scale=5.1):
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'source'/f'{asset}.blend'))
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=str(ROOT/'output'/f'{asset}.glb'),use_selection=True,export_extras=True)
    
    # Re-import the exact browser payload and verify every individually selectable SKU.
    expected = {o.name for o in products}
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(ROOT/'output'/f'{asset}.glb'))
    assert expected == {o.get('sku') for o in bpy.context.scene.objects}, 'SKU export mismatch'
    for obj in bpy.context.scene.objects:
        assert obj.type == 'MESH' and .849 < max(obj.dimensions) < .851, obj.name
    scene=bpy.context.scene
    def aim(obj,target):
        obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()
    box((0,0,-.062),(200,200,.12),mat('Backdrop',(.67,.66,.60)))
    for pos,energy,size in [((-2,-3,5),550,5),((3,1,4),400,4)]:
        bpy.ops.object.light_add(type='AREA',location=pos)
        lamp=bpy.context.object
        lamp.data.energy=energy; lamp.data.size=size
        aim(lamp,(0,0,0))
    bpy.ops.object.camera_add(location=(.75,-6.5,5.2))
    cam=bpy.context.object; aim(cam,(0,center_y,.18))
    cam.data.type='ORTHO';cam.data.ortho_scale=scale
    scene.camera=cam;scene.world=bpy.data.worlds.new('Studio daylight')
    scene.world.color=(.32,.32,.32)
    scene.render.engine='CYCLES';scene.cycles.samples=32;scene.cycles.use_denoising=False
    scene.render.resolution_x=800;scene.render.resolution_y=670;scene.render.resolution_percentage=100
    scene.render.filepath=str(ROOT/'output'/f'{asset}.png')
    bpy.ops.render.render(write_still=True)

