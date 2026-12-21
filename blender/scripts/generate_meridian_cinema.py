"""Generate Meridian Picture Palace, in metres, facing local glTF +Z."""
import bpy
import bmesh
import json
import math
import struct
import sys
import numpy as np
from pathlib import Path
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
bpy.context.preferences.filepaths.save_version = 0
art, proxies, library = [], [], {}

def world(x,y,z):
    return Vector((x,-z,y))

# One repeating swatch covers 28 cm of fabric. Its soft nap and crossed yarns
# repeat at opposite edges, so large walls can share the chair texture density.
weave_images = {}
fabric_materials = set()
def fabric_finish(material, color):
    if not any(word in material.name.lower() for word in
               ("mohair", "suede", "velvet", "upholster", "felt", "carpet", "fabric")):
        return
    fabric_materials.add(material.name)
    size = 96
    y,x = np.mgrid[:size,:size] * (2*math.pi/size)
    yarn = np.cos(16*x + .35*np.sin(8*y)) * np.sin(16*y)
    nap = .5*np.sin(2*x+y) + .3*np.cos(x-4*y) + .2*np.cos(5*x+7*y)
    def swatch(name, rgb, data):
        if name not in weave_images:
            image = bpy.data.images.new(name, width=size, height=size, alpha=False, is_data=data)
            pixels=np.ones((size,size,4),dtype=np.float32)
            # Byte-backed images receive encoded pixel values. Convert albedo
            # to sRGB exactly once; the normal texture carries linear data.
            pixels[:,:,:3]=rgb if data else np.where(rgb<=.0031308,12.92*rgb,1.055*rgb**(1/2.4)-.055)
            image.pixels.foreach_set(pixels.ravel())
            image.pack()
            weave_images[name]=image
        return weave_images[name]
    nodes=material.node_tree.nodes
    links=material.node_tree.links
    shader=nodes.get("Principled BSDF")
    tint=nodes.new("ShaderNodeTexImage")
    rgb=np.asarray(color)*(1+.10*yarn+.12*nap)[:,:,None]
    tint.image=swatch(material.name+" swatch",np.clip(rgb,0,1),False)
    links.new(tint.outputs["Color"],shader.inputs["Base Color"])
    grain=nodes.new("ShaderNodeTexImage")
    dx=(np.roll(yarn,-1,1)-np.roll(yarn,1,1))*.22
    dy=(np.roll(yarn,-1,0)-np.roll(yarn,1,0))*.22
    normals=np.stack((-dx,-dy,np.ones_like(dx)),axis=2)
    normals/=np.linalg.norm(normals,axis=2,keepdims=True)
    grain.image=swatch("Meridian woven pile normal",normals*.5+.5,True)
    normal=nodes.new("ShaderNodeNormalMap")
    normal.inputs["Strength"].default_value=.55
    links.new(grain.outputs["Color"],normal.inputs["Color"])
    links.new(normal.outputs["Normal"],shader.inputs["Normal"])

def fabric_uv(mesh):
    if not mesh.materials or mesh.materials[0].name not in fabric_materials:
        return
    layer=mesh.uv_layers.active or mesh.uv_layers.new(name="Woven grain")
    mesh.update()
    for poly in mesh.polygons:
        axis=max(range(3),key=lambda i:abs(poly.normal[i]))
        u,v=((1,2),(0,2),(0,1))[axis]
        for index in poly.loop_indices:
            co=mesh.vertices[mesh.loops[index].vertex_index].co
            layer.data[index].uv=(co[u]/.28,co[v]/.28)

