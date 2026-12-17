"""Build the editable hero assembly directly from the runtime's seeded geometry."""
import bpy
import json
from pathlib import Path
import numpy as np
from mathutils import Vector

root=Path.cwd()
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
parts=json.loads((root/'.work/tree.json').read_text())
for part in parts:
    name=part['name']
    if name=='Needles':  # keep the isolated botanical study as a reusable source object
        part['transforms']=part['transforms'][:16]
    base=np.array(part['vertices']).reshape((-1,3))
    matrices=np.array(part['transforms']).reshape((-1,4,4)).transpose(0,2,1)
    vertices=(np.hstack((base,np.ones((len(base),1))))@matrices.transpose(0,2,1)).reshape((-1,4))
    xyz=vertices[:,[0,2,1]].copy()
    xyz[:,1]*=-1
    idx=np.array(part['faces']).reshape((-1,3))
    faces=(idx[None,:,:]+np.arange(len(matrices))[:,None,None]*len(base)).reshape((-1,3))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(xyz.tolist(),[],faces.tolist())
    mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    surface=nodes.get('Principled BSDF')
    color=(.97,.52,.11,1)
    if name in ['Glass','Crystal','Snow','Silver']:color=(.68,.78,1,1)
    if name in ['Trunk','Cable','Branches']:color=(.08,.039,.022,1)
    if name in ['Needles','Boughs']:color=(.023,.102,.056,1)
    mat.diffuse_color=color
    surface.inputs['Base Color'].default_value=color
    if name=='Boughs':
        layer=mesh.uv_layers.new()
        uv=np.array(part['uv']).reshape((-1,2))
        layer.data.foreach_set('uv',uv[faces.flatten()].astype('f').flatten())
        tex=nodes.new('ShaderNodeTexImage')
        tex.image=bpy.data.images.new('spruce.webp', width=1, height=1)
        tex.image.source='FILE'
        tex.image.filepath='//spruce.webp'
        data=(root/'public/spruce.webp').read_bytes()
        tex.image.pack(data=data, data_len=len(data))
        tex.location=(-600,250)
        mat.node_tree.links.new(tex.outputs['Color'],surface.inputs['Base Color'])
        mat.node_tree.links.new(tex.outputs['Alpha'],surface.inputs['Alpha'])
    if name in ['Stars','Lights','Crown']:
        surface.inputs['Emission Color'].default_value=color
        surface.inputs['Emission Strength'].default_value=4
    if name in ['Glass','Crystal']:surface.inputs['Transmission Weight'].default_value=.9
    if name in ['Gold','Gold II','Bells','Finials','Silver','Tinsel','Caps']:
        surface.inputs['Metallic'].default_value=.92
        surface.inputs['Roughness'].default_value=.22
    mesh.materials.append(mat)
    if name=='Needles':obj.hide_render=True;obj.hide_set(True)

for pos,energy,color in [((4,-6,9),1300,(1,.6,.31)),((-5,3,14),2200,(.59,.77,1))]:
    bpy.ops.object.light_add(type='AREA',location=pos)
    lamp=bpy.context.object
    lamp.data.energy=energy
    lamp.data.color=color
    lamp.data.size=6
    lamp.rotation_euler=(Vector((0,0,6))-lamp.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(0,-26,4))
scene.camera=bpy.context.object
scene.camera.data.lens=32
scene.camera.rotation_euler=(Vector((0,0,6.6))-scene.camera.location).to_track_quat('-Z','Y').to_euler()
# File browser spaces can retain absolute paths in their saved workspace data.
workspaces = [w for w in bpy.data.workspaces if any(
    space.type == 'FILE_BROWSER' for screen in w.screens for area in screen.areas for space in area.spaces
)]
bpy.data.batch_remove(ids=workspaces)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            area.spaces.active.region_3d.view_perspective = 'CAMERA'
bpy.ops.wm.save_as_mainfile(filepath=str(root/'production/Noel.blend'), compress=True)
