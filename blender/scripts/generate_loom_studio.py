"""Build Loom Studio in metres. Design coordinates match Three.js (front = +Z)."""
import math
import json
import struct
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.render.threads_mode = "FIXED"
scene.render.threads = 4
bpy.context.preferences.filepaths.save_version = 0


def collection(name):
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c


architecture = collection("Architecture and shopfront")
furniture = collection("Oak joinery and merchandising")
lighting = collection("Light fittings and brasswork")
collision = collection("Runtime collision boxes")
studio = collection("Preview camera and lights")


def linear(value):
    s = value / 255
    return s / 12.92 if s <= .04045 else ((s + .055) / 1.055) ** 2.4


def material(name, code, rough=.65, metal=0, alpha=1, emission=0):
    rgb = tuple(linear(int(code[i:i+2], 16)) for i in (0, 2, 4))
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*rgb, alpha)
    mat.use_nodes = True
    bs = mat.node_tree.nodes.get("Principled BSDF")
    for key, value in [("Base Color", (*rgb, 1)), ("Metallic", metal), ("Roughness", rough),
                       ("Alpha", alpha), ("Emission Color", (*rgb, 1)), ("Emission Strength", emission)]:
        bs.inputs[key].default_value = value
    if alpha < 1:
        mat.blend_method = "BLEND"
    return mat


plaster = material("Limewash - warm shell", "dfd4c2")
ivory = material("Chalk trim", "f1e8d4")
stone = material("Honed cream travertine", "d7bda3", .48)
clay = material("Burnished clay lacquer", "a4553e", .39)
forest = material("Petrol shopfront lacquer", "274744", .38)
bronze = material("Dark bronzed steel", "343c39", .39, .48)
gold = material("Satin brass", "c5a064", .35, .67)
oak = material("Oiled European oak", "ac7d54", .54)
walnut = material("Smoked oak", "70503d", .52)
boards = [material("Oak plank %d" % n, c) for n,c in enumerate(("b88a64","c19570","ba8e64","b48661"))]
linen = material("Woven oat curtain", "c8b5a3", .89)
sage = material("Washed eucalyptus cotton", "7b8c77", .91)
glass = material("Street glazing", "a8c4c2", .13, .12, .12)
mirror = material("Mirror backing", "92aaa4", .14, .65)
luminous = material("Warm LED diffuser", "ffe4b4", .42, emission=2.0)


def pos(v):
    return (v[0], -v[2], v[1])


def relocate(obj, group, name, mat):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    group.objects.link(obj)
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    return obj


def block(name, p, size, mat, group=furniture, bevel=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos(p))
    obj = relocate(bpy.context.object, group, name, mat)
    obj.scale = (size[0], size[2], size[1])
    if bevel:
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        edge = obj.modifiers.new("Eased corners", "BEVEL")
        edge.width = bevel
        edge.segments = 3
    return obj


def hull(name, p, size):
    obj = block("COLLIDER_" + name, p, size, None, collision)
    obj.display_type = "WIRE"
    obj.hide_render = True


def wall(name, p, size, mat):
    block(name, p, size, mat, architecture)
    hull(name, p, size)


def rod(name, start, end, r, mat, group=lighting, facets=16):
    a,b = Vector(pos(start)), Vector(pos(end))
    bpy.ops.mesh.primitive_cylinder_add(vertices=facets, radius=r, depth=(b-a).length, location=(a+b)/2)
    obj = relocate(bpy.context.object,group,name,mat)
    obj.rotation_euler = (b-a).to_track_quat("Z","Y").to_euler()
    for face in obj.data.polygons:
        face.use_smooth = len(face.vertices)==4
    return obj


def typeface(name, text, p, height, mat, spacing=1.15):
    font=bpy.data.curves.new(name, "FONT")
    font.body=text
    font.align_x="CENTER"
    font.align_y="CENTER"
    font.size=height
    font.space_character=spacing
    font.extrude=.002
    font.resolution_u=4
    obj=bpy.data.objects.new(name,font)
    furniture.objects.link(obj)
    obj.location=pos(p)
    obj.rotation_euler.x=math.pi/2
    font.materials.append(mat)


