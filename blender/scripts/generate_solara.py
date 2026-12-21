"""Solara Galleria. Dimensions in metres, Three coordinates converted once at mesh creation."""
import bpy, math, json, struct
from math import sin,cos,pi,sqrt,tau
from pathlib import Path
from mathutils import Vector
root=Path('/workspace')
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
bpy.context.preferences.filepaths.save_version=0
scene.unit_settings.system='METRIC'
scene.world=bpy.data.worlds.new('Daylight')
scene.world.color=(.6,.73,.83)
mats={}
def material(name,hex,rough=.48,metal=0,emit=.13,alpha=1):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    rgb=tuple(((int(hex[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))
    shader=m.node_tree.nodes['Principled BSDF']
    for key,value in [('Base Color',(*rgb,1)),('Roughness',rough),('Metallic',metal),('Emission Color',(*rgb,1)),('Emission Strength',emit),('Alpha',alpha)]:
        shader.inputs[key].default_value=value
    if alpha<1:m.blend_method='BLEND'
    m.diffuse_color=(*rgb,alpha)
    mats[name]=m
material('Ivory','f3e8cf',.34)
material('Porcelain','ded4bf',.27)
material('Sand','b4a08a')
material('Teal','134a50',.23)
material('Oak','a56840')
material('Bronze','d49a54',.26,.42,.3)
material('Ribbon','ffe5aa',.25,0,1.8)
material('Lagoon','31969c',.15,0,.55)
material('Day','acdfea',.28,0,1)
material('Glass','8fcbd2',.12,0,.12,.24)
material('Leaf','447759')
material('Lime','87ab66')
buffers={}
section='Plaza'
def pt(x,y,z):return (x,-z,y)
def mesh(mat,points,faces):
    vs,fs=buffers.setdefault((section,mat),([],[]))
    start=len(vs)
    vs.extend(pt(*p) for p in points)
    fs.extend(tuple(i+start for i in f) for f in faces)
# Counterclockwise footprint in the X,Z plan, extruded vertically
def solid(mat,plan,b,t):
    n=len(plan)
    mesh(mat,[(x,y,z) for y in (b,t) for x,z in plan],
        [tuple(range(n)),tuple(reversed(range(n,2*n)))]+[(i,i+n,n+(i+1)%n,(i+1)%n) for i in range(n)])
def box(mat,x,y,z,w,h,d,a=0):
    solid(mat,[(x+u*cos(a)-v*sin(a),z+u*sin(a)+v*cos(a)) for u,v in
        [(-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2)]],y-h/2,y+h/2)
def radial(m,a,r,y,depth,h,w):
    box(m,r*cos(a),y,r*sin(a),depth,h,w,a)
def disk(m,x,z,r,b,t,n=32):
    solid(m,[(x+r*cos(i*tau/n),z+r*sin(i*tau/n)) for i in range(n)],b,t)
def ring(m,r,R,b,t,n=96):
    for j in range(n):
        a=j*tau/n;c=(j+1)*tau/n
        plan=[(u*cos(v),u*sin(v)) for u,v in [(r,a),(R,a),(R,c),(r,c)]]
        if t-b<.02 or (m=='Ribbon' and R-r>.1):
            mesh(m,[(x,b if m=='Ribbon' else t,z) for x,z in plan],[(0,1,2,3) if m=='Ribbon' else (3,2,1,0)])
        else:
            mesh(m,[(x,y,z) for y in (b,t) for x,z in plan],[(0,1,2,3),(7,6,5,4),(1,5,6,2),(3,7,4,0)])
def beam(m,p,q,r,n=8):
    a,b=Vector(p),Vector(q)
    axis=(b-a).normalized()
    u=axis.orthogonal().normalized()*r;v=axis.cross(u)
    mesh(m,[k+u*cos(i*tau/n)+v*sin(i*tau/n) for k in [a,b] for i in range(n)],
        [(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)])
def palm(x,z):
    disk('Ivory',x,z,.85,.1,.74)
    disk('Bronze',x,z,.87,.68,.77)
    disk('Oak',x,z,.13,.77,3.1)
    for j in range(14):
        a=j*2.4
        def leaf(r,h,t=0):return (x+r*cos(a)-t*sin(a),h,z+r*sin(a)+t*cos(a))
        mesh('Leaf' if j%2 else 'Lime',[leaf(0,2.7),leaf(.85,3.55+j%3*.16,.31),leaf(1.8,2.74+j%4*.22),leaf(.85,3.58+j%3*.16,-.31)],[(0,1,2),(2,3,0),(2,1,0),(0,3,2)])
box('Sand',-6.5,.024,0,103,.1,88)
for s in [-1,1]:
    for y in [.28,1.05]:
        box('Teal',-6.5,y,s*43.96,103,.16,.14)
        box('Teal',-57.96,y,s*25.5,.14,.16,37)
    for j in range(25):box('Bronze',-57+j*4.2,.57,s*43.96,.1,1,.1)
for y in [.28,1.05]:box('Teal',44.96,y,0,.14,.16,88)
for j in range(21):box('Bronze',44.96,.57,-43+4.3*j,.1,1,.1)
for z in [-8,8]:
    box('Teal',-48,.078,z,19,.01,.7)
    for x in [-54,-45]:palm(x,z)
for j in range(-5,6):
    box('Porcelain',-49,.081,j*1.25,20,.013,1.23)
for j in range(10):box('Sand',-58+j*2,.09,0,.025,.006,14)
for z in [-5,5]:
    box('Teal',-43,3.55,z,.55,7,.55)
    box('Ribbon',-43.29,3.6,z,.05,6,.12)
box('Teal',-41,7,0,7,.55,15)
box('Bronze',-41,7.32,0,7.2,.14,15.2)
for j in range(-12,13):
    box('Oak',-41,6.67,j*.55,6.9,.16,.23)
for z in [-6.6,6.6]:box('Ribbon',-41,6.56,z,6.8,.08,.1)
box('Teal',-40,9.35,0,.7,4,16)
for y in [7.5,11.2]:box('Bronze',-40.4,y,0,.18,.11,16)
def lettering(text,height,size):
    curve=bpy.data.curves.new(text,'FONT')
    curve.body=text;curve.size=size;curve.align_x='CENTER';curve.align_y='CENTER'
    curve.space_character=1.18;curve.extrude=.034;curve.bevel_depth=0;curve.resolution_u=5
    obj=bpy.data.objects.new(text,curve);scene.collection.objects.link(obj)
    obj.location=pt(-40.44,height,0);obj.rotation_euler=(pi/2,0,-pi/2)
    curve.materials.append(mats['Ribbon'])
lettering('SOLARA',9.92,2.25)
lettering('G A L L E R I A',8.37,.74)
section='Facade'
for i in range(16):
    a=pi+i*pi/8
    w=78*math.tan(pi/16)
    if i:
        radial('Teal',a,39,6.1,.36,12,w)
    else:
        radial('Teal',a,39,9.1,.36,6,w)
        for side in [-1,1]:
            box('Glass',-39,3.08,side*5.5,.1,6,4.4)
            for z in [3.3,5.5,7.6]:box('Bronze',-39,3.1,z*side,.32,6,.14)
    for j in range(-6,7):
        if not i and abs(j)<4:continue
        x=39.3*cos(a)-j*1.15*sin(a);z=39.3*sin(a)+j*1.15*cos(a)
        box('Bronze' if j%3 else 'Ivory',x,6.24,z,.6,12.3,.19,a)
    for y in ([.4,6.1,11.9] if i else [6.1,11.9]):
        radial('Ivory',a,39.37,y,1,.6,w+.4)
        radial('Ribbon',a,39.89,y+.16,.04,.09,w+.4)
    # Demising walls stop at each storefront.
    radial('Sand',a+pi/16,34.14,6.1,11.32,12,.18)
section='Concourse'
disk('Porcelain',0,0,39.7,.086,.1,128)
for r in [5,6.2,7,10,13,19,22,26,27.8]:
    ring('Bronze',r,r+.08,.1,.107)
for j in range(64):
    radial('Sand',j*tau/64,17,.105,21,.008,.026)
for i in range(16):
    a=pi+(i+.5)*pi/8
    x=27.95*cos(a);z=27.95*sin(a)
    disk('Ivory',x,z,.48,.1,12.05,16)
    for y in [.1,5.38,6.1,11.3]:
        disk('Bronze',x,z,.55,y,y+.18,16)
    if i%4==1:palm(24*cos(a),24*sin(a))
# Two separate deck openings for the escalators, plus the circular atrium.
section='Gallery'
cuts=sorted(set([round(14*cos(j*pi/64),6) for j in range(65)]+[-40,-17.6,-14.4,14.4,17.6,40]))
for l,r in zip(cuts,cuts[1:]):
    def hole(x):
        if 14.4<abs((l+r)/2)<17.6:return 7
        return sqrt(max(0,196-x*x))
    for s in [-1,1]:
        p=[(l,hole(l)),(r,hole(r)),(r,40),(l,40)]
        if s<0:p=[(x,-z) for x,z in reversed(p)]
        # Clip the slab to the actual sixteen-sided facade.
        for j in range(16):
            a=j*pi/8
            def dist(q):return q[0]*cos(a)+q[1]*sin(a)-39
            out=[]
            for u,v in zip(p,p[1:]+p[:1]):
                du,dv=dist(u),dist(v)
                if du<=0:out.append(u)
                if (du>0)!=(dv>0):out.append(tuple(x+(y-x)*du/(du-dv) for x,y in zip(u,v)))
            p=out
        if len(p)>2:solid('Ivory',p,5.64,6.1)
for r in [19,22,26,27.8]:ring('Bronze',r,r+.075,6.1,6.11)
for y in [5.67,6.04,7.22]:ring('Bronze',13.94,14.17,y,y+.09)
ring('Ribbon',13.92,14,5.86,5.98)
ring('Glass',14.01,14.06,6.13,7.22)
for j in range(56):radial('Bronze',j*tau/56,14.04,6.68,.085,1.11,.055)
section='Lantern'
ring('Ivory',14,39.7,11.83,12.25)
for y in [5.58,11.77]:
    for r in [19,21,25.5,27.4]:ring('Ribbon',r,r+.13,y,y+.06)
    for j in range(80):radial('Oak',j*tau/80,24.3,y-.04,4.5,.14,.17)
for i in range(48):
    for k in range(6):
        def dome(j,l):
            r=14*(1-l/6);a=j*tau/48
            return (r*cos(a),12.2+6*(1-(r/14)**2),r*sin(a))
        p=[dome(i,k),dome(i+1,k),dome(i+1,k+1),dome(i,k+1)]
        mesh('Day',p,[(0,1,2,3),(3,2,1,0)])
        beam('Ivory',p[0],p[3],.086,6)
        beam('Bronze',p[0],p[1],.063,6)
for j in range(24):
    a=j*tau/24;r=7.5
    x=r*cos(a);z=r*sin(a);h=8.7+1.6*sin(a*3)
    beam('Bronze',(x,h,z),(x,16.5,z),.021)
    disk('Ribbon',x,z,.105,h,h+1.3,10)
    disk('Bronze',x,z,.125,h+1.3,h+1.5,10)
section='Oasis'
disk('Teal',0,0,5,.1,.47,80)
disk('Ivory',0,0,5.05,.47,.61,80)
disk('Lagoon',0,0,4.74,.61,.65,80)
ring('Bronze',4.72,4.85,.61,.71)
for i in range(3):
    r=2.1-i*.51;h=1.58+i*1.12
    disk('Teal',0,0,r*.48,h-1.12,h)
    disk('Bronze',0,0,r,h,h+.15)
    disk('Lagoon',0,0,r*.98,h+.15,h+.18)
    for j in range(36):
        a=j*tau/36
        beam('Day',(r*cos(a),h+.11,r*sin(a)),((r+.25)*cos(a),h-1,(r+.25)*sin(a)),.035,5)
for (group,m),(verts,faces) in buffers.items():
    data=bpy.data.meshes.new(group+' '+m)
    data.from_pydata(verts,[],faces);data.validate();data.update()
    data.materials.append(mats[m])
    ob=bpy.data.objects.new(group+'_'+m,data)
    scene.collection.objects.link(ob)
bpy.ops.object.select_all(action='SELECT')
path=root/'output/solara.glb'
bpy.ops.export_scene.gltf(filepath=str(path),export_animations=False,export_texcoords=False,export_cameras=False,export_lights=False)
raw=path.read_bytes()
assert raw[:4]==b'glTF' and len(raw)==struct.unpack_from('<I',raw,8)[0]
doc=json.loads(raw[20:20+struct.unpack_from('<I',raw,12)[0]])
tris=sum(doc['accessors'][p['indices']]['count']//3 for m in doc['meshes'] for p in m['primitives'])
assert tris<90000 and any(n.get('name')=='Gallery_Ivory' for n in doc['nodes'])
print('Solara validated',len(raw),tris,'triangles',len(doc['meshes']),'batches',flush=True)
cam=bpy.data.objects.new('Atrium',bpy.data.cameras.new('Preview'))
scene.collection.objects.link(cam);scene.camera=cam
cam.location=pt(-21,3,6);cam.data.lens=19
cam.rotation_euler=(Vector(pt(0,6,0))-cam.location).to_track_quat('-Z','Y').to_euler()
lamp=bpy.data.lights.new('Atrium softbox','AREA');lamp.energy=3500;lamp.size=15
light=bpy.data.objects.new('Softbox',lamp);scene.collection.objects.link(light);light.location=(0,0,11)
scene.render.engine='CYCLES';scene.cycles.samples=10;scene.cycles.use_denoising=False
scene.render.threads_mode='FIXED';scene.render.threads=4
scene.render.resolution_x=800;scene.render.resolution_y=450;scene.render.resolution_percentage=100
scene.render.filepath=str(root/'output/solara.png')
bpy.ops.wm.save_as_mainfile(filepath=str(root/'source/solara.blend'))
bpy.ops.render.render(write_still=True)
