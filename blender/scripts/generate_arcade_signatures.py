"""Eleven signature goods for the arcade counters, modeled in their shop's palette."""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from retail_studio import (amber, box, brass, cream, crumb, crust, finish, gold, green,
                           label, lathe, line, linen, mat, navy, oak, oval, part, rubber,
                           steel, export_preview)


def surface(points, faces, material):
    mesh = bpy.data.meshes.new(material.name)
    mesh.from_pydata(points, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(material.name, mesh)
    bpy.context.collection.objects.link(obj)
    return part(obj, material)


def facade(points, y, material):
    return surface([(x,y,z) for x,z in points], [tuple(range(len(points)))], material)


def arc(center, radius, low, high, thickness, material, vertical=False):
    cx,cy,cz=center
    points=[]
    for i in range(49):
        a=low+(high-low)*i/48
        if vertical: points.append((cx+radius*math.cos(a),cy,cz+radius*math.sin(a)))
        else: points.append((cx+radius*math.cos(a),cy+radius*math.sin(a),cz))
    return line(points,thickness,material)


teal=mat('Peacock paper',(.025,.32,.32),.72)
pale=mat('Seafoam paper',(.27,.63,.50),.73)
rose=mat('Rose silk',(.55,.117,.23),.30)
purple=mat('Midnight indigo',(.082,.071,.19),.5)
milk=mat('Steeped chai',(.56,.29,.115),.23)
glaze=mat('Cobalt glaze',(.11,.23,.48),.20)
sky=mat('Apricot ink',(.94,.49,.25),.67)
clay=mat('Slipcast terracotta',(.56,.22,.115),.66)

# Folded origami sample on a staggered pack of coloured sheets.
for i,m in enumerate([purple,cream,teal,pale]):
    o=box((0,0,i*.009+.003),(.62,.5,.007),m,.003)
    o.rotation_euler.z=(i-1.5)*.035
for side in (-1,1):
    wing=[(0,-.08,.18),(.075*side,0,.16),(.35*side,.12,.39),(.04*side,.12,.19)]
    surface(wing,[(0,1,2),(0,2,3)],pale if side==-1 else teal)
surface([(0,-.23,.3),(-.056,-.03,.14),(0,.14,.18),(.055,-.03,.14),(0,-.02,.24)],
        [(0,1,4),(1,2,4),(2,3,4),(3,0,4)],teal)
surface([(0,-.23,.31),(.024,-.18,.19),(-.025,-.18,.19),(0,-.32,.259)],
        [(0,1,2),(0,3,1),(0,2,3)],pale)
surface([(0,.1,.17),(-.04,.05,.15),(.025,.27,.35),(.045,.05,.16)],[(0,1,2),(0,2,3)],teal)
finish('paper-cranes')

# The dough is a widening, raised spiral, with a thin amber glaze following its crown.
lathe((0,0,0),[(.22,.006),(.287,.028),(.304,.077),(.297,.11)],crust)
points=[]
for i in range(135):
    t=i/134; a=t*math.tau*3.55
    r=.266*(1-t)+.012
    points.append((r*math.cos(a),r*math.sin(a),.10+.046*math.sin(t*math.pi/2)))
line(points,.047,crumb)
line([(x,y,z+.044) for x,y,z in points],.008,gold)
finish('honey-roll')

# Half-slipped record showing its grooves and a two-ink cover.
box((-.085,.014,.285),(.55,.034,.55),purple,.005)
disc=lathe((.11,.035,.295),[(.28,0),(.282,.010),(.28,.014)],rubber,80)
disc.rotation_euler.x=math.pi/2
for r in (.164,.179,.197,.218,.242,.26,.269):
    arc((.11,.017,.295),r,-math.pi/2,math.pi/2,.0016,navy,True)
center=lathe((.11,.017,.295),[(.091,0),(.091,.003)],sky)
center.rotation_euler.x=math.pi/2
for i in range(7):
    x=-.29+i*.052
    box((x,-.009,.251),(.023,.006,.124+.15*(1+math.sin(i*.59))/2),[rose,sky][i%2],.002)
label('EVENING',(-.085,-.011,.451),.072,cream)
label('J A Z Z   E P',(-.085,-.011,.069),.039,cream)
finish('jazz-record')

# Pocket planisphere, with brass pivot, calibration marks and constellation lines.
dial=lathe((0,.02,.322),[(.314,0),(.32,.014),(.31,.039)],brass,80)
dial.rotation_euler.x=math.pi/2
dial=lathe((0,-.019,.322),[(.295,0),(.295,.004)],navy,80)
dial.rotation_euler.x=math.pi/2
for i in range(48):
    a=math.tau*i/48
    line([(r*math.cos(a),-.025,.322+r*math.sin(a)) for r in (.283,.262 if i%4==0 else .274)],.002,cream)
for xx,zz in [(-.075,.36),(.085,.4),(.049,.26)]:
    pts=[(xx-.077,-.029,zz+.037),(xx-.031,-.029,zz+.06),(xx+.018,-.029,zz-.012),(xx+.084,-.029,zz+.016)]
    line(pts,.0015,pale)
    for p in pts: oval(p,(.008,.003,.008),cream,10,6)
label('STARLING',(0,-.03,.167),.038,cream)
oval((0,-.031,.322),(.015,.011,.015),brass)
finish('sky-chart')

# Die-cut comet pin with a raised gilt silhouette, mounted on a maker's card.
box((0,0,.241),(.40,.027,.48),cream,.012)
comet=[(-.14,.26),(-.045,.29),(-.09,.35),(.009,.30),(.035,.361),(.068,.32),(.114,.31),(.133,.268),(.121,.219),(.087,.19),(.043,.194),(.013,.22),(-.11,.19),(-.049,.246)]
facade(comet,-.023,brass)
facade([(x*.91,.267+(z-.267)*.87) for x,z in comet],-.024,teal)
arc((.069,-.026,.258),.042,0,math.tau,.004,brass,True)
label('P O C K E T',(0,-.016,.103),.031,navy)
label('PLANET',(0,-.016,.06),.033,navy)
finish('comet-pin')

# Delicate maidenhair leaflets get a midrib fold and rounded outer lobes.
soil=mat('Potting earth',(.068,.035,.014),.98)
leaf_light=mat('Young fern leaflet',(.21,.46,.11),.58)
lathe((0,0,0),[(.117,0),(.155,.185),(.167,.188),(.167,.218),(.147,.222),(.143,.195)],clay)
lathe((0,0,.196),[(.143,0),(.145,.009)],soil)
for j in range(13):
    a=j*2.39996
    radial=Vector((math.cos(a),math.sin(a),0))
    side=Vector((-math.sin(a),math.cos(a),0))
    height=.24+.105*(.5+.5*math.sin(j*1.79))
    spread=.16+.12*(.5+.5*math.cos(j*1.88))
    def stalk(t):
        return radial*(t**1.2*spread)+Vector((0,0,.201+height*math.sin(t*2.02)))
    line([stalk(i/11) for i in range(12)],.0023,green)
    for i in range(2,10):
        t=i/11
        for sign in (-1,1):
            base=stalk(t)
            tip=base+sign*side*(.068*math.sin(t*math.pi))+.03*radial+Vector((0,0,.021))
            width=radial*.021
            pts=[base,tip-width,tip+radial*.003+Vector((0,0,.004)),tip+width,(tip+base)*.5+Vector((0,0,.005))]
            surface(pts,[(0,1,4),(1,2,4),(2,3,4),(3,0,4)],leaf_light if (j+i)%3==0 else green)
finish('fern-pot')

# Relief illustration of Market Street, set into an oak gallery frame.
box((0,0,.285),(.7,.038,.55),oak)
box((0,-.022,.285),(.67,.014,.52),cream)
bg=[(-.273,.11),(.273,.11),(.273,.47),(-.273,.47)]
facade(bg,-.031,pale)
sun=lathe((.14,-.033,.39),[(.046,0),(.046,.001)],sky)
sun.rotation_euler.x=math.pi/2
for i in range(6):
    x=-.27+i*.089
    h=.20+[.05,.105,.083,.13,.04,.068][i]
    facade([(x,.11),(x+.086,.11),(x+.086,h),(x+.045,h+.031),(x,h)],-.037,[navy,teal,clay][i%3])
    for k in range(2):
        for row in range(2):
            xx=x+.016+k*.039; zz=.14+row*.053
            facade([(xx,zz),(xx+.015,zz),(xx+.015,zz+.025),(xx,zz+.025)],-.038,cream)
label('M A R K E T   S T R E E T',(0,-.034,.067),.028,navy)
finish('street-print')

# Chai in a ribbed terracotta kulhad, served with cinnamon sticks on a saucer.
lathe((0,0,0),[(.082,0),(.16,.003),(.191,.017),(.196,.031),(.181,.033),(.133,.017)],clay)
lathe((0,0,.019),[(.083,0),(.092,.018),(.126,.105),(.152,.208),(.151,.219),(.139,.219),(.134,.208)],clay,64,.022,cap_top=False)
lathe((0,0,.224),[(.137,0),(.138,.002)],milk,64)
for x in (-.07,.05):
    for y in (-.016,.029):
        oval((x,y,.226),(.014,.006,.0016),crumb,12,5)
for s in (1,-1):
    line([(.12,s*.035,.039),(.195,s*.035,.068)],.009,crust)
finish('masala-chai')

lathe((0,0,0),[(.106,0),(.12,.008),(.13,.023),(.148,.06),(.154,.154),(.15,.196),(.141,.198),(.137,.185),(.136,.071),(.123,.047),(.02,.038)],glaze)
line([(.123+.101*math.cos(a),0,.112+.067*math.sin(a)) for a in [-math.pi/2+i*math.pi/32 for i in range(33)]],.013,glaze)
arc((0,0,.023),.13,0,math.tau,.004,gold)
arc((0,0,.193),.148,0,math.tau,.0038,brass)
# Crescent stamped into the glaze.
crescent=[]
faces=[]
for i in range(49):
    t=i/48
    angle=math.pi*(.29+t*1.42)
    outer=.032
    inner=outer-.012*math.sin(math.pi*t)
    for r in (outer,inner):
        x=r*math.cos(angle)
        crescent.append((x,-.157,.115+r*math.sin(angle)))
    if i:
        faces.append((2*i-2,2*i,2*i+1,2*i-1))
surface(crescent,faces,cream)
finish('moon-cup')

# Tapered edges of the bow and tails curl in three dimensions.
for s in (-1,1):
    vs=[]
    for i in range(33):
        t=i/32; a=math.tau*t
        x=s*(.04+.218*(1-math.cos(a))*.5)
        y=.062*math.sin(a)
        z=.19+.038*math.sin(a/2)
        w=.028+.051*math.sin(a/2)
        vs.extend([(x,y-.015,z-w),(x,y+.012,z+w)])
    surface(vs,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(32)],rose)
    vs=[]
    for i in range(16):
        t=i/15
        x=s*(.019+.15*t); y=-.014+.039*math.sin(t*4)
        z=.165*(1-t)
        vs.extend([(x-.023,y,z+.014),(x+.023,y+.004,z-.014)])
    surface(vs,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(15)],rose)
oval((0,-.008,.19),(.047,.056,.058),rose)
finish('silk-ribbon')

# Bound poetry collection, blind-stamped skyline, spine bands, and paper block.
box((0,0,.29),(.39,.06,.555),cream,.006)
for y in (-.037,.037):
    box((0,y,.29),(.41,.015,.577),linen,.006)
box((-.198,0,.29),(.025,.086,.575),linen,.007)
for z in (.068,.081,.496):
    box((-.201,0,z),(.025,.086,.006),brass,.002)
label('CITY',(0,-.046,.39),.089,cream)
label('POEMS',(0,-.046,.314),.072,cream)
line([(-.134,-.047,.138),(-.095,-.047,.138),(-.095,-.047,.177),(-.05,-.047,.177),(-.05,-.047,.144),(-.015,-.047,.144),(-.015,-.047,.188),(.037,-.047,.188),(.037,-.047,.124),(.084,-.047,.124),(.084,-.047,.154),(.13,-.047,.154)],.0025,brass)
label('SUNDIAL',(0,-.046,.074),.026,cream)
finish('city-poems')
export_preview('arcade-signatures', center_y=-.6, scale=6.2)