# A step in the back right wall keeps the north avenue open.
for title,x,z,w,d in [("Front hall",.315,-.9,7.67,7.8),("Rear hall",-.46,-6.8,6.12,4.0)]:
    block(title+" subfloor",(x,.065,z),(w,.074,d),walnut,architecture)
    wall(title+" roof",(x,4.00,z),(w,.20,d),ivory)
    block(title+" roof felt",(x,4.095,z),(w-.12,.012,d-.12),bronze,architecture)
    # Offset the joints between individual lengths of oak.
    strips=round(w/.3)
    for i in range(strips):
        left=x-w/2+(i+.5)*w/strips
        start=z-d/2
        ends=[start,min(start+1.6+.67*(i%3),z+d/2)]
        while ends[-1]<z+d/2:
            ends.append(min(ends[-1]+2.85,z+d/2))
        for j,(a,b) in enumerate(zip(ends,ends[1:])):
            block("Oak parquet plank",(left,.106,(a+b)/2),(w/strips-.004,.014,b-a-.004),boards[(i*3+j)%4],architecture)

wall("West wall",(-3.45,2,-2.9),(.14,3.93,11.8),plaster)
wall("East gallery wall",(4.08,2,-.9),(.14,3.93,7.8),plaster)
wall("Return at north avenue",(3.375,2,-4.73),(1.55,3.93,.14),plaster)
wall("Rear east wall",(2.53,2,-6.8),(.14,3.93,4),plaster)
wall("North wall",(-.46,2,-8.73),(6.12,3.93,.14),clay)
for x,z,length in [(-3.367,-2.9,11.8),(3.997,-.9,7.8),(2.447,-6.8,4)]:
    block("Recessed baseboard",(x,.195,z),(.03,.16,length),walnut)

wall("Loom fascia",(.315,3.56,2.92),(7.67,.78,.16),forest)
block("Fascia lower moulding",(.315,3.169,3.005),(7.70,.065,.16),gold,architecture)
block("Fascia upper crown",(.315,3.93,3.01),(7.70,.095,.20),forest,architecture)
typeface("Raised brass shop letters","L O O M   S T U D I O",(0,3.62,3.028),.39,ivory)
typeface("Shop subline","C L O T H I N G   A T E L I E R",(0,3.35,3.028),.099,gold)
for left,right in [(-3.52,-1.25),(1.25,4.15)]:
    mid=(left+right)/2
    hull("Front window "+str(mid),(mid,1.64,2.92),(right-left,3.08,.16))
    block("Panelled spandrel",(mid,.37,2.94),(right-left,.54,.14),forest,architecture)
    for y in [.625,3.10]:
        block("Show window transom",(mid,y,2.94),(right-left,.085,.14),forest,architecture)
    for x in [left+.035,mid,right-.035]:
        block("Bronze mullion",(x,1.858,2.94),(.058,2.43,.13),forest,architecture)
    block("Window",(mid,1.86,2.94),(right-left-.075,2.39,.008),glass,architecture)
    block("Stone sill",(mid,.65,2.94),(right-left,.045,.27),stone,architecture)
    block("Entrance canopy",(mid,3.06,3.28),(right-left,.066,.76),forest,architecture)
    block("Canvas piping",(mid,3.018,3.66),(right-left,.06,.035),gold,architecture)
    # Pulled-open sliding doors leave the main portal clear.
    x=right-.40 if mid<0 else left+.40
    block("Stacked sliding leaf",(x,1.62,2.79),(.72,2.95,.012),glass,architecture)
    block("Door stile",(x,1.62,2.78),(.028,2.95,.034),gold,architecture)

# Hero display: three individual brass rails on a travertine gallery wall.
block("Gallery backing",(-.35,1.63,-6.99),(5.37,3.04,.21),stone,bevel=.045)
hull("Gallery backing",(-.35,1.63,-6.99),(5.37,3.04,.21))
for i,x in enumerate([-2.05,-.35,1.35]):
    block("Cloth display inset",(x,1.71,-6.873),(1.55,2.60,.035),[linen,ivory,linen][i],bevel=.035)
    rod("Merchandise rail",(x,2.10,-6.89),(x,2.10,-6.655),.017,gold)
    block("Picture light arm",(x,2.98,-6.79),(.041,.035,.25),gold)
    block("Gallery light shade",(x,2.96,-6.65),(.86,.064,.07),bronze,bevel=.02)
    block("Gallery diffuser",(x,2.925,-6.65),(.79,.01,.054),luminous)
typeface("Collection header","S T U D I O   E S S E N T I A L S",(-.37,3.44,-8.64),.29,ivory)

# Sales wall, tote plinth, seasonal folded stock and checking counter.
block("Tote display block",(3.13,.50,-1.75),(1.20,.80,.9),oak,bevel=.035)
block("Travertine display top",(3.13,.90,-1.75),(1.26,.06,.96),stone,bevel=.017)
hull("Tote plinth",(3.13,.52,-1.75),(1.26,.84,.96))
for i in range(12):
    block("Plinth oak reeding",(2.59+.1*i,.53,-1.28),(.025,.65,.025),walnut)
