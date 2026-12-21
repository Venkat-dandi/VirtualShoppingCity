"""Build Alder & Ash counter samples with centred, floor-aligned local origins."""
import math
import json
import random
import struct
from pathlib import Path

import bpy
from mathutils import Vector


ROOT = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
bpy.context.preferences.filepaths.save_version = 0
rng = random.Random(705)


def paint(name, color):
    mat = bpy.data.materials.new(name)
    channels = [int(color[i:i+2],16)/255 for i in (0,2,4)]
    rgba = (*(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in channels),1)
    mat.diffuse_color = rgba
    mat.use_nodes = True
    surface = mat.node_tree.nodes.get("Principled BSDF")
    surface.inputs["Base Color"].default_value = rgba
    surface.inputs["Roughness"].default_value = .73
    return mat


kraft = paint("Uncoated kraft", "c49c6e")
pine = paint("Juniper ink", "295342")
plum = paint("Mulberry ink", "833f51")
ivory = paint("Cream stock", "f4e6c6")
honey = paint("Honey glaze", "db984e")
bronze = paint("Toasted folds", "b56b33")
gold = paint("Butter flakes", "edbd72")
cake = paint("Muffin crown", "c58c51")
berry = paint("Blueberry skin", "3f3455")


def surface(name, rings, mat, cap=True):
    count = len(rings[0])
    vertices = [tuple(v) for ring in rings for v in ring]
    faces = [(n*count+i,n*count+(i+1)%count,(n+1)*count+(i+1)%count,(n+1)*count+i)
             for n in range(len(rings)-1) for i in range(count)]
    if cap:
        faces += [tuple(reversed(range(count))),tuple(range(len(vertices)-count,len(vertices)))]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices,[],faces)
    mesh.update()
    obj = bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    mesh.materials.append(mat)
    return obj


def slab(name, p, size, mat):
    bpy.ops.mesh.primitive_cube_add(size=1,location=p)
    obj=bpy.context.object
    obj.name = name
    obj.dimensions = size
    obj.data.materials.append(mat)


def oval(name, p, size, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=6,location=p)
    obj = bpy.context.object
    obj.name = name
    obj.scale = size
    obj.data.materials.append(mat)
    for f in obj.data.polygons:
        f.use_smooth=True
    return obj


def label(text, p, size, mat):
    font = bpy.data.curves.new(text,'FONT')
    font.body = text
    font.size = size
    font.resolution_u = 3
    font.align_x = font.align_y = 'CENTER'
    obj = bpy.data.objects.new(text,font)
    scene.collection.objects.link(obj)
    obj.location = p
    obj.rotation_euler.x = math.pi/2
    font.materials.append(mat)


def coffee(decaf):
    ink = plum if decaf else pine
    outlines=[]
    for z,w,d in [(0,.203,.092),(.04,.229,.111),(.48,.231,.113),(.62,.218,.084),
                  (.708,.203,.019),(.75,.215,.018)]:
        outlines.append([(x*w,y*d,z) for x,y in [(-.85,-1),(.85,-1),(1,-.71),(1,.71),
                                                  (.85,1),(-.85,1),(-1,.71),(-1,-.71)]])
    surface("Gusseted coffee pouch",outlines,kraft)
    slab("Fold-over seal",(0,0,.738),(.434,.043,.032),ink)
    for i in range(13):
        slab("Seal emboss",((i-6)*.031,-.024,.736),(.003,.002,.017),kraft)
    slab("Printed paper label",(0,-.114,.315),(.366,.007,.295),ink)
    label("ALDER & ASH",(0,-.120,.402),.047,ivory)
    label("EVENING DECAF" if decaf else "HOUSE BLEND",(0,-.120,.315),.038,ivory)
    label("250 g   /   WHOLE BEAN",(0,-.120,.227),.019,ivory)
    for x in (-.08,0,.08):
        ob=oval("Coffee bean mark",(x,-.116,.523),(.023,.008,.034),ink)
        ob.rotation_euler.y=.46


