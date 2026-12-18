"""Rebuild the editable motion studies from the runtime captures. Blender 4.5, 24 fps."""
from pathlib import Path
import math, json, base64
import bpy

work = Path.cwd() / '.work' / 'rigs'
out = Path(__file__).parent.resolve()
for source in sorted(work.glob('*.json')):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    data = json.loads(source.read_text(encoding='utf-8'))
    scene = bpy.context.scene
    scene.render.fps = 24
    scene.frame_end = data['end']
    objs, mats = [], {}
    basis = bpy.data.objects.new('NOËL • Y up', None)
    scene.collection.objects.link(basis)
    basis.rotation_euler.x = math.pi / 2
    for part in data['data']:
        geo = None
        if part.get('xyz'):
            geo = bpy.data.meshes.new(part['name'])
            xyz, tri = part['folds'][0] if part['folds'] else part['xyz'], part['triangles']
            geo.from_pydata(list(zip(*[iter(xyz)]*3)), [], list(zip(*[iter(tri)]*3)))
            uv = geo.uv_layers.new()
            coords = part['uv']
            uv.data.foreach_set('uv', [coords[2*i+k] for i in tri for k in range(2)])
            key = part['material']
            if key not in mats:
                mat = mats[key] = bpy.data.materials.new('Finish '+str(len(mats)+1))
                mat.use_nodes = True
                shader = next(node for node in mat.node_tree.nodes if node.type=='BSDF_PRINCIPLED')
                shader.inputs['Base Color'].default_value = (*part.get('color',[1]*3),1)
                shader.inputs['Roughness'].default_value = part.get('roughness',.35)
                shader.inputs['Metallic'].default_value = part.get('metal',0)
                if key in data['textures']:
                    path = work / (key+'.png')
                    path.write_bytes(base64.b64decode(data['textures'][key].split(',')[1]))
                    node = mat.node_tree.nodes.new('ShaderNodeTexImage')
                    node.image = bpy.data.images.load(str(path))
                    node.image.pack()
                    mat.node_tree.links.new(node.outputs['Color'],shader.inputs['Base Color'])
            geo.materials.append(mats[key])
        elif part['camera']:
            geo = bpy.data.cameras.new('Director')
            geo.sensor_fit = 'VERTICAL'
        obj = bpy.data.objects.new(part['name'],geo)
        scene.collection.objects.link(obj)
        obj.parent = basis if part['parent']<0 else objs[part['parent']]
        objs.append(obj)
        obj.rotation_mode = 'QUATERNION'
        if part['camera']: scene.camera = obj
        for pose in part['poses']:
            frame = pose[0]
            obj.location = pose[1:4]
            obj.rotation_quaternion = (pose[7], *pose[4:7])
            obj.scale = pose[8:11] if pose[11] else (0,0,0)
            if len(part['poses'])>2:
                for prop in ['location','rotation_quaternion','scale']:
                    obj.keyframe_insert(data_path=prop,frame=frame)
            if part['camera']:
                geo.angle = math.radians(pose[12])
                geo.keyframe_insert(data_path='lens',frame=frame)
        if part['folds']:
            obj.shape_key_add(name='Square')
            for i,coords in enumerate(part['folds']):
                key = obj.shape_key_add(name='Fold %03d'%i,from_mix=False)
                key.data.foreach_set('co',coords)
                for dt in [-6,0,6]:
                    key.value = 1 if dt==0 else 0
                    key.keyframe_insert(data_path='value',frame=i*6+1+dt)
    scene.frame_set(1)
    bpy.ops.wm.save_as_mainfile(filepath=str(out/(source.stem+'.blend')),compress=True)
