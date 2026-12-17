"""Build reusable, editable NOËL gift assets with articulated lids."""
import bpy
import math
from pathlib import Path
from mathutils import Vector, geometry

ROOT = Path(__file__).resolve().parent
OUTPUT = ROOT.parent.parent / ".work" / "gifts.glb"
OUTPUT.parent.mkdir(exist_ok=True, parents=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'BLENDER_EEVEE_NEXT'


def material(name, color, roughness=0.42, metallic=0.0, sheen=0.0, paper=False):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = nodes.get('Principled BSDF') or nodes.new('ShaderNodeBsdfPrincipled')
    output = nodes.get('Material Output') or nodes.new('ShaderNodeOutputMaterial')
    if not shader.outputs['BSDF'].is_linked:
        links.new(shader.outputs['BSDF'], output.inputs['Surface'])
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = metallic
    if 'Sheen Weight' in shader.inputs:
        shader.inputs['Sheen Weight'].default_value = sheen
    if paper:
        noise = nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = 180
        noise.inputs['Detail'].default_value = 2
        noise.inputs['Roughness'].default_value = 0.74
        bump = nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value = 0.12
        bump.inputs['Distance'].default_value = 0.012
        links.new(noise.outputs['Fac'], bump.inputs['Height'])
        links.new(bump.outputs['Normal'], shader.inputs['Normal'])
    return mat

navy = material('Midnight blue | textured wrapping paper', (0.025, 0.052, 0.10), 0.48, paper=True)
blue = material('Glacier blue | textured wrapping paper', (0.095, 0.18, 0.29), 0.46, paper=True)
cream = material('Ivory | textured wrapping paper', (0.68, 0.62, 0.51), 0.54, paper=True)
forest = material('Deep fir | textured wrapping paper', (0.035, 0.12, 0.092), 0.48, paper=True)
wine = material('Winter berry | textured wrapping paper', (0.22, 0.055, 0.07), 0.49, paper=True)
gold = material('Champagne gold foil', (0.69, 0.43, 0.19), 0.26, 0.82)
silver = material('Frosted silver foil', (0.58, 0.69, 0.76), 0.29, 0.76)
ribbon_gold = material('Champagne satin ribbon', (0.61, 0.39, 0.16), 0.36, 0, 0.29)
ribbon_cream = material('Ivory satin ribbon', (0.78, 0.73, 0.63), 0.38, 0, 0.29)
interior = material('Deep velvet box interior', (0.025, 0.035, 0.055), 0.7)


def parent(obj, root, name):
    obj.name = name
    obj.parent = root
    obj.matrix_parent_inverse.identity()
    return obj


def cube(name, root, dims, loc, mat, bevel=0.018):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    if bevel:
        modifier = obj.modifiers.new('Soft paperboard edge', 'BEVEL')
        modifier.width = bevel
        modifier.segments = 5
        modifier.affect = 'EDGES'
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=modifier.name)
        obj.modifiers.new('Weighted corner normals', 'WEIGHTED_NORMAL')
    parent(obj, root, name)
    return obj


def curve(name, root, points, mat, radius=0.028):
    # Interpolate a wide satin strip with a soft roll and a bias cut at its end.
    knots = list(map(Vector, points))
    path = []
    for i, (a, b) in enumerate(zip(knots, knots[1:])):
        p = a + (b-knots[max(i-1, 0)])/6
        q = b - (knots[min(i+2, len(knots)-1)]-a)/6
        path.extend(geometry.interpolate_bezier(a, p, q, b, 11)[:-1])
    path.append(knots[-1])
    verts, faces = [], []
    for i, center in enumerate(path):
        t = i/(len(path)-1)
        tilt = 0.72*math.sin(5.1*t)
        width = Vector((0, math.cos(tilt), math.sin(tilt))) * radius * 2.2
        for j in range(5):
            across = (j-2)/2
            verts.append(center + width*across + Vector((0, 0, 0.012*(1-across**2))))
            v = i*5+j
            if i and j: faces.append((v-6, v-5, v, v-1))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    mesh.materials.append(mat)
    for face in mesh.polygons: face.use_smooth = True
    solid = obj.modifiers.new('Woven edge', 'SOLIDIFY')
    solid.thickness = 0.009
    return parent(obj, root, name)