for y in [.90,1.62,2.32]:
    block("Floating shelf",(3.75,y,-.15),(.49,.055,2.12),oak,bevel=.013)
    for j,z in enumerate([-.82,-.17,.48]):
        for k in range(2):
            block("Folded jersey",(3.73,y+.065+.072*k,z),(.37,.072,.44),[clay,sage,linen][(j+k)%3],bevel=.027)
hull("Shelf ends",(3.76,1.38,-.15),(.5,2.48,2.12))
block("Cash counter",(2.99,.54,-3.85),(1.76,.84,.72),walnut,bevel=.035)
block("Cash wrap slab",(2.99,.99,-3.85),(1.84,.08,.78),stone,bevel=.02)
hull("Counter",(2.99,.57,-3.85),(1.84,.93,.78))
block("Payment terminal",(3.4,1.10,-3.86),(.28,.14,.20),bronze,bevel=.014)
block("Ledger",(2.71,1.045,-3.77),(.32,.027,.23),linen)

# A framed full-length mirror and a recessed dressing nook behind the screen.
block("Mirror backplate",(-3.345,1.43,-3),(.06,2.36,1.51),gold,bevel=.028)
block("Mirror silver",(-3.302,1.43,-3),(.021,2.24,1.38),mirror)
for i in range(32):
    x=-3.29+i*.044
    z=-4.37+.056*math.cos(i*.62)
    rod("Fitting curtain pleat",(x,.16,z),(x,2.78,z),.039,linen,facets=10)
rod("Curtain track",(-3.34,2.84,-4.37),(-1.88,2.84,-4.37),.023,gold)
hull("Curtain screen",(-2.6,1.47,-4.37),(1.46,2.62,.13))
for x in [-3.07,-2.63]:
    for z in [-4.99,-5.91]:
        block("Stool leg",(x,.31,z),(.055,.4,.055),walnut)
block("Dressing stool seat",(-2.85,.55,-5.45),(.67,.12,1.17),sage,bevel=.052)
hull("Dressing stool",(-2.85,.36,-5.45),(.67,.51,1.17))

for z in [-6,-3,0,2.2]:
    block("Ceiling joist",(-.45,3.78,z),(5.90,.13,.11),oak)
for x in [-2.61,1.92]:
    block("Ceiling track",(x,3.74,-2.65),(.045,.053,10.56),bronze)
    for z in [1.5,-1.5,-4.6,-6.35]:
        rod("Track lamp barrel",(x,3.71,z),(x,3.53,z-.082),.088,bronze)
        rod("Porcelain optic",(x,3.527,z-.082),(x,3.512,z-.092),.075,luminous)
for i in range(30):
    block("Entry coir rib",(-.93+i*.064,.123,2.37),(.055,.012,.78),walnut)


def aim(obj,target):
    obj.rotation_euler=(Vector(pos(target))-obj.location).to_track_quat("-Z","Y").to_euler()


def area(name,p,target,power,color,size):
    bpy.ops.object.light_add(type="AREA",location=pos(p))
    obj=relocate(bpy.context.object,studio,name,None)
    obj.data.energy=power;obj.data.size=size;obj.data.color=color
    aim(obj,target)


area("Front daylight",(0,2.8,4.7),(-.2,1,-3.4),340,(.87,.94,1),3.1)
for x in [-2.2,1.8]:
    for z in [1,-2.7,-6.15]:
        area("Warm gallery wash",(x,3.6,z),(x*.7,1.25,z-.7),140,(1,.86,.68),1.85)
