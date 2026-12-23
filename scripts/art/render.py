"""Original ornamental studies for the archive. Run inside Blender in background mode."""
import os
import sys
from math import cos, sin, pi, sqrt
from pathlib import Path

import bpy
from mathutils import Vector, Euler

scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.render.film_transparent = True
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.cycles.samples = int(os.environ.get('STUDY_SAMPLES', 16))
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 5
scene.cycles.diffuse_bounces = 2
scene.cycles.glossy_bounces = 3
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.world.node_tree.nodes['Background'].inputs[0].default_value = (.065, .06, .057, 1)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
output = Path('.cache/profiles/renders').resolve()
output.mkdir(parents=True, exist_ok=True)


def finish(name, rgb, metal, rough, grain=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*rgb, 1)
    tree = mat.node_tree
    shader = tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*rgb, 1)
    shader.inputs['Metallic'].default_value = metal
    shader.inputs['Roughness'].default_value = rough
    if grain:
        noise = tree.nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = 130
        noise.inputs['Detail'].default_value = 3
        bump = tree.nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value = grain
        bump.inputs['Distance'].default_value = .009
        tree.links.new(noise.outputs['Fac'], bump.inputs['Height'])
        tree.links.new(bump.outputs[0], shader.inputs['Normal'])
    return mat


def aim(obj, target=(0, 0, 0)):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat('-Z', 'Y').to_euler()


def softbox(position, width, height, energy, color):
    bpy.ops.object.light_add(type='AREA', location=position)
    lamp = bpy.context.object
    lamp.data.energy = energy
    lamp.data.shape = 'RECTANGLE'
    lamp.data.size = width
    lamp.data.size_y = height
    lamp.data.color = color
    aim(lamp)


softbox((-3.1, -2.7, 4.6), 2.8, 3.7, 420, (1, .92, .83))
softbox((1.2, 3.8, 2.1), 1.4, 5.2, 620, (1, .88, .72))
softbox((4, -1.2, .3), .8, 3.8, 100, (.8, .89, 1))
softbox((-3, 1, -1.2), 2.1, .7, 88, (.93, .75, .56))
bpy.ops.object.camera_add()
camera = scene.camera = bpy.context.object
camera.data.type = 'ORTHO'

brass = finish('Aged brass', (.42, .315, .193), .84, .29, .18)
silver = finish('Pewter', (.43, .398, .335), .82, .32, .16)
limestone = finish('Limestone', (.42, .365, .30), .18, .51, .45)
black = finish('Basalt', (.032, .029, .025), .28, .42, .28)


def bevel(obj, radius, segments=3):
    edge = obj.modifiers.new('Edge highlight', 'BEVEL')
    edge.width, edge.segments, edge.harden_normals = radius, segments, True
    obj.modifiers.new('Face normals', 'WEIGHTED_NORMAL')
    return obj


def box(size, mat, radius):
    bpy.ops.mesh.primitive_cube_add(size=1)
    obj = bpy.context.object
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    return bevel(obj, radius)


def orbit():
    for i in range(112):
        t = 2 * pi * i / 112
        obj = box((.86, .024, .81), brass, .01)
        obj.location = (cos(t), sin(t), .24 * sin(2 * t + .5))
        obj.rotation_euler = (0, t * .5 - .26, t)
    return (3, -5, 6.3), 3.49


def column():
    for i in range(28):
        t = i / 27
        obj = box((1.78, 1.78, .058), limestone, .012)
        obj.location.z = (t - .5) * 2.22
        obj.rotation_euler.z = t * 2.6 - .58
    return (4, -6, 3.4), 3.72


def shell():
    for i in range(44):
        t = i / 43 * 2 - 1
        r = 1.36 * sqrt(1.02 - t * t)
        bpy.ops.mesh.primitive_cylinder_add(vertices=128, radius=r, depth=.031)
        obj = bpy.context.object
        obj.data.materials.append(silver)
        bevel(obj, .009)
        tilt = Euler((.55, .45, -.08))
        obj.rotation_euler = tilt
        obj.location = tilt.to_matrix() @ Vector((.08 * sin(4*t), 0, t * 1.365))
    return (1, -7, 2), 3.46


def render(name, make):
    position, scale = make()
    camera.location = position
    camera.data.ortho_scale = scale
    aim(camera)
    size = int(os.environ.get('STUDY_SIZE', 1024))
    scene.render.resolution_x = scene.render.resolution_y = size
    scene.render.filepath = str(output / (name + '.png'))
    bpy.ops.render.render(write_still=True)
    for obj in list(scene.objects):
        if obj.type not in ('CAMERA', 'LIGHT'):
            bpy.data.objects.remove(obj, do_unlink=True)


studies = {'orbit': orbit, 'column': column, 'shell': shell}
requested = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
for name in requested or studies:
    render(name, studies[name])