def polygon(name, root, sides, w, d, rings, mat, y=0):
    verts, faces = [], []
    for z, inset in rings:
        for i in range(sides):
            a = (2*i+1)*math.pi/sides
            r = 1/math.cos(math.pi/sides)
            verts.append((math.cos(a)*(w/2-inset)*r, y+math.sin(a)*(d/2-inset)*r, z))
    for j in range(len(rings)-1):
        for i in range(sides):
            a, b = j*sides+i, j*sides+(i+1)%sides
            faces.append((a, b, b+sides, a+sides))
    faces += [tuple(reversed(range(sides))), tuple(range(len(verts)-sides, len(verts)))]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    mesh.materials.append(mat)
    if len(rings)>2:
        mesh.materials.append(interior)
        for f in mesh.polygons:
            if f.index >= sides*2: f.material_index = 1
    bevel = obj.modifiers.new('Rolled rim', 'BEVEL')
    bevel.width = .012
    bevel.segments = 3
    return parent(obj, root, name)


def empty(name, root, loc=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    scene.collection.objects.link(obj)
    obj.empty_display_type = 'PLAIN_AXES'
    obj.location = loc
    if root:
        parent(obj, root, name)
    return obj


variants = [
    dict(id='stardust', shape='square', size=(1.38, 1.12, 0.82), paper=navy, ribbon=ribbon_gold),
    dict(id='letter', shape='flat', size=(1.56, 1.08, 0.48), paper=cream, ribbon=ribbon_gold),
    dict(id='crystal', shape='tall', size=(0.96, 0.92, 1.22), paper=blue, ribbon=ribbon_cream),
    dict(id='music', shape='octagon', size=(1.06, 1.06, 0.76), paper=forest, ribbon=ribbon_gold),
    dict(id='celestial', shape='square', size=(1.04, 1.04, 0.70), paper=wine, ribbon=ribbon_gold),
    dict(id='wish', shape='flat', size=(1.78, 1.14, 0.40), paper=navy, ribbon=ribbon_cream),
    dict(id='secret', shape='jewel', size=(0.90, 0.72, 0.40), paper=forest, ribbon=ribbon_gold),
]

for item in variants:
    gift_id = item['id']
    width, depth, height = item['size']
    lid_height = 0.20 if height > 0.6 else 0.16
    root = empty('GiftRoot_' + gift_id, None, (0, 0, 0))
    root['giftId'] = gift_id
    root['assetVersion'] = 1
    thickness = 0.065

    sides = {'octagon': 8, 'jewel': 12}.get(item['shape'])
    if sides:
        polygon('BoxBody', root, sides, width, depth,
                [(0, 0), (height, 0), (height, thickness), (0.08, thickness)], item['paper'])
    else:
        # The four wrapped walls and separate inner lining create an open cavity.
        cube('BoxBottom', root, (width, depth, 0.09), (0, 0, 0.045), item['paper'], 0.018)
        cube('BoxFront', root, (width, thickness, height), (0, -depth / 2 + thickness / 2, height / 2), item['paper'], 0.018)
        cube('BoxBack', root, (width, thickness, height), (0, depth / 2 - thickness / 2, height / 2), item['paper'], 0.018)
        cube('BoxLeft', root, (thickness, depth - thickness * 2, height), (-width / 2 + thickness / 2, 0, height / 2), item['paper'], 0.018)
        cube('BoxRight', root, (thickness, depth - thickness * 2, height), (width / 2 - thickness / 2, 0, height / 2), item['paper'], 0.018)
        cube('BoxInterior', root, (width - thickness * 2, depth - thickness * 2, 0.025), (0, 0, 0.108), interior, 0.012)
        for y in [-depth / 2 + thickness + 0.012, depth / 2 - thickness - 0.012]:
            cube('Interior lining', root, (width - thickness * 2, 0.014, height - 0.12), (0, y, height / 2 + 0.02), interior, 0.004)

        for sign in (-1, 1):
            # Folded side seam with two diagonal corners and a central overlap.
            x = sign*(width/2 + .001)
            for i,coords in enumerate((
                [(-depth*.46,.028),(depth*.46,.028),(0,height*.55)],
                [(-depth*.46,height-.024),(depth*.46,height-.024),(0,height*.46)],
            )):
                mesh = bpy.data.meshes.new('Paper gusset')
                mesh.from_pydata([(x,y,z) for y,z in coords],[],[(0,1,2)])
                mesh.materials.append(item['paper'])
                uv = mesh.uv_layers.new()
                for j,pt in enumerate(coords): uv.data[j].uv = pt
                obj = bpy.data.objects.new('Folded corner',mesh)
                scene.collection.objects.link(obj)
                parent(obj,root,'Gusset')
                obj.modifiers.new('Paper fold', 'SOLIDIFY').thickness = (.004+i*.002)*-sign
            cube('Inner side',root,(.012,depth-2*thickness,height-.12),
                (sign*(width/2-thickness-.006),0,height/2+.03),interior,.004)
            cube('Inset gold line',root,(width-.05,.003,.004),
                (0,-depth/2-.002,height-.037+sign*.006),gold,0)
            cube('Edge emboss',root,(.004,.003,height-.086),
                (sign*(width/2-.027),-depth/2-.002,height/2),gold,0)

    pivot = empty('LidPivot', root, (0, depth / 2, height))
    lid_center_y = -depth / 2
    lid_mat = item['paper']
    if sides:
        polygon('LidMesh', pivot, sides, width+.1, depth+.1, [(0,0), (lid_height,0)], lid_mat, lid_center_y)
        polygon('LidInnerLip', pivot, sides, width-.15, depth-.15, [(-.03,0), (.01,0)], interior, lid_center_y)
    else:
        cube('LidMesh', pivot, (width + 0.10, depth + 0.10, lid_height), (0, lid_center_y, lid_height / 2), lid_mat, 0.025)
        cube('LidInnerLip', pivot, (width - 0.15, depth - 0.15, 0.045), (0, lid_center_y, -0.012), interior, 0.008)
    ribbon = empty('RibbonRoot', root)
    band = 0.11 if width > 1.2 else 0.09
    ribbon_z = height + lid_height + 0.012
    # Two continuous-looking bands wrap the lid and box along perpendicular axes.
    for sign, label in [(-1, 'L'), (1, 'R')]:
        hinge = empty('SashX'+label, ribbon, (sign*(width+.06)/2, 0, ribbon_z+.015))
        cube('Satin X', hinge, (width/2+.03, band, .024), (-sign*(width+.06)/4, 0, 0), item['ribbon'], .01)
        hinge = empty('SashY'+label, ribbon, (0, sign*(depth+.06)/2, ribbon_z))
        cube('Satin Y', hinge, (band, depth/2+.03, .024), (0, -sign*(depth+.06)/4, 0), item['ribbon'], .01)
    cube('Ribbon | front', ribbon, (band, 0.024, height + lid_height + 0.02), (0, -depth / 2 - 0.02, (height + lid_height) / 2), item['ribbon'], 0.01)
    cube('Ribbon | back', ribbon, (band, 0.024, height + lid_height + 0.02), (0, depth / 2 + 0.02, (height + lid_height) / 2), item['ribbon'], 0.01)
    cube('Ribbon | left', ribbon, (0.024, band, height + lid_height + 0.02), (-width / 2 - 0.02, 0, (height + lid_height) / 2), item['ribbon'], 0.01)
    cube('Ribbon | right', ribbon, (0.024, band, height + lid_height + 0.02), (width / 2 + 0.02, 0, (height + lid_height) / 2), item['ribbon'], 0.01)

    bow_z = ribbon_z + 0.03
    loop_width = min(width, depth) * 0.30
    loop_height = loop_width * 0.81
    for side in [-1, 1]:
        loop = empty('BowLeft' if side < 0 else 'BowRight', ribbon, (0, 0, bow_z))
        curve(
            'Bow loop', loop,
            [(0, 0, 0), (side * loop_width, 0.025, loop_height * 0.4),
             (side * loop_width * 1.08, -0.02, loop_height),
             (side * loop_width * 0.4, -0.065, loop_height * 0.54),
             (0, 0, 0)],
            item['ribbon'], 0.035,
        )
        curve(
            'Bow tail', loop,
            [(0, 0.0, 0), (side * 0.12, -0.08, 0.09),
             (side * 0.34, -0.23, 0.02)],
            item['ribbon'], 0.03,
        )
    cube('Bow knot', ribbon, (0.17, 0.16, 0.11), (0, 0, bow_z + 0.02), item['ribbon'], 0.04)

    # Foil seals, restrained embossing, and a small hanging gift tag.
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=1, location=(0, 0, ribbon_z + 0.05))
    seal = bpy.context.object
    seal.scale = (0.105, 0.105, 0.024)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    seal.data.materials.append(silver if gift_id in ['letter', 'wish'] else gold)
    seal.name = 'Foil seal'
    parent(seal, ribbon, 'Foil seal')
    cube('Gift tag', root, (0.21, 0.018, 0.13), (width * 0.25, -depth / 2 - 0.022, height * 0.68), cream if item['paper'] != cream else navy, 0.018)
    # Die-cut, stamped eight-point rosette and paired hairlines.
    for i in range(8):
        ray = cube('Foil stamp',root,(.009,.003,.089 if i%2==0 else .058),
                   (width*.25,-depth/2-.034,height*.68),gold,.001)
        ray.rotation_euler.y = i*math.pi/8
    for sign in (-1,1):
        cube('Foil hairline',root,(.038,.003,.003),
             (width*.25+sign*.071,-depth/2-.034,height*.68),gold,0)

    empty('ContentsAnchor', root, (0, 0, height + 0.08))
    empty('EffectOrigin', root, (0, 0, height + 0.22))
    proxy = empty('InteractionProxy', root, (0, 0, height * 0.5))
    proxy['bounds'] = [width + 0.16, depth + 0.16, height + lid_height + 0.55]

    # Narrow inset gold line framing the lid.
    if not sides:
        for sign in (-1, 1):
            cube('Foil rule', pivot, (width-.08, .008, .004), (0, lid_center_y+sign*(depth-.08)/2, lid_height+.002), gold, 0)
            cube('Foil rule', pivot, (.008, depth-.08, .004), (sign*(width-.08)/2, lid_center_y, lid_height+.002), gold, 0)

    # Root IDs and local positions make each asset independently reusable.
    root['shape'] = item['shape']
    root['dimensions'] = item['size']

# Remove file-browser workspaces and save a portable source project.
workspaces = [w for w in bpy.data.workspaces if any(
    space.type == 'FILE_BROWSER' for screen in w.screens for area in screen.areas for space in area.spaces
)]
bpy.data.batch_remove(ids=workspaces)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'gift_master.blend'), compress=True)

bpy.ops.object.select_all(action='SELECT')
bpy.context.view_layer.objects.active = bpy.data.objects.get('GiftRoot_stardust')
bpy.ops.export_scene.gltf(
    filepath=str(OUTPUT), export_format='GLB', use_selection=True,
    export_apply=True, export_texcoords=True, export_normals=True,
    export_materials='EXPORT', export_image_format='AUTO',
    export_extras=True, export_cameras=False, export_lights=False,
)
print('Wrote', OUTPUT)
