"""Sewn crew-neck T-shirt on an ash hanger. Blender -Y is the front; units are metres."""
import json
import math
import struct
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector

ROOT = Path(__file__).resolve().parent.parent
GLB = ROOT / "output/loom-tee.glb"
TAU = math.tau
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.render.engine = "CYCLES"
bpy.context.preferences.filepaths.save_version = 0


def material(name, rgb, roughness, metallic=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bs = m.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value = (*rgb, 1)
    bs.inputs["Roughness"].default_value = roughness
    bs.inputs["Metallic"].default_value = metallic
    m.diffuse_color = (*rgb, 1)
    return m


def clay(name):
    m = material("Cotton " + name, (.552, .188, .120), .86)
    m.node_tree.nodes["Principled BSDF"].inputs["Sheen Weight"].default_value = .23
    return m


jersey, rib, stitch = (clay(name) for name in ["single jersey", "rib binding", "coverstitch"])
wood = material("Oiled honey ash", (.35,.19,.078), .41)
wire = material("Brushed nickel hook", (.44,.41,.34), .28, .85)
cream = material("Woven ecru label", (.85,.79,.65), .92)
ink = material("Label ink", (.075,.067,.05), .80)


def knit_normal():
    # A tile of interlocking chevrons gives grazing light a fine knit response.
    n = 128
    heights = []
    for y in range(n):
        row = []
        for x in range(n):
            u, v = x/n*8, y/n*8
            chevron = abs((u+.5)%1-.5)
            row.append(.6*math.cos(TAU*(v-1.36*chevron))+.20*math.cos(2*TAU*u))
        heights.append(row)
    pixels = []
    for y in range(n):
        for x in range(n):
            normal = Vector((heights[y][(x-1)%n]-heights[y][(x+1)%n],
                             heights[(y-1)%n][x]-heights[(y+1)%n][x], 1.8)).normalized()
            pixels.extend([.5+.5*normal.x, .5+.5*normal.y, .5+.5*normal.z, 1])
    image = bpy.data.images.new("Loop-knit normal tile", width=n, height=n)
    image.colorspace_settings.name = "Non-Color"
    image.pixels.foreach_set(pixels)
    image.pack()
    nodes, links = jersey.node_tree.nodes, jersey.node_tree.links
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = image
    normal = nodes.new("ShaderNodeNormalMap")
    normal.inputs["Strength"].default_value = .28
    links.new(tex.outputs["Color"], normal.inputs["Color"])
    links.new(normal.outputs["Normal"], nodes["Principled BSDF"].inputs["Normal"])


knit_normal()
verts, faces, face_material = [], [], []


def vertex(p):
    verts.append(tuple(p))
    return len(verts)-1


def quad(a,b,c,d,mat=0):
    faces.append((a,b,c,d))
    face_material.append(mat)


def point(u,t,side):
    """Front/back drape from a fluted free hem to the shoulder and neck opening."""
    x = u*(.247+.018*(1-t)+.014*math.exp(-((t-.72)/.19)**2))
    neck = math.sqrt(max(0,1-(u/(8/24))**2))
    shoulder = .707-.066*abs(u)**1.7
    z = t*(shoulder-neck*(.086 if side<0 else .031))
    z += (1-t)**3*(.012+.007*math.sin(2.15*math.pi*u+.6)+.003*math.cos(4*math.pi*u)+.005*u)
    body = max(0,1-u*u)**.46
    depth = body*(.048+.029*math.sin(math.pi*t))
    # The two shoulders are stitched shut; the armscye and neck are left open.
    depth *= 1-t**8
    depth += .036*neck*t**8
    if t>.65:
        depth += .042*abs(u)**5*math.sin(math.pi*(t-.65)/.35)
    folds = .010*math.sin(4.5*math.pi*u+.9*t)+.005*math.cos(7.5*math.pi*u-2*t)
    folds *= body*(1-.72*t)*(.52+.48*math.cos(math.pi*t/2))
    # Soft diagonal tension lines beneath sleeves.
    underarm = .011*math.sin(30*(t+.32*abs(u))+.6*u)*math.exp(-((t-.63)/.23)**2)*abs(u)**1.6
    folds += .005*math.sin(7*math.pi*u+4*t*t)*math.exp(-((u+.52)/.32)**2)*(1-t)**.7
    y = side*(depth+(folds+underarm)*(1-t**8)) + .008*math.sin(2.3*math.pi*u+.8)*(1-t)
    return Vector((x,y,z))


U, T = 48, 40
grids = {}
for side in (-1,1):
    g = []
    for j in range(T+1):
        row = []
        for i in range(U+1):
            u, t = (i-U/2)/(U/2), j/T
            closed = (i in (0,U) and j<=26) or (j==T and abs(i-24)>=8)
            row.append(grids[-1][j][i] if side==1 and closed else vertex(point(u,t,side)))
        g.append(row)
    grids[side] = g
    for j in range(T):
        for i in range(U):
            corners = [g[j][i],g[j][i+1],g[j+1][i+1],g[j+1][i]]
            quad(*(corners if side<0 else corners[::-1]))


def join_rings(a,b,mat=0):
    for i in range(len(a)):
        n=(i+1)%len(a)
        quad(a[i],a[n],b[n],b[i],mat)


def add_ring(positions):
    return [vertex(p) for p in positions]


# Short inset sleeves extend from real openings at the shoulder, with turned cuffs.
outlets = []
for sign, i in [(-1,0),(1,U)]:
    start = [grids[-1][j][i] for j in range(26,41)] + [grids[1][j][i] for j in range(39,26,-1)]
    previous = start
    for s in [.09,.2,.31,.42,.53,.64,.75,.85,.93,.98,1]:
        ring = []
        for k,vi in enumerate(start):
            a = k*TAU/len(start)
            p = Vector(verts[vi])
            p.x += sign*s*(.120-.045*math.cos(a))
            p.z -= s*(.104+.010*math.sin(a)-.016*math.cos(a))
            p.y += s*(.012*math.sin(3*a+1.8*s)-.016+.007*sign)
            ring.append(p)
        current = add_ring(ring)
        join_rings(previous,current)
        previous = current
    outlets.append(ring)
    turned = [p+Vector((-sign*.005,0,.004)) for p in ring]
    join_rings(previous,add_ring(turned),1)

# A raised ribbed neckband with a visible lip and interior facing.
front, back = grids[-1][-1], grids[1][-1]
neck_indices = front[16:33]+list(reversed(back[17:32]))
neck = [Vector(verts[vi]) for vi in neck_indices]
previous = neck_indices
for inset, dz, ribbing in [(.007,.004,0),(.086,.010,.0004),(.17,.016,.00055),(.17,.013,0),(.11,.005,0)]:
    ring = [Vector((p.x*(1-inset),p.y*(1-inset)+ribbing*math.cos(i*math.pi),
                    p.z+dz*(1-.68*abs(p.x/.084)**2)))
            for i,p in enumerate(neck)]
    current = add_ring(ring)
    join_rings(previous,current,1)
    previous=current

hem_indices = grids[-1][0]+list(reversed(grids[1][0][1:-1]))
hem = [Vector(verts[i]) for i in hem_indices]
join_rings(hem_indices,add_ring([(p.x*.995,p.y*.97,p.z+.0025) for p in hem]),1)

mesh=bpy.data.meshes.new("Sewn shirt panels")
mesh.from_pydata(verts,[],faces)
mesh.update()
shirt=bpy.data.objects.new("Loom crew neck",mesh)
scene.collection.objects.link(shirt)
for m in [jersey,rib]:mesh.materials.append(m)
for poly, idx in zip(mesh.polygons,face_material):
    poly.material_index=idx
    poly.use_smooth=True
bm=bmesh.new()
bm.from_mesh(mesh)
bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
bm.to_mesh(mesh)
bm.free()
uv=mesh.uv_layers.new(name="Jersey weave")
for loop in mesh.loops:
    p=mesh.vertices[loop.vertex_index].co
    uv.data[loop.index].uv=(p.x*20,p.z*20)


def cord(name,paths,radius,mat):
    c=bpy.data.curves.new(name,"CURVE")
    c.dimensions="3D"
    c.bevel_depth=radius
    c.bevel_resolution=0
    c.resolution_u=1
    for points,closed in paths:
        spline=c.splines.new("POLY")
        spline.points.add(len(points)-1)
        for slot,p in zip(spline.points,points):slot.co=(*p,1)
        spline.use_cyclic_u=closed
    ob=bpy.data.objects.new(name,c)
    scene.collection.objects.link(ob)
    ob.data.materials.append(mat)
    return ob


stitches=[]
for t in (.018,.025):
    path=[point(-1+2*i/U,t,-1)+Vector((0,-.0006,0)) for i in range(U+1)]
    path += [point(-1+2*i/U,t,1)+Vector((0,.0006,0)) for i in range(U-1,0,-1)]
    stitches.append((path,True))
for sign,ring in zip((-1,1),outlets):
    for inset in (.004,.008):
        stitches.append(([p+Vector((-sign*inset,-.0004,inset*.65)) for p in ring],True))
stitches.append((neck,True))
for edge in (0,U):
    u=(edge-U/2)/(U/2)
    armhole=[point(u,j/T,-1)+Vector((0,-.0006,0)) for j in range(26,41)]
    armhole += [point(u,j/T,1)+Vector((0,.0006,0)) for j in range(39,26,-1)]
    stitches.append((armhole,True))
cord("Twin needle hems and neck seam",stitches,.0007,stitch)

# Sculpt the hanger as a tapered extrusion with softened edges.
outline=[(-.223,.585),(-.228,.597),(-.157,.650),(-.051,.699),(-.026,.720),
         (.026,.720),(.051,.699),(.157,.650),(.228,.597),(.223,.585),
         (.143,.609),(.043,.664),(-.043,.664),(-.143,.609)]
hv=[(x,y,z) for y in [-.006,.014] for x,z in outline]
n=len(outline)
hf=[tuple(reversed(range(n))),tuple(range(n,2*n))]
hf.extend((i,(i+1)%n,(i+1)%n+n,n+i) for i in range(n))
hm=bpy.data.meshes.new("Hanger blank")
hm.from_pydata(hv,[],hf)
hanger=bpy.data.objects.new("Contoured ash hanger",hm)
scene.collection.objects.link(hanger)
hm.materials.append(wood)
bevel=hanger.modifiers.new("Soft wood edges","BEVEL");bevel.width=.003;bevel.segments=3
hook=[(0,.004,.717),(0,.004,.765)]
for i in range(29):
    a=-math.pi/2+i/28*1.72*math.pi
    hook.append((.025*math.cos(a),.004,.793+.029*math.sin(a)))
cord("Nickel hanger hook",[(hook,False)],.003,wire)

# Sew a small woven maker's tab at the outside lower-right front.
def patch(name,corners,mat):
    me=bpy.data.meshes.new(name)
    me.from_pydata(corners,[],[(0,1,2,3)])
    ob=bpy.data.objects.new(name,me)
    scene.collection.objects.link(ob)
    me.materials.append(mat)

def badge(x,z):
    p=point(.75+x/.26,.085+z/.69,-1)
    return p+Vector((0,-.0018,0))
patch("Woven hem label",[badge(x,z) for x,z in [(-.020,0),(.020,0),(.020,.015),(-.020,.015)]],cream)
label_lines=[]
for x in [-.012,-.006,0,.006,.012]:
    label_lines.append(([badge(x-.002,.004)+Vector((0,-.001,0)),badge(x,.011)+Vector((0,-.001,0)),
                         badge(x+.002,.004)+Vector((0,-.001,0))],False))
cord("Embroidered loom mark",label_lines,.00065,ink)

art=list(scene.objects)
bpy.ops.object.select_all(action="DESELECT")
for ob in art:ob.select_set(True)
bpy.context.view_layer.objects.active=shirt
bpy.ops.export_scene.gltf(filepath=str(GLB),export_format="GLB",use_selection=True,export_apply=True,
                          export_texcoords=True,export_normals=True,export_tangents=True)
# Validate the actual delivery, including a mesh/material budget and embedded knit map.
raw=GLB.read_bytes()
magic,version,length=struct.unpack_from("<4sII",raw)
assert magic==b"glTF" and version==2 and length==len(raw)
jslen=struct.unpack_from("<I",raw,12)[0]
doc=json.loads(raw[20:20+jslen])
tris=sum(doc["accessors"][p["indices"]]["count"]//3 for m in doc["meshes"] for p in m["primitives"])
assert 3000<tris<24000 and len(doc["materials"])<=8 and all("bufferView" in im for im in doc["images"])
assert any("normalTexture" in m for m in doc["materials"]) and not doc.get("cameras")
print("Validated garment:", tris,"triangles,",len(doc["meshes"]),"meshes,",len(raw),"bytes",flush=True)

def aim(ob,xyz):
    ob.rotation_euler=(Vector(xyz)-ob.location).to_track_quat("-Z","Y").to_euler()

for pos,power,size,col in [((-1,-1.4,1.75),65,1.25,(1,.90,.79)),
                           ((.95,-.4,1),27,.62,(.83,.89,1)),
                           ((-.3,.7,1.4),49,.70,(1,.74,.48))]:
    bpy.ops.object.light_add(type="AREA",location=pos)
    lamp=bpy.context.object;lamp.data.energy=power;lamp.data.size=size;lamp.data.color=col
    aim(lamp,(0,0,.4))
bpy.ops.object.camera_add(location=(.14,-2.6,.74))
cam=bpy.context.object;aim(cam,(0,0,.404));cam.data.type="ORTHO";cam.data.ortho_scale=.98;scene.camera=cam
scene.world=bpy.data.worlds.new("Warm neutral studio")
scene.world.color=(.26,.23,.20)
scene.cycles.samples=96
scene.cycles.use_denoising=False
scene.render.resolution_x=650;scene.render.resolution_y=680;scene.render.resolution_percentage=100
scene.render.filepath=str(ROOT/"output/loom-tee.png")
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/"source/loom-tee.blend"))
bpy.ops.render.render(write_still=True)
