"""One foreground fir bough and a hollow hand-blown ornament in metres."""
import bpy, math, random
from mathutils import Vector
from pathlib import Path
from math import sin,cos,pi,tau
here = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
rand = random.Random(202612)
u = rand.uniform

# Coordinates are authored in the same frame as the Three.js anchor.
def xyz(v): return v[0],-v[2],v[1]

def stock(name,col,rough=.52,metal=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*col,1)
    b.inputs['Roughness'].default_value=rough
    b.inputs['Metallic'].default_value=metal
    return m

gold = stock('Gilt',(.82,.43,.115),.23,.86)
glass = stock('Blown glass',(.68,.84,.99),.084,.03)
glass.node_tree.nodes['Principled BSDF'].inputs['Transmission Weight'].default_value=.86
wood = stock('Pine wood',(.16,.073,.038))
snow = stock('Fresh powder',(.79,.88,1),.85)
light = stock('Fairy light',(1,.66,.28))
pine=[stock('Balsam '+str(i),(.02*f,.106*f,.071*f)) for i,f in enumerate((.52,1,1.58))]
parts={}
def grid(mat,rows,wrap=True):
    points,faces,coords = parts.setdefault(mat,([],[],[]))
    n = len(rows[0])
    for i,row in enumerate(rows):
        offset = len(points)
        points.extend(map(xyz,row))
        if not i: continue
        for j in range(n if wrap else n-1):
            a=offset+j
            b=offset+(j+1)%n
            faces.append((a-n,b-n,b,a))
            den=n if wrap else n-1
            coords.extend([(jj/den,ii/(len(rows)-1)) for jj,ii in [(j,i-1),(j+1,i-1),(j+1,i),(j,i)]])

def tube(mat,path,r,sides,thin=1):
    rows=[]
    for i,p in enumerate(path):
        d=(path[min(len(path)-1,i+1)]-path[max(0,i-1)]).normalized()
        if not i: a=Vector((0,1,0)) if abs(d.y)<.9 else Vector((1,0,0))
        b=d.cross(a).normalized()
        a=b.cross(d).normalized()
        rows.append([p+r[i]*(cos(tau*j/sides)*a+sin(tau*j/sides)*thin*b) for j in range(sides)])
    grid(mat,rows)

def lathe(mat,shape,sides=64,x=0,z=0):
    grid(mat,[[(x+rad*sin(tau*j/sides),y,z+rad*cos(tau*j/sides)) for j in range(sides)] for rad,y in shape])

