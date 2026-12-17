"""Pinned satin release. Bake Blender's evaluated mesh, not a glTF point cache."""
from pathlib import Path
import bpy, json, math
import numpy as np
from math import sin, cos, pi
here = Path(__file__).resolve().parent
config = json.loads((here/'ribbon_animation_config.json').read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.gravity.z = -config['gravity']
scene.render.fps = config['fps']
scene.frame_end = config['frames']
bpy.data.batch_remove(ids=[w for w in bpy.data.workspaces if any(
    s.type == 'FILE_BROWSER' for screen in w.screens for area in screen.areas for s in area.spaces)])

def collider(name,center,size):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center)
    box = bpy.context.object
    box.name = name
    box.dimensions = size
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    bevel=box.modifiers.new('Rolled rim','BEVEL')
    bevel.width = .012
    bevel.segments=4
    box.modifiers.new('Collision','COLLISION')
    box.collision.thickness_outer=.004
    box.collision.cloth_friction=5
    return box

collider('Snow',(0,0,-.728),(4,4,.12))
collider('Box',(-.655,0,-.397),(1.24,1,.53))
collider('Lid',(-.66,0,-.08),(1.32,1.08,.16))
collider('Neighbour',(.87,0,-.42),(.76,1,.49))
bpy.ops.object.effector_add(type='WIND',location=(1,-1,.3))
wind = bpy.context.object
wind.rotation_euler=(pi*.52,0,.2)
wind.field.strength=1.2
wind.field.noise=.06

rows, cols=config['rows'],config['columns']
points,faces=[],[]
for i in range(rows):
    t=i/(rows-1)
    bend = .38*t
    for j in range(cols):
        w=(j/(cols-1)-.5)*config['width']
        angle=.56*sin(t*4.2)
        points.append((.018+config['length']*sin(bend)/.38,w*cos(angle)+.035*t*t,
                       .018+config['length']*(1-cos(bend))/.38+w*sin(angle)+.004*sin(w*75)*t))
        v=i*cols+j
        if i and j: faces.append((v-cols-1,v-1,v,v-cols))
mesh=bpy.data.meshes.new('Warp weft grid')
mesh.from_pydata(points,[],faces)
layer=mesh.uv_layers.new()
for loop in mesh.loops:
    i,j = divmod(loop.vertex_index,cols)
    layer.data[loop.index].uv=(i/(rows-1),j/(cols-1))
strip=bpy.data.objects.new('Silk release',mesh)
scene.collection.objects.link(strip)
bpy.context.view_layer.objects.active=strip
strip.select_set(True)
pin=strip.vertex_groups.new(name='Edge stitch')
pin.add(list(range(cols)),1,'REPLACE')
cloth=strip.modifiers.new('Satin','CLOTH')
c=cloth.settings
c.quality=config['steps']
c.mass=config['mass']
c.tension_stiffness=c.compression_stiffness=config['tension']
c.shear_stiffness=config['shear']
c.bending_stiffness=config['bending']
c.air_damping=config['air']
c.tension_damping=c.compression_damping=config['damping']
c.bending_damping=.4
c.vertex_group_mass=pin.name
c.pin_stiffness=1
coll=cloth.collision_settings
coll.use_collision=coll.use_self_collision=True
coll.collision_quality=5
coll.distance_min=.003
coll.self_distance_min=.003
cloth.point_cache.frame_end=scene.frame_end
mat=bpy.data.materials.new('Champagne warp')
mat.use_nodes=True
shader=mat.node_tree.nodes.get('Principled BSDF')
shader.inputs['Base Color'].default_value=(.62,.39,.16,1)
shader.inputs['Roughness'].default_value=.38
shader.inputs['Anisotropic'].default_value=.68
shader.inputs['Sheen Weight'].default_value=.22
mesh.materials.append(mat)
sub=strip.modifiers.new('Silk surface','SUBSURF')
sub.show_viewport=False
sub.render_levels=2
cache=[]
for frame in range(1,scene.frame_end+1):
    scene.frame_set(frame)
    ev=strip.evaluated_get(bpy.context.evaluated_depsgraph_get())
    a=np.empty((rows,cols,3),dtype='f')
    ev.data.vertices.foreach_get('co',a.ravel())
    if not np.isfinite(a).all() or np.max(np.abs(a))>1: raise ValueError(f'Unstable at {frame}')
    cache.append(a)
    if frame%8==1: print(frame,'end',a[-1,cols//2], 'length',np.linalg.norm(np.diff(a[:,cols//2],axis=0),axis=-1).sum(),flush=True)
np.savez_compressed(here/'cloth.npz',position=np.stack(cache))
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(here/'ribbon_cloth_test.blend'),compress=True)
