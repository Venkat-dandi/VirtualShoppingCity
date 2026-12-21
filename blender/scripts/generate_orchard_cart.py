"""Build the Orchard pushcart, export its game mesh and render its illustrated portrait."""
import bpy, math, random
from pathlib import Path
from mathutils import Vector
root = Path(__file__).resolve().parent.parent
out = root / "output"
out.mkdir(exist_ok=True)
(root / "source").mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
palette = {}
def paint(obj, name, rgb):
    if name not in palette:
        mat = bpy.data.materials.new(name)
        mat.diffuse_color = (*rgb, 1)
        palette[name] = mat
    obj.data.materials.append(palette[name])
    return obj

def block(name, xyz, size, tint, rgb):
    bpy.ops.mesh.primitive_cube_add(size=1, location=xyz)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = size
    return paint(obj,tint,rgb)

def round_part(name, xyz, size, tint, rgb):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, location=xyz)
    obj=bpy.context.object
    obj.name=name
    obj.scale=size
    return paint(obj,tint,rgb)
jade=(.065,.29,.19)
gold=(.75,.46,.15)
cream=(.93,.79,.55)
wood=(.39,.19,.085)
block("Lacquered cart", (0,0,.69),(2.8,1.17,.59),"Jade",jade)
for x in [-1.22,1.22]:
    for y in [-.49,.49]:
        block("Canopy upright",(x,y,1.55),(.055,.055,1.65),"Brass",gold)
for x in [-.99,.99]:
    for y in [-.63,.63]:
        bpy.ops.mesh.primitive_torus_add(major_segments=20,minor_segments=6,location=(x,y,.39),rotation=(math.pi/2,0,0),major_radius=.30,minor_radius=.047)
        paint(bpy.context.object,"Rubber",(.044,.056,.052))
        for a in range(4):
            spoke=block("Wheel spokes",(x,y,.39),(.57,.045,.035),"Brass",gold)
            spoke.rotation_euler.y=a*math.pi/4
for i in range(11):
    x=(i-5)*.277
    shade=jade if i%2==0 else cream
    tint="Jade" if i%2==0 else "Canvas"
    for side in [-1,1]:
        panel=block("Striped canopy",(x,.37*side,2.40),(.28,.80,.065),tint,shade)
        panel.rotation_euler.x=-side*.22
        round_part("Scalloped valance",(x,.755*side,2.28),(.139,.05,.15),tint,shade)
rng=random.Random(42)
for i,(color,rgb) in enumerate([("Blood orange",(.91,.25,.035)),("Crimson apple",(.64,.065,.073)),("Pear",(.49,.63,.11))]):
    cx=(i-1)*.86
    block("Fruit crate",(cx,0,1.00),(.82,1.02,.09),"Cedar",wood)
    for y in [-.49,.49]:
        block("Crate rim",(cx,y,1.09),(.83,.05,.17),"Cedar",wood)
    for row in range(3):
        for col in range(3):
            x=cx+(col-1)*.238
            y=(row-1)*.244
            z=1.19+rng.uniform(0,.035)
            round_part(color,(x,y,z),(.125,.125,.13),color,rgb)
            leaf=round_part("Leaf",(x+.033,y,z+.122),(.047,.023,.012),"Leaf",(.085,.29,.095))
            leaf.rotation_euler.z=rng.uniform(-1,1)
block("Painted sign",(0,-.618,.74),(1.72,.047,.41),"Canvas",cream)
bpy.ops.object.text_add(location=(0,-.645,.74),rotation=(math.pi/2,0,0))
sign=bpy.context.object
sign.data.body="O R C H A R D"
sign.data.align_x="CENTER"
sign.data.align_y="CENTER"
sign.data.size=.22
paint(sign,"Jade",jade)
bpy.ops.object.convert(target="MESH")
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.join()
cart=bpy.context.object
cart.name="Orchard fruit cart"
bpy.context.scene.cursor.location=(0,0,0)
bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
bpy.ops.wm.save_as_mainfile(filepath=str(root/"source/orchard-cart.blend"))
bpy.ops.export_scene.gltf(filepath=str(out/"orchard-cart.glb"),use_selection=True,export_format="GLB",export_yup=True)
# Studio illustration with a pool of lamplight and a midnight teal floor.
block("Studio",(0,0,-.15),(200,200,.3),"Studio",(.075,.14,.15))
def light(xyz,color,power,size):
    bpy.ops.object.light_add(type="AREA",location=xyz)
    lamp=bpy.context.object
    lamp.data.energy=power
    lamp.data.color=color
    lamp.data.shape="DISK"
    lamp.data.size=size
    lamp.rotation_euler=(Vector((0,0,1))-lamp.location).to_track_quat("-Z","Y").to_euler()
light((2,-5,6),(1,.78,.56),700,5)
light((-3,2,5),(.49,.70,1),600,4)
light((0,0,2.18),(1,.78,.48),30,1.4)
bpy.ops.object.camera_add(location=(4,-6,3.7))
cam=bpy.context.object
cam.rotation_euler=(Vector((0,0,1.18))-cam.location).to_track_quat("-Z","Y").to_euler()
cam.data.type="ORTHO"
cam.data.ortho_scale=4.9
s=bpy.context.scene
s.camera=cam
s.world=bpy.data.worlds.new("Twilight")
s.world.color=(.25,.29,.32)
s.render.engine="CYCLES"
s.cycles.samples=12
s.cycles.use_denoising=False
s.render.resolution_x=900
s.render.resolution_y=700
s.render.resolution_percentage=100
s.render.filepath=str(out/"orchard-cart.png")
bpy.ops.render.render(write_still=True)
