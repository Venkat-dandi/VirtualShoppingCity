"""Generate a metre-scale independent corner coffee shop. Front faces -Y."""
import math
import random
from pathlib import Path

import bpy
from mathutils import Vector

root = Path("/workspace")
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
bpy.context.preferences.filepaths.save_version = 0
rng = random.Random(24)


def material(name, rgb, roughness=.65, metallic=0, alpha=1):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bs = mat.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value = (*rgb, 1)
    bs.inputs["Roughness"].default_value = roughness
    bs.inputs["Metallic"].default_value = metallic
    if alpha < 1:
        bs.inputs["Alpha"].default_value = alpha
        mat.blend_method = "BLEND"
    return mat


chalk = material("Warm limestone", (.73, .64, .49))
oak = material("Oiled oak", (.34, .145, .05))
sage = material("Bottle green enamel", (.025, .115, .084), .35)
dark = material("Blackened steel", (.035, .047, .044), .32, .65)
gold = material("Brushed brass", (.72, .43, .15), .35, .68)
glass = material("Shopfront glazing", (.58, .79, .81), .12, .1, .15)
clay = material("Terracotta", (.52, .185, .095))
leaf = material("Olive foliage", (.105, .22, .074))
cream = material("Ivory canvas", (.89, .81, .61))
stone = material("Terrazzo", (.41, .38, .32))
units = {}


def part(name, pos, size, mat, kind="box"):
    key = (kind, mat.name)
    if key in units:
        obj = bpy.data.objects.new(name, units[key])
        scene.collection.objects.link(obj)
    else:
        if kind == "box":
            bpy.ops.mesh.primitive_cube_add(size=1)
        elif kind == "round":
            bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=.5, depth=1)
        else:
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=.5)
        obj = bpy.context.object
        obj.data.materials.append(mat)
        obj.data.name = kind + " - " + mat.name
        units[key] = obj.data
    obj.name = name
    obj.location = pos
    obj.scale = size
    return obj


def label(words, pos, height, mat):
    bpy.ops.object.text_add(location=pos, rotation=(math.pi/2, 0, 0))
    obj = bpy.context.object
    obj.name = words
    obj.data.body = words
    obj.data.align_x = "CENTER"
    obj.data.size = height
    obj.data.extrude = .003
    obj.data.materials.append(mat)
    bpy.ops.object.convert(target="MESH")


part("Interior floor", (0, 0, .05), (9, 6, .1), stone)
part("Rear masonry", (0, 2.91, 2), (9, .18, 4), chalk)
for x in (-4.41, 4.41):
    part("Side masonry", (x, 0, 2), (.18, 6, 4), chalk)
    for y in (-2.83, -.95, .95, 2.83):
        part("Facade pilaster", (x, y, 1.93), (.28, .21, 3.86), chalk)
    part("Plinth", (x, 0, .21), (.27, 6, .42), stone)
for z, width, depth, thick, mat in [(3.85,9.24,6.24,.14,chalk),(4.02,9.4,6.4,.20,sage),(4.16,9.50,6.50,.08,gold)]:
    part("Stepped parapet", (0,0,z), (width,depth,thick), mat)
for x in (-4.32,-.81,.81,4.32):
    part("Shopfront pier", (x,-2.98,1.7), (.21,.24,3.4), sage)
for x in (-2.565,2.565):
    part("Panelled stall riser", (x,-2.98,.4), (3.32,.18,.8), sage)
    for offset in (-1.1,0,1.1):
        part("Raised panel", (x+offset,-3.085,.39), (.96,.05,.52), sage)
    part("Display window", (x,-2.97,1.8), (3.31,.025,2.0), glass)
    part("Window sill", (x,-3.01,.81), (3.45,.28,.065), gold)
    for offset in (-.55,.55):
        part("Glazing bar", (x+offset,-2.99,1.9), (.045,.065,2.2), dark)
part("Fascia", (0,-3.03,3.48), (9.04,.26,.65), sage)
label("A L D E R   &   A S H", (0,-3.172,3.39), .36, cream)
# Recessed open glazed door, hinged at the right jamb.
door = bpy.data.objects.new("Entrance hinge", None)
scene.collection.objects.link(door)
door.location = (.72,-2.97,.10)
door.rotation_euler.z = -math.radians(75)
for name, pos, size, mat in [
    ("Door glass",(-.7,0,1.27),(1.35,.035,2.46),glass),
    ("Door stile",(-1.39,0,1.27),(.07,.09,2.54),dark),
    ("Door stile",(0,0,1.27),(.07,.09,2.54),dark),
    ("Door head",(-.7,0,2.51),(1.42,.09,.07),dark),
    ("Kick plate",(-.7,0,.12),(1.42,.09,.24),gold),
    ("Pull handle",(-1.24,-.085,1.08),(.045,.06,.38),gold)]:
    part(name,pos,size,mat).parent = door

