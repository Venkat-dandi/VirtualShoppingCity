"""Generate the nine walk-in showroom samples and validate their GLB."""
import math
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from retail_studio import (amber, apples, box, brass, cream, crumb, crust, finish, gold, green,
                           honey, label, lathe, line, linen, mat, navy, oak, oval, rubber, rng,
                           sage, steel, export_preview)


# Bent headband with telescoping sliders, separate ear cushions and steel yokes.
for material,r,y,thick in [(sage,.35,0,.034),(rubber,.322,0,.02)]:
    line([(r*math.cos(a*math.pi/32),y,.35+r*math.sin(a*math.pi/32)) for a in range(33)], thick,material)
for s in (-1,1):
    line([(s*.345,0,.42),(s*.345,.008,.33),(s*.30,.008,.26)], .014,steel)
    oval((s*.287,0,.22),(.08,.132,.161),sage)
    oval((s*.222,-.002,.219),(.047,.13,.15),rubber)
    oval((s*.352,-.01,.22),(.014,.085,.096),steel)
finish('sage-headphones')

# Walnut speaker, inset fabric baffle with woven perforations and physical controls.
box((0,0,.238),(.64,.245,.455),oak,.045)
box((0,-.126,.239),(.598,.025,.407),rubber,.033)
meshgrey = mat('Woven speaker grille',(.067,.078,.081),.87)
for i in range(24):
    x = (i-11.5)*.023
    line([(x,-.14,.075),(x+.013,-.14,.401)], .003,meshgrey)
for i in range(13):
    z = .088+i*.024
    line([(-.263,-.141,z),(.263,-.141,z)], .0025,meshgrey)
box((.198,-.15,.097),(.108,.012,.036),brass,.005)
label('CS',(.198,-.157,.086),.027,rubber)
for x in (.15,.22):
    lathe((x,.014,.463),[(.021,0),(.021,.014),(.017,.017)],steel,24)
finish('desk-speaker')

oval((0,0,.079),(.19,.31,.078),rubber)
oval((0,.013,.103),(.193,.313,.105),navy)
line([(0,-.293,.121),(0,-.235,.162),(0,-.17,.181),(0,-.103,.196)],.003,rubber)
oval((0,-.131,.193),(.022,.048,.019),rubber)
for j in range(5):
    y = -.152+.010*j
    line([(-.014,y,.207),(.014,y,.207)],.0018,steel)
finish('wireless-mouse')

# A small wooden produce tray with slats and red apples with recessed calyxes.
box((0,0,.021),(.66,.47,.042),oak)
for s in (-1,1):
    for z in (.065,.132):
        box((0,s*.222,z),(.66,.024,.045),crumb,.005)
        box((s*.315,0,z),(.026,.427,.045),crumb,.005)
for j,(x,y,z,r) in enumerate([(-.19,-.10,.07,.123),(.048,-.108,.06,.127),(.20,.055,.078,.117),(-.086,.105,.067,.138),(.02,.023,.244,.114)]):
    obj=lathe((x,y,z),[(r*rad,r*h) for rad,h in [(.12,0),(.53,.06),(.78,.28),(.98,.90),(1,1.12),(.87,1.37),(.59,1.51),(.27,1.46),(.04,1.34)]],apples[j%3],32,.018)
    line([(x,y,z+r*1.35),(x+.015,y+.008,z+r*1.7)],.006,oak)
    leaf=oval((x+.029,y,z+r*1.57),(.031,.012,.005),green)
    leaf.rotation_euler.y=-.35
finish('red-apples')

# Domed boule with leaf-shaped scored openings, a scattering of flour and seeds.
profile=[(.25,.005),(.34,.035),(.39,.095),(.395,.155),(.377,.211),(.34,.262),(.28,.306),(.20,.335),(.11,.349),(.004,.356)]
bread=lathe((0,0,0),profile,crust,64)
bread.scale.y=.86
def bread_z(x,y):
    radial=math.hypot(x,y/.86)
    outer=profile[4:]
    for (ra,za),(rb,zb) in zip(outer,outer[1:]):
        if radial>=rb: return za+(ra-radial)/(ra-rb)*(zb-za)
    return .356
for k in range(4):
    y=(k-1.5)*.093
    points=[(t*.29,y+t*.11) for t in [i/20-.5 for i in range(21)]]
    line([(x,yy,bread_z(x,yy)+.001) for x,yy in points],.012,crumb)
for _ in range(70):
    a=rng.uniform(0,math.tau); r=.32*math.sqrt(rng.random())
    x=r*math.cos(a); y=.86*r*math.sin(a)
    oval((x,y,bread_z(x,y)),(.005,.009,.003),crumb,8,4)
finish('sourdough-loaf')

lathe((0,0,0),[(.138,0),(.157,.016),(.16,.043),(.16,.306),(.154,.33),(.126,.353),(.122,.378)],honey)
lathe((0,0,.359),[(.122,0),(.139,.012),(.139,.057),(.126,.066)],brass,64,.008)
lathe((0,0,.113),[(.1605,0),(.1605,.121)],cream)
box((0,-.16,.178),(.15,.009,.089),cream,.004)
label('ORCHARD',(0,-.166,.187),.024,oak)
label('HONEY',(0,-.167,.151),.034,oak)
finish('wild-honey')

lathe((0,0,0),[(.13,0),(.145,.009),(.15,.026),(.19,.063),(.216,.162),(.213,.24),(.18,.312),(.105,.386),(.064,.432),(.063,.527),(.079,.537),(.079,.551),(.056,.552),(.051,.535),(.051,.426),(.063,.395)],amber,72,.026)
finish('amber-vase')

box((0,0,.020),(.515,.68,.037),linen,.016)
box((.004,0,.06),(.49,.651,.067),cream,.008)
box((0,0,.104),(.515,.68,.035),linen,.016)
box((-.244,0,.063),(.038,.683,.101),linen,.014)
for y in range(11):
    box((-.18+.037*y,-.327,.061),(.002,.002,.037),crumb,.0004)
box((.175,0,.123),(.016,.67,.007),rubber,.002)
box((-.03,.07,.124),(.192,.1,.005),gold,.004)
box((-.03,.07,.128),(.182,.09,.004),linen,.003)
line([(-.085,.071,.132),(.024,.071,.132)],.002,brass)
box((.055,-.346,.061),(.027,.071,.003),gold,.001)
finish('linen-notebook')

lathe((0,0,0),[(.16,0),(.193,.014),(.189,.04),(.13,.054),(.05,.062)],brass)
line([(0,.012,.052),(0,.012,.17),(.085,.015,.49),(-.068,.015,.625)],.016,brass)
oval((.084,.015,.49),(.027,.025,.027),rubber)
shade=lathe((-.073,0,.61),[(.045,.01),(.06,-.005),(.127,-.13),(.14,-.157),(.137,-.165),(.132,-.16),(.12,-.128),(.05,-.014)],brass)
shade.rotation_euler.x=-.43
bulb=oval((-.073,-.052,.489),(.05,.052,.05),cream)
finish('brass-lamp')

export_preview('retail-products')