def finish(name, rgb, metallic=0, glow=0, rough=.6):
    color = tuple(((int(rgb[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p=m.node_tree.nodes.get("Principled BSDF").inputs
    for k,v in [("Base Color",(*color,1)),("Metallic",metallic),("Roughness",rough),("Emission Color",(*color,1)),("Emission Strength",glow)]:
        p[k].default_value=v
    m.diffuse_color=(*color,1)
    fabric_finish(m,color)
    return m

plaster=finish("Champagne limestone","bca98e")
tile=finish("Terrazzo","776853",.12,0,.38)
oak=finish("Smoked walnut","794d35")
bronze=finish("Antique brass","be9258",.55)
black=finish("Brushed black iron","222530",.30)
velvet=finish("Ox-blood velvet","953747")
carpet=finish("Midnight carpet","302531")
panel=finish("Acoustic felt","423541")
glow=finish("Marquee bulbs","ffd891",.1,2)
exitlight=finish("Exit lettering","86e2b6",0,1.6)
cream=finish("Ivory enamel","fff1cf",0,.30)
glass=finish("Tinted glazing","365863",.53,0,.19)
accents=[velvet,finish("Lagoon velvet","326166"),finish("Sapphire velvet","454c83")]
poster=[finish("Poster vermilion","bd613b"),finish("Poster teal","418280"),finish("Poster ochre","c99d50")]

def box(name,x,y,z,w,h,d,mat,r=0,collide=False):
    key=(w,h,d,mat,r)
    mesh=library.get(key)
    if mesh is None:
        bm=bmesh.new()
        bmesh.ops.create_cube(bm,size=1)
        for v in bm.verts:
            v.co.x*=w; v.co.y*=d; v.co.z*=h
        if r:
            bmesh.ops.bevel(bm,geom=list(bm.edges),offset=r,segments=3,affect='EDGES')
        mesh=bpy.data.meshes.new(name)
        bm.to_mesh(mesh);bm.free()
        mesh.materials.append(mat)
        library[key]=mesh
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    obj.location=world(x,y,z)
    art.append(obj)
    if collide:
        proxy=bpy.data.objects.new("COLLIDER_"+name,mesh)
        scene.collection.objects.link(proxy)
        proxy.location=obj.location
        proxy.display_type='WIRE'
        proxy.hide_render=True
        proxies.append(proxy)
    return obj

def sign(text,x,y,z,size,mat):
    font=bpy.data.curves.new(text,'FONT')
    font.body=text; font.size=size; font.space_character=1.13
    font.align_x=font.align_y='CENTER';font.resolution_u=4
    obj=bpy.data.objects.new(text,font)
    scene.collection.objects.link(obj)
    obj.location=world(x,y,z); obj.rotation_euler.x=math.pi/2
    font.materials.append(mat);art.append(obj)

enamel=finish("Midnight blue architectural enamel","1c3048",.23,0,.3)
lobby_stone=finish("Pearl travertine","b9ad9b",.04,0,.48)
honed=finish("Ink green honed marble","263c3a",.20,0,.32)
opal=finish("Opal soffit diffuser","ffe6bf",.03,1.15,.32)

def poster_case(x,z,index):
    # Graphic prints made from relief shapes reproduce crisply at street distance.
    box("Backlit poster case",x,2.08,z,1.72,2.56,.13,bronze,.035)
    box("Ivory passepartout",x,2.08,z+.074,1.60,2.43,.025,cream)
    box("Print ground",x,2.08,z+.092,1.48,2.32,.014,enamel)
    ink=poster[index]
    if index==0:
        for j in range(5):
            beam=box("Railway perspective",x-.44+j*.22,2.2,z+.11,.055,1.08,.012,ink)
            beam.rotation_euler.y=(j-2)*.23
    elif index==1:
        for j in range(6):
            wave=box("Tide print",x,1.98+j*.13,z+.11,1.15-abs(j-3)*.09,.065,.012,ink)
            wave.rotation_euler.y=.18
    else:
        for j in range(4):
            orbit=box("Orbital diamonds",x+(j-1.5)*.20,2.22+(j-1.5)*.22,z+.11+j*.007,.32,.32,.012,ink)
            orbit.rotation_euler.y=.785
    sign(["LAST TRAIN","TIDAL LIGHT","ORBITAL DAWN"][index],x,1.47,z+.14,.156,cream)
    sign("M E R I D I A N",x,2.98,z+.14,.102,cream)
    box("Picture rail lamp",x,3.41,z+.11,1.64,.048,.14,opal)

box("Ground slab",0,.04,0,42,.12,26,tile,collide=True)
box("Roof",0,7.35,0,42,.3,26,black,collide=True)
box("Rear wall",0,3.66,-12.9,42,7.22,.2,panel,collide=True)
for side in (-1,1):
    box("Outer wall",side*20.9,3.66,0,.2,7.22,26,plaster,collide=True)
    box("Street facade",side*11.65,3.65,12.87,18.7,7.2,.28,enamel,collide=True)
    # Pilasters turn onto the side elevations so arrivals along the plaza see a finished building.
    for z in (-10.5,-5.25,0,5.25,10.5):
        box("Side elevation bay",side*21.015,3.65,z,.14,6.72,4.86,enamel)
        box("Brass pilaster return",side*21.10,3.67,z-2.30,.055,6.7,.065,bronze)
    box("Side cornice",side*20.98,7.37,0,.35,.22,26.17,bronze)
    for j in range(5):
        x=side*(3.1+j*4.20)
        box("Facade limestone blade",x,3.65,13.15,.31,7.16,.44,lobby_stone,.018)
        box("Blade edge inlay",x,3.65,13.385,.072,7.0,.032,bronze)
    for index,x in enumerate((5.12,9.32,13.52)):
        poster_case(side*x,13.04,index)
    for j in range(10):
        box("Bronze grille",side*(16+j*.23),2.08,13.10,.039,3.46,.14,bronze)
    for x in (4.4,10,18):
        box("Lobby floor joint",side*x,.108,9.5,.028,.012,6.8,bronze)
    # Seating islands between the auditoria preserve sightlines to all three doors.
    x=side*7.0
    box("Floating banquette plinth",x,.30,9.52,3.50,.40,1.30,honed,.065,collide=True)
    box("Banquette upholstery",x,.56,9.52,3.58,.22,1.35,oak,.095)
    box("Banquette backrest",x,.93,9.52,3.44,.69,.31,oak,.10)
    box("Seat base inlay",x,.35,10.18,3.31,.027,.02,bronze)
box("Entry lintel",0,5.65,12.88,4.65,3.25,.32,enamel,collide=True)
for y,w in [(7.45,42.15),(7.68,39.7),(7.90,29)]:
    box("Stepped parapet",0,y,12.84,w,.23,.64,enamel)
    box("Parapet pinstripe",0,y+.03,13.175,w-.18,.032,.028,bronze)
box("Floating canopy soffit",0,4.07,13.74,31,.24,2.35,honed,.06)
box("Marquee fascia",0,4.32,13.75,31.22,.38,2.52,enamel,.09)
for y in (4.19,4.45):
    box("Marquee brass nosing",0,y,15.02,31.04,.046,.068,bronze,.019)
box("Marquee halo",0,4.25,15.056,30.65,.031,.025,glow)
for x in range(-14,15,2):
    box("Canopy downlight",x,3.934,14.22,.84,.025,.19,opal,.009)
box("Theatre nameplate",0,5.72,13.14,26,1.86,.22,enamel,.045)
for side in (-1,1):
    for i in range(3):
        box("Marquee wings",side*(9.0+i*.19),5.75+(i-1)*.18,13.32,4.8-i*.55,.04,.04,bronze)
sign("M E R I D I A N",0,6.02,13.29,.98,opal)
sign("P I C T U R E   P A L A C E",0,5.24,13.29,.34,cream)
for x in (-7,7):
    box("Party wall",x,3.65,-3.48,.22,7.2,18.9,panel,collide=True)
# Deep navy retains its blue cast under the low auditorium lighting.
navy = finish("Indigo upholstered wall panels","293956",0,0,.91)
shadow_blue = finish("Ink acoustic reveal","161f31",0,0,.94)
slate = finish("Slate ceiling tile","28354b",.05,0,.74)
wool = finish("Heathered silver carpet","857f78",0,0,.97)
seat_fabrics = [finish("Tobacco mohair","89776b",0,0,.88),
                finish("Walnut mohair","82726a",0,0,.88),
                finish("Stone mohair","8c8180",0,0,.88)]
welt = finish("Saddle stitch welt","b39c87",0,0,.83)
seam = finish("Deep upholstery stitch","584d47",0,0,.95)
diffuser = finish("Opal ceiling diffuser","e6eafa",0,1.25)
sconce = finish("Amber sconce diffuser","ffd48d",0,1.9)

def lounge_back(name,x,y,z,width,height,depth,material):
    # Rounded shoulders and a convex front distinguish the back cushion from its frame.
    profile = [(-.5,-.34),(-.48,-.45),(-.39,-.5),(.39,-.5),(.48,-.45),
               (.5,-.34),(.49,.31),(.46,.43),(.38,.49),(.22,.5),
               (-.22,.5),(-.38,.49),(-.46,.43),(-.49,.31)]
    key=(name,width,height,depth,material)
    mesh=library.get(key)
    if mesh is None:
        verts=[]; faces=[]
        for scale,longitudinal in [(.92,.50),(1,.24),(1,-.20),(.93,-.43),(.68,-.54)]:
            for px,py in profile:
                dz=longitudinal*depth + py*.14
                verts.append(world(px*width*scale,py*height*scale,dz))
        count=len(profile)
        for ring in range(4):
            for i in range(count):
                a=ring*count+i;b=ring*count+(i+1)%count
                faces.append((a,b,b+count,a+count))
        faces.extend([tuple(reversed(range(count))),tuple(range(4*count,5*count))])
        mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces)
        bm=bmesh.new();bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(mesh);bm.free()
        mesh.materials.append(material);library[key]=mesh
    obj=bpy.data.objects.new(name,mesh);scene.collection.objects.link(obj)
    obj.location=world(x,y,z);art.append(obj)

room_for_art = {}
for n,cx in enumerate([-14,0,14]):
    room_start = len(art)
    accent=seat_fabrics[n]
    box("Wool auditorium carpet",cx,.107,-3.45,13.74,.012,18.65,wool)
    box("Screen surround",cx,3.8,-11.47,11.92,5.53,.26,black,.095)
    box("Recessed screen well",cx,3.8,-11.30,11.52,5.15,.07,shadow_blue,.032)
    box("Stage plinth",cx,.23,-11.36,12.35,.23,2.68,shadow_blue,.07,collide=True)
    box("Carpeted stage cap",cx,.36,-11.36,12.4,.045,2.73,wool,.02)
    box("Stage edge brass",cx,.29,-9.998,12.22,.033,.025,bronze)
    for side in (-1,1):
        box("Lobby portal flank",cx+side*4.2,3.64,6,5.55,7.18,.23,navy,collide=True)
        box("Brass door jamb",cx+side*1.48,1.72,6.14,.14,3.24,.11,bronze)
        box("Wall lining",cx+side*6.80,3.55,-3.44,.11,6.93,18.55,shadow_blue)
        for j in range(6):
            z=-11.12+3.05*j
            box("Tailored acoustic bay",cx+side*6.68,3.55,z,.17,6.50,2.93,navy,.042)
            box("Wall brass reveal",cx+side*6.58,3.51,z-1.45,.022,6.45,.023,bronze)
            if j%2==0:
                box("Backlit sconce mount",cx+side*6.53,4.12,z,.14,1.18,.30,bronze,.028)
                diamond=box("Opal lozenge",cx+side*6.42,4.12,z,.14,.48,.48,sconce,.018)
                diamond.rotation_euler.x=math.pi/4
                cap=box("Folded brass shade",cx+side*6.32,4.27,z,.06,.36,.36,bronze,.012)
                cap.rotation_euler.x=math.pi/4
            else:
                box("Speaker shadow recess",cx+side*6.56,1.79,z,.06,.61,1.67,black,.024)
                for k in range(7):
                    rib=box("Speaker fret",cx+side*6.52,1.79,z-.58+k*.19,.035,.44,.019,bronze)
                    rib.rotation_euler.x=.34 if k%2==0 else -.34
        box("Velvet skirting",cx+side*6.56,.32,-3.45,.12,.39,18.44,shadow_blue)
        for x in (1.35,5.46):
            for z in (-3,-1,1,3):
                box("Aisle guide",cx+side*x,.121,z,.05,.009,.28,sconce)
    box("Acoustic ceiling",cx,6.95,-3.45,13.8,.15,18.6,slate)
    for x in (-5.1,-2.55,0,2.55,5.1):
        box("Ceiling recessed channel",cx+x,6.85,-3.45,.084,.067,18.45,black)
        box("Linear opal strip",cx+x,6.81,-3.45,.029,.012,18.34,diffuser)
    for z in (-10.5,-7.7,-4.9,-2.1,.7,3.5):
        box("Ceiling transverse reveal",cx,6.865,z,13.74,.018,.041,black)
        for side in (-1,1):
            box("Downlight bezel",cx+side*5.92,6.84,z,.23,.045,.23,black,.018)
            box("Downlight lens",cx+side*5.92,6.81,z,.105,.017,.105,diffuser,.008)
    box("Projector wall",cx,5.45,6,2.88,3.7,.23,panel,collide=True)
    box("Portal header",cx,3.44,6.14,3.18,.39,.12,bronze)
    sign("SCREEN  0"+str(n+1),cx,3.47,6.213,.23,black)
    box("Projection port",cx,5.53,5.83,1.05,.48,.12,black)
    box("Projector lens",cx,5.53,5.75,.19,.16,.02,cream,.04)
    box("Safety sign",cx+2.10,2.66,5.83,.7,.27,.08,exitlight)
    for z in (-3,-1,1,3):
        for a in (-4.5,-3.3,-2.1,2.1,3.3,4.5):
            x=cx+a
            box("Recliner plinth",x,.215,z,.92,.21,.68,shadow_blue,.06)
            box("Upholstered seat",x,.37,z,.86,.18,.83,accent,.083,collide=True)
            lounge_back("Welted back perimeter",x,.86,z+.36,.945,1.04,.24,welt)
            lounge_back("Contoured chair back",x,.86,z+.35,.92,1.015,.29,accent)
            lounge_back("Velvet headrest",x,1.14,z+.229,.76,.345,.155,accent)
            box("Seat front welt",x,.35,z-.413,.74,.012,.012,welt)
            for hand in (-1,1):
                box("Recliner side bolster",x+hand*.485,.465,z,.14,.61,.83,accent,.065)
                box("Contrast arm piping",x+hand*.485,.703,z,.169,.03,.805,welt,.014)
                box("Upholstered arm cap",x+hand*.485,.745,z,.174,.094,.808,accent,.043)
                box("Stitch on chair back",x+hand*.305,.834,z+.499,.012,.47,.012,seam)
    for side in (-1,1):
        x=cx+side*4.6
        poster_case(x,6.18,n)
    for offset in (-5.8,5.8):
        box("Bronze lobby ceiling channel",cx+offset,7.105,9.52,.15,.15,6.65,bronze)
        box("Opal lobby ceiling line",cx+offset,7.015,9.52,.064,.035,6.38,opal)
    # Shared portal walls, signs and ceiling rails remain visible from the foyer.
    # Only artwork strictly behind the auditorium entrance is room-specific.
    for obj in art[room_start:]:
        if -obj.location.y < 5.9:
            room_for_art[obj] = n
for side in (-1,1):
    x=side*18.90
    box("Ribbed service island",x,.68,9.70,2.9,1.15,3.75,enamel,.065,collide=True)
    for j in range(19):
        box("Island walnut fluting",x-side*1.46,.68,8.00+j*.18,.045,.97,.05,oak)
    box("Stone countertop",x,1.30,9.70,3.04,.16,3.87,lobby_stone,.05)
    box("Counter brass reveal",x,1.20,9.70,2.96,.035,3.81,bronze)
    if side<0:
        box("Cash register",x-.15,1.49,10.15,.62,.19,.43,black,.035)
        box("Box office screen",x-.16,1.72,10.27,.63,.38,.10,glass,.026)
        box("Ticket dispenser",x+.50,1.53,9.55,.32,.30,.48,enamel,.026)
        for j in range(3):
            box("Ticket strip",x+.50,1.386,9.82+j*.07,.20,.009,.069,cream)
    else:
        box("Popcorn warmer",x,1.89,10.34,1.24,1.02,.83,glass,.04)
        for h in (1.42,2.40):
            box("Warmer brass rim",x,h,10.34,1.32,.09,.89,bronze,.03)
        for i in range(8):
            box("Candy carton",x+.34*(i%4)-.51,1.55,9.10+i//4*.27,.22,.34,.18,poster[i%3],.016)
    box("Suspended service sign",x,3.02,10.56,3.12,.57,.16,enamel,.04)
    for dx in (-1.14,1.14):
        box("Suspension rod",x+dx,5.26,10.56,.038,3.94,.038,bronze)
    sign("BOX OFFICE" if side<0 else "CONCESSIONS",x,3.02,10.654,.26,cream)

# Retain the individually editable geometry, then combine exported meshes by material.
camera_data=bpy.data.cameras.new("Street preview")
cam=bpy.data.objects.new("Street preview",camera_data);scene.collection.objects.link(cam)
camera_data.lens=37
cam.location=world(25,13,53);cam.rotation_euler=(world(0,3,5)-cam.location).to_track_quat('-Z','Y').to_euler()
scene.camera=cam
sun_data=bpy.data.lights.new("Evening sun","SUN");sun_data.energy=3
sun=bpy.data.objects.new("Evening sun",sun_data);scene.collection.objects.link(sun)
sun.rotation_euler=(math.radians(40),math.radians(-18),math.radians(-20))
scene.world=bpy.data.worlds.new("Dusk");scene.world.color=(.24,.25,.31)
scene.render.engine='CYCLES';scene.cycles.samples=16;scene.cycles.use_denoising=False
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
scene.render.resolution_x=800;scene.render.resolution_y=420;scene.render.resolution_percentage=100
scene.render.filepath="//../output/meridian-cinema.png"
for mesh in {obj.data for obj in art if obj.type=="MESH"}:
    fabric_uv(mesh)
glb_only = "--glb-only" in sys.argv
if not glb_only:
    bpy.ops.wm.save_as_mainfile(filepath=str(root/"source/meridian-cinema.blend"))
bpy.context.view_layer.update()
graph=bpy.context.evaluated_depsgraph_get()
groups={}
for obj in art:
    groups.setdefault((room_for_art.get(obj),obj.data.materials[0].name),[]).append(obj)
exports=[]
for (room,name),objects in groups.items():
    verts=[];faces=[]
    for obj in objects:
        ev=obj.evaluated_get(graph);mesh=ev.to_mesh()
        base=len(verts)
        verts.extend(obj.matrix_world @ v.co for v in mesh.vertices)
        faces.extend(tuple(base+i for i in f.vertices) for f in mesh.polygons)
        ev.to_mesh_clear()
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces);mesh.materials.append(bpy.data.materials[name])
    fabric_uv(mesh)
    prefix="Meridian" if room is None else f"Meridian_Room_{room}"
    batch=bpy.data.objects.new(prefix+" "+name,mesh);scene.collection.objects.link(batch);exports.append(batch)
bpy.ops.object.select_all(action='DESELECT')
for o in exports+proxies:
    o.select_set(True)
path=root/"output/meridian-cinema.glb"
bpy.ops.export_scene.gltf(filepath=str(path),use_selection=True,export_texcoords=True,export_animations=False)
raw=path.read_bytes()
assert raw[:4]==b'glTF' and len(raw)==struct.unpack_from('<I',raw,8)[0]
doc=json.loads(raw[20:20+struct.unpack_from('<I',raw,12)[0]])
assert doc.get("images") and all("bufferView" in im for im in doc["images"])
assert sum(n.get('name','').startswith('COLLIDER_') for n in doc['nodes'])==len(proxies)
print("Meridian GLB",len(raw),"bytes;",len(groups),"static batches;",len(proxies),"colliders",flush=True)
if glb_only:
    sys.exit(0)
for o in exports: o.hide_render=True
scene.render.filepath=str(root/"output/meridian-cinema.png")
bpy.ops.render.render(write_still=True)


# Stage a lit screen for an interior contact sheet after the runtime export.
# A still from the house programme suggests projected light in the offline render.
sky_colors = ["303956","475274","716788","a37b91","cf9690","efb58e"]
for i,tint in enumerate(sky_colors):
    ink=finish("Preview horizon "+str(i),tint,glow=.85)
    box("Projected dusk",0,5.8-i*.8,-10.91,10.78,.805,.025,ink)
sign("O R B I T A L   D A W N",0,3.72,-10.87,.42,cream)
sign("M E R I D I A N    P I C T U R E S",0,3.14,-10.86,.16,cream)
for x,y,z,energy,rgb,target in [
    (-5.65,4.1,1.08,160,(1,.70,.44),(-4,0,.5)),
    (5.65,4.1,-5.02,180,(1,.73,.48),(4,0,-5)),
    (0,4,-9.5,520,(.67,.78,1),(0,1,1)),
    (0,6.1,2,460,(.84,.89,1),(0,0,-1))]:
    lamp=bpy.data.lights.new("Preview practical spill","AREA")
    lamp.energy=energy;lamp.color=rgb;lamp.shape='DISK';lamp.size=3.2
    obj=bpy.data.objects.new("Preview practical spill",lamp);scene.collection.objects.link(obj)
    obj.location=world(x,y,z)
    obj.rotation_euler=(world(*target)-obj.location).to_track_quat('-Z','Y').to_euler()
cam.location=world(-4.8,2.12,4.7)
cam.rotation_euler=(world(.7,1.8,-5)-cam.location).to_track_quat('-Z','Y').to_euler()
camera_data.lens=22
scene.cycles.samples=24
scene.render.filepath=str(root/"output/meridian-auditorium.png")
bpy.ops.render.render(write_still=True)
