"""Blender 4.5. Run from repository root with blender -b -t 6 -P production/cinema/studio.py."""
from pathlib import Path
from math import pi, sin, cos
import bpy
from mathutils import Vector

root = Path.cwd()
out = root / 'public' / 'cinema'
out.mkdir(exist_ok=True)
for petals, name in [(4,'mirror'), (5,'weaver'), (6,'cathedral'), (8,'lantern')]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.world = bpy.data.worlds.new('Midnight')
    s.world.color = (.025,.045,.095)
    gold = bpy.data.materials.new('Champagne')
    gold.diffuse_color = (.96,.57,.17,1)
    gold.metallic = .74
    gold.roughness = .24
    parts=[]
    def cord(label, points, radius):
        c = bpy.data.curves.new(label,'CURVE')
        c.dimensions='3D'
        c.bevel_depth=radius
        c.bevel_resolution=2
        spline=c.splines.new('POLY')
        spline.points.add(len(points)-1)
        for point, xyz in zip(spline.points,points):
            point.co=(*xyz,1)
        spline.use_cyclic_u=True
        ob=bpy.data.objects.new(label,c)
        s.collection.objects.link(ob)
        ob.data.materials.append(gold)
        parts.append(ob)
    for k in range(petals):
        a=k*2*pi/petals
        samples=[]
        for j in range(48):
            u=j*2*pi/48
            radius=.48+.385*cos(u)
            angle=a+.90*pi/petals*sin(u)
            samples.append((radius*cos(angle),radius*sin(angle),.04*sin(2*u)))
        cord('Chased petal',samples,.022)
    for radius in [.12,.92,.99]:
        cord('Beaded rim',[(radius*cos(j*pi/64),radius*sin(j*pi/64),0) for j in range(128)],.016)
    for level in ('fine','lite'):
        for ob in parts:
            ob.select_set(True)
            ob.data.bevel_resolution=1 if level=='fine' else 0
        bpy.ops.export_scene.gltf(filepath=str(out/(name+'-'+level+'.glb')),use_selection=True,
            export_yup=False,export_materials='NONE',export_normals=True,export_texcoords=False)
    for ob in parts:
        ob.data.bevel_resolution=3
    enamel=bpy.data.materials.new('Enamel')
    enamel.diffuse_color=(.012,.045,.105,1)
    bpy.ops.mesh.primitive_cylinder_add(vertices=128,radius=1.05,depth=.14,location=(0,0,-.135))
    disk=bpy.context.object
    disk.data.materials.append(enamel)
    bevel=disk.modifiers.new('Rolled rim','BEVEL')
    bevel.width=.035
    bevel.segments=4
    for xyz,energy,col in [((-2,3,3),470,(1,.8,.54)), ((2,-1,1),185,(.46,.65,1))]:
        bpy.ops.object.light_add(type='AREA',location=xyz)
        lamp=bpy.context.object
        lamp.data.energy=energy
        lamp.data.color=col
        lamp.data.size=2
        lamp.rotation_euler=(-Vector(xyz)).to_track_quat('-Z','Y').to_euler()
    bpy.ops.object.camera_add(location=(1,-1.7,3.8))
    s.camera=bpy.context.object
    s.camera.rotation_euler=(-s.camera.location).to_track_quat('-Z','Y').to_euler()
    s.render.engine='CYCLES'
    s.cycles.samples=6
    s.render.resolution_x,s.render.resolution_y=480,360
    s.render.resolution_percentage=100
    s.render.image_settings.file_format='JPEG'
    s.render.filepath='//../../docs/cinema-v2/'+name+'-proof.jpg'
    bpy.ops.wm.save_as_mainfile(filepath=str(root/'production'/'cinema'/(name+'.blend')),compress=True)
    bpy.ops.render.render(write_still=True)
