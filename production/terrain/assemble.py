import bpy, json, shutil
import numpy as np
from pathlib import Path

root = Path(__file__).resolve().parent
project = root.parent.parent
work = project / '.work' / 'terrain'
public = project / 'public'
items = json.loads((work / 'metadata.json').read_text(encoding='utf-8'))['ranges']

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
for material in list(bpy.data.materials): bpy.data.materials.remove(material)
for collection in list(bpy.data.collections):
    if collection.name != 'Collection': bpy.data.collections.remove(collection)
scene = bpy.context.scene
scene.render.engine = 'BLENDER_EEVEE_NEXT'
scene.world.color = (0.06, 0.09, 0.14)
root_collection = bpy.data.collections.get('Collection')
root_collection.name = 'Alpine ranges | Mont Blanc region'


def make_material(item):
    mat = bpy.data.materials.new('Night snow and alpine rock | ' + item['name'])
    mat.diffuse_color = (0.28, 0.38, 0.52, 1)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()
    output = nodes.new('ShaderNodeOutputMaterial')
    bsdf = nodes.new('ShaderNodeBsdfPrincipled')
    links.new(bsdf.outputs['BSDF'], output.inputs['Surface'])
    texcoord = nodes.new('ShaderNodeTexCoord')
    uv = texcoord.outputs['UV']
    image_specs = [
        ('_color.jpg', 'sRGB', 'Base color', 'sRGB'),
        ('_normal.jpg', 'Non-Color', 'Terrain normal', 'Non-Color'),
        ('_roughness.jpg', 'Non-Color', 'Roughness', 'Non-Color'),
    ]
    for suffix, colorspace, label, kind in image_specs:
        image_path = work / (item['name'] + suffix)
        local_image = root / 'textures' / image_path.name
        shutil.copyfile(image_path, local_image)
        image = bpy.data.images.new(item['name'] + ' | ' + label, width=1, height=1)
        image.source = 'FILE'
        image.filepath_raw = '//textures/' + image_path.name
        payload = local_image.read_bytes()
        image.pack(data=payload, data_len=len(payload))

        if image.size[0] < 1024:
            raise RuntimeError(f'Could not decode {image.name}')
        image_node = nodes.new('ShaderNodeTexImage')
        image_node.image = image
        image_node.label = label
        links.new(uv, image_node.inputs['Vector'])
        if kind == 'sRGB':
            links.new(image_node.outputs['Color'], bsdf.inputs['Base Color'])
        elif label == 'Terrain normal':
            image_node.image.colorspace_settings.name = colorspace
            normal = nodes.new('ShaderNodeNormalMap')
            normal.inputs['Strength'].default_value = 0.58
            links.new(image_node.outputs['Color'], normal.inputs['Color'])
            links.new(normal.outputs['Normal'], bsdf.inputs['Normal'])
        else:
            image_node.image.colorspace_settings.name = colorspace
            links.new(image_node.outputs['Color'], bsdf.inputs['Roughness'])
    bsdf.inputs['Metallic'].default_value = 0.0
    bsdf.inputs['IOR'].default_value = 1.36
    bsdf.inputs['Subsurface Weight'].default_value = 0.0
    mat.diffuse_color = (0.32, 0.41, 0.53, 1)
    return mat


def make_mesh(item, lod, collection, material):
    source = np.load(work / (item['name'] + '.npz'))['elevation']
    stride = 1 if lod == 'high' else 2
    heights = source[::stride, ::stride]
    rows, cols = heights.shape
    left, bottom, right, top = item['bounds']
    # Each decimated LOD still derives directly from real elevations. Preserve
    # the last row and column so every mesh reaches its original crop boundary.
    east = np.linspace(left, right, cols, dtype=np.float32)
    north = np.linspace(top, bottom, rows, dtype=np.float32)
    cx, cy = item['center']
    ox, oz = item['offset']
    scale = item['horizontal']
    verts = []
    uvs = []
    for r in range(rows):
        for c in range(cols):
            x = float((east[c] - cx) * scale + ox)
            y = float((cy - north[r]) * scale - oz)
            z = float((heights[r, c] - item['base']) * item['vertical'])
            verts.append((x, y, z))
            uvs.append((c/(cols-1), 1-r/(rows-1)))
    faces = []
    for r in range(rows-1):
        for c in range(cols-1):
            a = r*cols+c; b = a+1; d = a+cols; e = d+1
            faces.extend(((a,b,d),(b,e,d)))
    mesh = bpy.data.meshes.new(item['name'] + ' | ' + lod + ' real DEM')
    mesh.from_pydata(verts, [], faces)
    for polygon in mesh.polygons: polygon.use_smooth = True
    mesh.update()
    uv_layer = mesh.uv_layers.new(name='UVMap')
    for poly in mesh.polygons:
        for loop_index in poly.loop_indices:
            vi = mesh.loops[loop_index].vertex_index
            uv_layer.data[loop_index].uv = uvs[vi]
    mesh.materials.append(material)
    obj = bpy.data.objects.new(item['name'].replace('-', ' ').title() + ' | ' + lod.upper(), mesh)
    collection.objects.link(obj)
    obj['source'] = 'Copernicus DEM GLO-30, real Mont Blanc region terrain'
    obj['vertical_scale'] = item['vertical']
    obj['horizontal_scale'] = item['horizontal']
    return obj

high = bpy.data.collections.new('01 | Hero detail, 64 m samples')
low = bpy.data.collections.new('02 | Web LOD, 128 m samples')
scene.collection.children.link(high)
scene.collection.children.link(low)
materials = {item['name']: make_material(item) for item in items}
for item in items:
    make_mesh(item, 'high', high, materials[item['name']])
    make_mesh(item, 'low', low, materials[item['name']])
for obj in low.objects: obj.hide_render = True
for obj in low.objects: obj.hide_set(True)

scene.render.resolution_x = 1600
scene.render.resolution_y = 1000
scene.render.resolution_percentage = 100
scene.display.shading.light = 'STUDIO'
scene.display.shading.color_type = 'MATERIAL'
scene.camera = None
# Avoid storing local file-browser paths in a redistributable Blender project.
workspaces = [w for w in bpy.data.workspaces if any(
    space.type == 'FILE_BROWSER' for screen in w.screens for area in screen.areas for space in area.spaces
)]
bpy.data.batch_remove(ids=workspaces)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            area.spaces.active.region_3d.view_perspective = 'PERSP'
bpy.ops.wm.save_as_mainfile(filepath=str(root / 'AlpineRanges.blend'), compress=True, relative_remap=False)

def export_lod(collection, filename):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in collection.objects:
        obj.hide_set(False)
        obj.select_set(True)
    bpy.context.view_layer.objects.active = next(iter(collection.objects))
    bpy.ops.export_scene.gltf(
        filepath=str(work / filename), export_format='GLB', use_selection=True,
        export_apply=True, export_texcoords=True, export_normals=True,
        export_materials='EXPORT', export_image_format='JPEG',
    )
    for obj in collection.objects: obj.hide_set(True)

export_lod(high, 'alpine-ranges-high.glb')
export_lod(low, 'alpine-ranges-low.glb')
print('Exported authentic DEM terrain LODs')