def croissant():
    # One laminated dough tube sweeps in a crescent. Its envelope tapers to two curled tips.
    rings=[]
    steps, sides = 80, 16
    for i in range(steps+1):
        t=i/steps
        a=(t-.5)*3.40
        strength=max(.035,math.sin(math.pi*t)**.67)
        phase=t*8*2*math.pi
        radius=(.144+.020*math.cos(phase))*strength
        center=Vector((.345*math.sin(a),.29*math.cos(a)-.10,radius*.91))
        ring=[]
        for j in range(sides):
            b=2*math.pi*j/sides
            ring.append(center+Vector((math.sin(a)*math.cos(b)*radius,
                                       math.cos(a)*math.cos(b)*radius,
                                       math.sin(b)*radius*.91)))
        rings.append(ring)
    obj=surface("Laminated crescent",rings,honey)
    obj.data.materials.append(bronze)
    obj.data.materials.append(gold)
    for i,face in enumerate(obj.data.polygons):
        phase=(i//sides)%10
        face.material_index=1 if phase in (4,5) else 2 if phase==8 else 0
        face.use_smooth=True


def muffin():
    rings=[]
    for z,r in [(0,.18),(.024,.183),(.255,.243),(.279,.245)]:
        rings.append([((r+.009*(k%2))*math.cos(k*math.pi/32),
                       (r+.009*(k%2))*math.sin(k*math.pi/32),z) for k in range(64)])
    surface("Fluted bakery paper",rings,kraft)
    rings=[]
    for z,r in [(.25,.218),(.28,.257),(.323,.263),(.37,.240),(.414,.181),(.438,.11),(.446,.027)]:
        ring=[]
        for k in range(32):
            a=k*math.pi/16
            radius=r*(1+.026*math.sin(a*5)+.017*math.cos(a*9))
            ring.append((radius*math.cos(a),radius*math.sin(a),z+.006*math.sin(a*6)))
        rings.append(ring)
    crown=surface("Domed muffin",rings,cake)
    for face in crown.data.polygons:
        face.use_smooth=True
    for i in range(34):
        a=2.4*i
        r=.238*math.sqrt((i+.5)/34)
        # Match the crown profile so the inclusions interrupt its silhouette.
        z=.445-.040*max(0,r-.105)/.14-.051*max(0,r-.183)/.065
        size=rng.uniform(.016,.024)
        if i%3==0:
            size*=1.18
        oval("Blueberry" if i%3==0 else "Streusel", (math.cos(a)*r,math.sin(a)*r,z),
             (size,size*.85,size*.68),berry if i%3==0 else gold)


ids=("house-blend","decaf","butter-croissant","berry-muffin")
objects=[]
for idx,id_ in enumerate(ids):
    before=set(scene.objects)
    if idx<2:
        coffee(bool(idx))
    elif idx==2:
        croissant()
    else:
        muffin()
    parts=list(sorted(set(scene.objects)-before,key=lambda o:o.name))
    bpy.ops.object.select_all(action="DESELECT")
    for obj in parts:
        obj.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]
    bpy.ops.object.convert(target='MESH')
    if len(parts)>1:
        bpy.ops.object.join()
    obj=bpy.context.object
    obj.name=id_
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    verts=[v.co for v in obj.data.vertices]
    bounds=[(min(v[i] for v in verts),max(v[i] for v in verts)) for i in range(3)]
    offset=Vector(((bounds[0][0]+bounds[0][1])/2,(bounds[1][0]+bounds[1][1])/2,bounds[2][0]))
    scale=.85/max(hi-lo for lo,hi in bounds)
    for vert in obj.data.vertices:
        vert.co=(vert.co-offset)*scale
    obj.location.x=(idx-1.5)*.98
    objects.append(obj)

scene.world=bpy.data.worlds.new("Studio")
scene.world.color=(.6,.6,.6)
slab("Clay photo sweep",(0,0,-.14),(200,200,.28),ivory)
for p,power,size in [((-1.8,-2.8,3),210,3),((2.4,1.3,2.4),150,2.5)]:
    bpy.ops.object.light_add(type='AREA',location=p)
    lamp=bpy.context.object
    lamp.data.energy,lamp.data.size=power,size
    lamp.rotation_euler=(-lamp.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(.18,-4.6,2.05))
scene.camera=bpy.context.object
scene.camera.rotation_euler=(Vector((0,0,.36))-scene.camera.location).to_track_quat('-Z','Y').to_euler()
scene.camera.data.type='ORTHO'
scene.camera.data.ortho_scale=4.10
scene.render.engine='CYCLES'
scene.cycles.samples=16
scene.cycles.use_denoising=False
scene.render.threads_mode,scene.render.threads='FIXED',4
scene.render.resolution_x,scene.render.resolution_y,scene.render.resolution_percentage=800,360,100
scene.render.filepath="//../output/cafe-products.png"
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/"source/cafe-products.blend"))
bpy.ops.object.select_all(action="DESELECT")
for obj in objects:
    obj.select_set(True)
path=ROOT/"output/cafe-products.glb"
bpy.ops.export_scene.gltf(filepath=str(path),use_selection=True,export_animations=False,export_texcoords=False)
raw=path.read_bytes()
assert raw[:4]==b"glTF" and len(raw)==struct.unpack_from('<I',raw,8)[0]
doc=json.loads(raw[20:20+struct.unpack_from('<I',raw,12)[0]])
assert sorted(n["name"] for n in doc["nodes"])==sorted(ids)
triangles=sum(doc['accessors'][p['indices']]['count']//3 for m in doc['meshes'] for p in m['primitives'])
assert triangles<15000
print(f"Validated four cafe SKUs, {triangles} triangles",flush=True)
scene.render.filepath=str(ROOT/"output/cafe-products.png")
bpy.ops.render.render(write_still=True)