bpy.ops.object.camera_add(location=pos((-.67,1.62,1.68)))
cam=relocate(bpy.context.object,studio,"Tour - doorway",None)
aim(cam,(-.08,1.49,-4.6))
cam.data.lens=20
scene.camera=cam
scene.world=bpy.data.worlds.new("Soft neutral exterior")
scene.world.color=(.34,.34,.34)
scene.render.engine="CYCLES"
scene.cycles.samples=20
scene.cycles.max_bounces=4
scene.cycles.diffuse_bounces=2
scene.cycles.use_denoising=False
# The approved container has no OpenImageDenoise library. Guide the preview
# compositor's spatial filter with the albedo pass to preserve type and seams.
scene.view_layers[0].use_pass_diffuse_color=True
scene.use_nodes=True
tree=scene.node_tree
layers=tree.nodes.get("Render Layers")
filtered=tree.nodes.new("CompositorNodeBilateralblur")
filtered.iterations=2
filtered.sigma_space=2.5
filtered.sigma_color=.10
tree.links.new(layers.outputs["Image"],filtered.inputs["Image"])
tree.links.new(layers.outputs["DiffCol"],filtered.inputs["Determinator"])
tree.links.new(filtered.outputs["Image"],tree.nodes.get("Composite").inputs["Image"])
scene.render.resolution_x=900;scene.render.resolution_y=600;scene.render.resolution_percentage=100
scene.render.filepath="//../output/loom-studio.png"
for folder in ["source","output"]:
    (ROOT/folder).mkdir(exist_ok=True)
bpy.ops.object.select_all(action="DESELECT")
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/"source/loom-studio.blend"))

# Keep individual pieces editable in the source. Bake trim and letters into
# one static mesh per material for the runtime, leaving box proxies separate.
groups={}
deps=bpy.context.evaluated_depsgraph_get()
for group in [architecture,furniture,lighting]:
    for obj in list(group.objects):
        evaluated=obj.evaluated_get(deps)
        mesh=bpy.data.meshes.new_from_object(evaluated)
        mesh.transform(obj.matrix_world)
        baked=bpy.data.objects.new("Baked "+obj.name,mesh)
        scene.collection.objects.link(baked)
        groups.setdefault(mesh.materials[0].name,[]).append(baked)
exports=[]
for name,parts in groups.items():
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:p.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]
    if len(parts)>1:
        bpy.ops.object.join()
    obj=bpy.context.object
    obj.name="Loom • "+name
    exports.append(obj)
bpy.ops.object.select_all(action="DESELECT")
for obj in [*exports,*collision.objects]:
    obj.select_set(True)
    obj.hide_render=False
path=ROOT/"output/loom-studio.glb"
bpy.ops.export_scene.gltf(filepath=str(path),use_selection=True,export_animations=False,
                         export_texcoords=False,export_tangents=False,export_yup=True)
raw=path.read_bytes()
assert raw[:4]==b"glTF" and struct.unpack_from("<I",raw,8)[0]==len(raw)
json_len=struct.unpack_from("<I",raw,12)[0]
doc=json.loads(raw[20:20+json_len])
proxies=[n for n in doc["nodes"] if n.get("name","").startswith("COLLIDER_")]
triangles=sum(doc["accessors"][p["indices"]]["count"]//3 for mesh in doc["meshes"] for p in mesh["primitives"])
assert len(proxies)==len(collision.objects) and 10<len(proxies)<30
assert triangles<45000 and len(exports)<24 and "cameras" not in doc
print(f"Validated Loom Studio: {len(exports)} visual batches, {len(proxies)} colliders, {triangles} triangles, {len(raw)} bytes",flush=True)
for obj in exports:obj.hide_render=True
for obj in collision.objects:obj.hide_render=True
# Stage the separately authored product for the interior photograph without
# duplicating the garment inside the shell GLB or its editable source file.
garment=ROOT/"output/loom-tee.glb"
if garment.exists():
    bpy.ops.import_scene.gltf(filepath=str(garment))
    imported=list(bpy.context.selected_objects)
    for idx,(x,tint) in enumerate([(-2.05,"c47861"),(-.35,"405779"),(1.35,"778469")]):
        mount=bpy.data.objects.new("Preview garment "+str(idx),None)
        studio.objects.link(mount)
        mount.location=pos((x,1.24,-6.68))
        for original in imported:
            if original.type!="MESH":continue
            ob=original.copy()
            ob.data=original.data.copy()
            transform=original.matrix_world.copy()
            studio.objects.link(ob)
            ob.parent=mount
            ob.matrix_local=transform
            for slot in ob.material_slots:
                if slot.material and slot.material.name.startswith("Cotton "):
                    dyed=slot.material.copy()
                    rgb=tuple(linear(int(tint[i:i+2],16)) for i in (0,2,4))
                    dyed.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value=(*rgb,1)
                    slot.material=dyed
        block("Preview rail label",(x,.96,-6.68),(.73,.19,.045),bronze)
        typeface("Preview colour",["CLAY","INDIGO","MOSS"][idx],(x,.96,-6.65),.086,ivory)
    for ob in imported:ob.hide_render=True
scene.render.filepath=str(ROOT/"output/loom-studio.png")
bpy.ops.render.render(write_still=True)
