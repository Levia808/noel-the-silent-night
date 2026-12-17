"""Original stationery. Local XY in the design corresponds to XZ in Blender."""
import bpy
import math
from pathlib import Path

here = Path(__file__).resolve().parent
out = here.parents[1] / '.work' / 'envelope.glb'
out.parent.mkdir(exist_ok=True, parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def stock(name, rgb, rough, metal=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    return m


navy = stock('Midnight linen', (.014,.036,.087), .63)
blue = stock('Folded linen', (.032,.068,.14), .49)
foil = stock('Gilt', (.88,.55,.21), .26,.79)
wax = stock('Burgundy sealing wax', (.37,.018,.024), .28,.04)
cream = stock('Ivory stock', (.89,.79,.64), .74)


def node(name, parent=None, x=0, y=0, z=0):
    n = bpy.data.objects.new(name, None)
    scene.collection.objects.link(n)
    n.parent = parent
    n.location = x, -z, y
    return n


def paper(name, parent, path, z, mat, thickness=.01):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([(x,-z,y) for x,y in path], [], [list(range(len(path)))])
    mesh.materials.append(mat)
    mesh.uv_layers.new()
    for loop in mesh.loops:
        x,y = path[loop.vertex_index]
        mesh.uv_layers[0].data[loop.index].uv = (x*.5+.5, y*.7+.5)
    ob = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(ob)
    ob.parent = parent
    ob.modifiers.new('Paper thickness','SOLIDIFY').thickness = thickness
    bevel = ob.modifiers.new('Turned edge','BEVEL')
    bevel.width = .003
    bevel.segments = 3


def rect(name, parent, x, y, w, h, z, mat):
    paper(name, parent, [(x+w*a/2,y+h*b/2) for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)]],z,mat)


root = node('EnvelopeRoot')
sleeve = node('Sleeve',root)
rect('BackPanel', sleeve, 0,0,2,1.34,-.04,navy)
paper('LeftFold',sleeve,[(-1,-.67),(-.11,-.06),(-1,.65)],.04,blue)
paper('RightFold',sleeve,[(1,-.67),(1,.65),(.11,-.06)],.04,blue)
paper('FrontPocket',sleeve,[(-1,-.67),(1,-.67),(1,-.49),(0,.1),(-1,-.49)],.05,navy)
flap = node('FlapPivot',sleeve,0,.67,.061)
paper('Flap',flap,[(-1,0),(0,-.8),(1,0)],0,blue)
for sign in [-1,1]:
    paper('Gilded edge',flap,[(sign*.97,0),(0,-.775),(0,-.762),(sign*.954,0)],.006,foil,.003)
seal = node('WaxSealRoot',sleeve,0,-.058,.09)
for i,r in enumerate([.164,.145,.135,.121]):
    def polar(k):
        a = k*math.pi/48
        size = r*(1+.045*math.sin(5*a)+.034*math.cos(9*a)) if i==0 else r
        return (size*math.cos(a),size*math.sin(a))
    paper('Wax impression',seal,[polar(k) for k in range(96)],i*.008,foil if i==2 else wax,.022)
star = []
for k in range(16):
    a = k*math.pi/8
    r = .032 if k%2 else (.071 if k%4 else .107)
    star.append((r*math.cos(a),r*math.sin(a)))
paper('Embossed compass',seal,star,.035,foil)
for k in range(40):
    a = k*(2*math.pi)/40
    r = .108
    stud = [(r*math.cos(a)+.0027*math.cos(i*(2*math.pi)/10),r*math.sin(a)+.0027*math.sin(i*(2*math.pi)/10)) for i in range(10)]
    paper('Seal beading',seal,stud,.031,foil if k%5==0 else wax,.006)

book = node('CardRoot',root)
fold = node('FoldPivot',book,-.89,0,.012)
for side, page, x in [('Left',fold,-.89),('Right',book,0)]:
    rect(side+'Page',page,x,0,1.78,1.16,0,cream)
    for sign in (-1,1):
        rect('Gilt rule',page,x,sign*.537,1.694,.005,.006,foil)
        rect('Border',page,x+sign*.845,0,.005,1.072,.006,foil)
    rect(side+'Cover',page,x,0,1.78,1.16,-.011,cream)
fold.rotation_euler.z = math.pi
bpy.data.batch_remove(ids=[w for w in bpy.data.workspaces if any(
    s.type == 'FILE_BROWSER' for screen in w.screens for area in screen.areas for s in area.spaces)])
bpy.ops.wm.save_as_mainfile(filepath=str(here/'envelope_master.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', export_apply=True,
                          export_materials='EXPORT', export_cameras=False, export_lights=False)
