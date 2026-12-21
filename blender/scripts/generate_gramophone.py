"""Needle & Groove's fluted brass rooftop sign and its studio illustration."""
import bpy, math
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parent.parent
for folder in ["source","output"]: (root/folder).mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(name,rgb,metal=0):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*rgb,1)
    m.use_nodes=True
    bs=m.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value=(*rgb,1)
    bs.inputs["Metallic"].default_value=metal
    bs.inputs["Roughness"].default_value=.35
    return m
oak=mat("Ox-blood lacquer",(.29,.065,.075))
rim=mat("Honey brass",(.83,.48,.13),.54)
dark=mat("Record",(.022,.038,.049))
inner=mat("Bell interior",(.58,.26,.068),.36)
def block(p,s,m):
    bpy.ops.mesh.primitive_cube_add(size=1,location=p)
    o=bpy.context.object;o.dimensions=s;o.data.materials.append(m)
def disc(p,r,d,m):
    bpy.ops.mesh.primitive_cylinder_add(vertices=40,radius=r,depth=d,location=p)
    bpy.context.object.data.materials.append(m)
block((0,0,.25),(2,1.7,.5),oak)
block((0,0,.51),(2.08,1.78,.08),rim)
disc((-.20,-.18,.60),.59,.09,dark)
disc((-.20,-.18,.654),.16,.02,rim)
for i in range(3):
    bpy.ops.mesh.primitive_torus_add(location=(-.2,-.18,.649),major_radius=.34+i*.09,minor_radius=.008,major_segments=48,minor_segments=4)
    bpy.context.object.data.materials.append(dark)
# Sweep a scalloped trumpet along a curved centreline. The open bell faces the street.
verts=[];faces=[];steps=23;around=60
for j in range(steps):
    t=j/(steps-1)
    center=Vector((.63-.84*t,.53-.98*t*t,.55+1.7*t))
    tangent=Vector((-.84,-1.96*t,1.7)).normalized()
    u=tangent.cross(Vector((0,0,1))).normalized()
    v=tangent.cross(u)
    for k in range(around):
        a=k*2*math.pi/around
        radius=(.075+.82*t**3.3)*(1+.085*t*t*math.cos(10*a))
        verts.append(center+radius*(math.cos(a)*u+math.sin(a)*v))
        if j: faces.append(((j-1)*around+k,(j-1)*around+(k+1)%around,j*around+(k+1)%around,j*around+k))
mesh=bpy.data.meshes.new("Scalloped acoustic horn")
mesh.from_pydata(verts,[],faces)
horn=bpy.data.objects.new("Flower bell",mesh)
bpy.context.collection.objects.link(horn)
mesh.materials.append(rim);mesh.materials.append(inner)
for p in mesh.polygons:p.material_index=int(p.index%3==0)
bpy.ops.object.select_all(action="SELECT")
bpy.context.view_layer.objects.active=horn
bpy.ops.object.join()
bpy.ops.wm.save_as_mainfile(filepath=str(root/"source/needle-gramophone.blend"))
bpy.ops.export_scene.gltf(filepath=str(root/"output/needle-gramophone.glb"),use_selection=True)
block((0,0,-.10),(100,100,.19),mat("Midnight velvet",(.08,.068,.12)))
def aim(obj,p):obj.rotation_euler=(Vector(p)-obj.location).to_track_quat("-Z","Y").to_euler()
for loc,power,col,size in [((1,-5,6),900,(1,.77,.53),4),((-4,-1,4),600,(.67,.78,1),4),((1,3,5),900,(1,.55,.32),3)]:
    bpy.ops.object.light_add(type="AREA",location=loc)
    lamp=bpy.context.object;lamp.data.energy=power;lamp.data.color=col;lamp.data.size=size;aim(lamp,(0,0,1))
bpy.ops.object.camera_add(location=(-3.8,-5.8,4.2))
cam=bpy.context.object;aim(cam,(0,0,1.30))
cam.data.type="ORTHO";cam.data.ortho_scale=4.2
s=bpy.context.scene;s.camera=cam;s.world=bpy.data.worlds.new("Studio");s.world.color=(.28,.25,.28)
s.render.engine="CYCLES";s.cycles.samples=24;s.cycles.use_denoising=False
s.render.resolution_x=900;s.render.resolution_y=700;s.render.resolution_percentage=100
s.render.filepath=str(root/"output/needle-gramophone.png")
bpy.ops.render.render(write_still=True)