for x in (-2.56,2.56):
    for i in range(11):
        xx = x+(i-5)*.304
        mat = cream if i%2 else sage
        canopy = part("Canvas awning", (xx,-3.5,2.98), (.305,1.06,.045), mat)
        canopy.rotation_euler.x = .25
        part("Valance", (xx,-4.0,2.79), (.305,.042,.16), mat)

part("Espresso bar", (1.4,.86,.64), (4.1,1,1.08), oak)
part("Bar top", (1.4,.86,1.22), (4.22,1.1,.1), chalk)
for i in range(27):
    part("Fluted bar front",(-.55+i*.15,.34,.66),(.054,.06,.98),oak)
part("Espresso machine", (1.5,.85,1.55), (1.05,.48,.54), dark)
part("Drip tray",(1.5,.49,1.32),(1,.3,.045),gold)
for z in (1.75,2.43):
    part("Retail shelf",(1.35,2.61,z),(4.6,.42,.075),oak)
    for i in range(13):
        part("Coffee bag",(-.64+i*.325,2.59,z+.19),(.22,.15,.3),clay if i%3 else cream)
for x,y in [(-2.72,-1.57),(-2.72,.64),(2.73,-1.58)]:
    part("Cafe table",(x,y,.85),(.84,.84,.065),oak,"round")
    part("Pedestal",(x,y,.49),(.085,.085,.73),dark,"round")
    part("Foot",(x,y,.13),(.48,.48,.055),dark,"round")
    for dx in (-.68,.68):
        part("Stool seat",(x+dx,y,.56),(.41,.41,.07),clay,"round")
        for leg in (-.13,.13):
            part("Stool frame",(x+dx+leg,y,.32),(.055,.24,.43),dark)
for x in (-4.03,4.03):
    part("Planter",(x,-3.57,.34),(.64,.64,.68),clay,"round")
    part("Olive trunk",(x,-3.57,.96),(.11,.11,.9),oak,"round")
    for i in range(17):
        pos = (x+rng.uniform(-.26,.26),-3.57+rng.uniform(-.24,.24),1.5+rng.uniform(-.27,.32))
        obj = part("Olive crown",pos,(.47,.43,.48),leaf,"leaf")
        obj.rotation_euler.z = rng.random()*math.tau

bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=str(root/"output/alder-cafe.glb"), export_format="GLB", use_selection=True)
# Studio set lives in a separate collection in the editable source.
studio = bpy.data.collections.new("Preview studio")
scene.collection.children.link(studio)
def to_studio(obj):
    for collection in list(obj.users_collection):
        collection.objects.unlink(obj)
    studio.objects.link(obj)
    return obj

to_studio(part("Ground",(0,0,-.09),(200,200,.16),stone))
def aim(obj, target):
    obj.rotation_euler = (Vector(target)-obj.location).to_track_quat("-Z","Y").to_euler()

for pos, power, size in [((-6,-8,10),2100,6),((7,-4,8),1050,5),((0,-.8,3.18),100,2)]:
    bpy.ops.object.light_add(type="AREA",location=pos)
    lamp = to_studio(bpy.context.object)
    lamp.data.energy = power
    lamp.data.shape = "DISK"
    lamp.data.size = size
    aim(lamp,(0,0,1))
bpy.ops.object.camera_add(location=(6.4,-16,6.2))
camera = to_studio(bpy.context.object)
aim(camera,(0,-.35,1.8))
camera.data.type = "ORTHO"
camera.data.ortho_scale = 13.8
scene.camera = camera
scene.world = bpy.data.worlds.new("Daylight")
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs[0].default_value = (.52,.61,.72,1)
scene.render.engine = "CYCLES"
scene.cycles.samples = 128
scene.cycles.use_denoising = False
scene.render.resolution_x, scene.render.resolution_y = 880, 600
scene.render.resolution_percentage = 100
scene.render.filepath = "//../output/alder-cafe.png"
bpy.ops.wm.save_as_mainfile(filepath=str(root/"source/alder-cafe.blend"))
bpy.ops.render.render(write_still=True)