def ball(mat,p,r,n,crust=0):
    grid(mat,[[p+Vector((r[0]*sin(a)*cos(b),r[1]*sin(b),r[2]*cos(a)*cos(b)))*(1+crust*(.45*sin(5*a+2*b)+.55*cos(7*b-4*a))*cos(b))
        for a in (tau*j/n for j in range(n))] for b in (-pi*.499+pi*.998*i/(n//2) for i in range(n//2+1))])

# Stem, branchlets, and bent individual needles with a narrow, elliptic section.
path=[Vector((.04*sin(t*4),.37+.15*(1-t)**2,-1.05+t*1.14)) for t in (i/20 for i in range(21))]
tube(wood,path,[.029-i*.0011 for i in range(21)],12)
for side in [-1,1]:
    for j in range(7):
        a=path[7+2*j]
        length=u(.28,.5)*(1-j*.064)
        axis=Vector((side*length,u(-.047,.082),u(.13,.25)))
        def shoot(t):
            return a+t*axis+Vector((0,-.045*sin(pi*t)+t*t*.032,0))
        tube(wood,[shoot(i/9) for i in range(10)],[.01-i*.00093 for i in range(10)],9)
        for k in range(86):
            t=(k+u(0,1))/86
            p=shoot(t)
            phase=2.39996*k+u(-.35,.35)
            ray=Vector((-.38*side*sin(phase),cos(phase),sin(phase)))
            direction=(.67*axis.normalized()+ray).normalized()
            size=u(.043,.099)
            needle=[p+size*(direction*f+Vector((0,.24*f*f,.07*f*f))) for f in (0,.29,.61,.89,1)]
            tube(rand.choice(pine),needle,[.001,.0023,.0021,.0013,.00013],5,.53)
        if j%3!=1:
            # One tapering cap follows the branch. Individual grains sit on its crust.
            cap=[]
            for i in range(21):
                t=i/20
                p=shoot(.145+.628*t)+Vector((0,.042,.004*sin(8*t)))
                r=(.003+.041*sin(pi*t)**.51)*(.95+.12*cos(11*t+j))
                cap.append([p+Vector((0,.48*r*cos(a),r*sin(a)))*(.98+u(-.12,.12))
                            for a in (tau*k/16 for k in range(16))])
            grid(snow,cap)
            for i in range(92):
                p=rand.choice(cap[2:-2])[rand.choice([0,1,2,3,14,15])]
                size=u(.0011,.0034)
                ball(snow,p,(size,size*.86,size),6,.18)

# Glass body, rolled opening, scalloped cap, wire bail and decorative foil inlay.
r=.168
lathe(glass,[(r*cos(a),r*sin(a)) for a in (-1.569+2.993*i/53 for i in range(54))]+[(.024,.174),(.019,.174),(.019,.163)],96)
lathe(gold,[(.039,.162),(.039,.167),(.035,.169),(.035,.188),(.037,.189),(.035,.194),(.008,.198),(.001,.198)],64)
for j in range(24):
    a=tau*j/24
    p=Vector((.035*sin(a),.177,.035*cos(a)))
    ball(gold,p,(.0018,.011,.0018),8)
for y in [-.043,-.034,.034,.043]:
    lathe(gold,[(math.sqrt(r*r-v*v)+.00085,v) for v in (y-.001,y+.001)],96)
for j in range(20):
    a=tau*j/20
    coords=[]
    for i in range(13):
        t=i/12
        h=.022*(1-abs(2*t-1))+.0004
        coords.append([(sin(b)*(r+.001),y,cos(b)*(r+.001)) for y,b in [(-h,a+t*.226),(h,a+t*.226)]])
    grid(gold,coords,False)
ring=[Vector((.021*sin(a),.216+.022*cos(a),0)) for a in (tau*j/40 for j in range(41))]
tube(gold,ring,[.0029]*41,8)
tube(gold,[Vector((0,.234,0)),Vector((-.004,.343,.017)),Vector((-.021,.37,.036))],[.0019]*3,8)
wire=[Vector((t-.53,.326+.037*cos(7*t),-.118+.06*sin(8*t))) for t in (i/50 for i in range(51))]
tube(wood,wire,[.0034]*51,7)
for i in [3,14,34,47]:
    ball(light,wire[i]+Vector((0,-.013,0)),(.014,.023,.014),16)

for mat,(verts,faces,uvs) in parts.items():
    mesh=bpy.data.meshes.new(mat.name)
    mesh.from_pydata(verts,[],faces)
    mesh.materials.append(mat)
    layer=mesh.uv_layers.new()
    for i,uv in enumerate(uvs):layer.data[i].uv=uv
    for face in mesh.polygons:face.use_smooth=True
    obj=bpy.data.objects.new(mat.name,mesh)
    scene.collection.objects.link(obj)
    print(obj.name,len(faces)*2)
bpy.data.batch_remove(ids=[w for w in bpy.data.workspaces if any(
    s.type == 'FILE_BROWSER' for screen in w.screens for area in screen.areas for s in area.spaces)])
bpy.ops.wm.save_as_mainfile(filepath=str(here/'Balsam.blend'),compress=True)
out=here.parents[1]/'.work'/'bough.glb'
out.parent.mkdir(exist_ok=True,parents=True)
bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', export_apply=True,
                          export_materials='EXPORT', export_cameras=False, export_lights=False)
