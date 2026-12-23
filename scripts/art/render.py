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


def mesh(name, verts, faces, materials):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    for material in materials:
        data.materials.append(material)
    return obj


def flag():
    ivory = finish('Ivory thread', (.62, .556, .462), .14, .43, .38)
    coal = finish('Dark thread', (.013, .012, .011), .12, .48, .31)
    for cloth in (coal, ivory):
        cloth.node_tree.nodes['Principled BSDF'].inputs['Sheen Weight'].default_value = .16
    # A single continuous surface. The checks follow the folds of the cloth.
    n = 22
    cols, rows = 10 * n, 6 * n
    verts, faces = [], []
    for row in range(rows + 1):
        for col in range(cols + 1):
            u, v = col / cols, row / rows
            f = 2 * pi * (1.36*u + .23*v + .06*sin(5*u - 2*v))
            wave = 2 * pi * (3.13*u - .18*v + .1*sin(4*u + v))
            x = 3.6 * (u - .5) + .32 * (v - .5) + .08 * sin(f)
            y = .44 * sin(f + .3) + .135 * sin(wave) + .038 * sin(3*wave + v)
            z = (v - .5) * 2.1 + .58 * (u - .5) + .23*cos(f - .3) + .076*cos(wave)
            z += .028 * sin(31*u + 6*v) + .04 * sin(9*u - 4*v)
            verts.append((x, y, z))
            if col and row:
                i = len(verts) - 1
                faces.append((i - cols - 2, i - cols - 1, i, i - 1))
    fabric = mesh('Chequered cloth', verts, faces, [coal, ivory])
    for i, face in enumerate(fabric.data.polygons):
        face.material_index = (i % cols // n + i // cols // n) % 2
        face.use_smooth = True
    fabric.modifiers.new('Hem', 'SOLIDIFY').thickness = .008
    return (.8, -8, 2.4), 4.2


def slab(name, outline, z, depth, radius, material):
    n = len(outline)
    verts = [(x, y, h) for h in (z - depth, z) for x, y in outline]
    faces = [tuple(reversed(range(n))), tuple(range(n, 2*n))]
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, n + j, n + i))
    return bevel(mesh(name, verts, faces, [material]), radius, 6)


def disc(x, y, z, radius, height, material):
    bpy.ops.mesh.primitive_cylinder_add(vertices=80, radius=radius, depth=height,
                                      location=(x, y, z + height / 2))
    pad = bpy.context.object
    pad.data.materials.append(material)
    return bevel(pad, min(height * .35, .023), 4)


def controller():
    # Draw the perimeter of an unbranded controller in the plane of its face.
    side = []
    start = (0, -.49)
    for a, b, end in [
        ((.43, -.49), (.64, -.39), (.94, -.79)),
        ((1.15, -1.12), (1.63, -1.13), (1.63, -.66)),
        ((1.63, -.22), (1.52, .19), (1.43, .42)),
        ((1.35, .65), (1.15, .76), (.9, .76)),
        ((.61, .76), (.3, .73), (0, .73)),
    ]:
        for j in range(12):
            t = j / 12
            s = 1 - t
            side.append(tuple(s**3*p + 3*s*s*t*q + 3*s*t*t*r + t**3*v
                              for p, q, r, v in zip(start, a, b, end)))
        start = end
    outline = side + [start] + [(-x, y) for x, y in reversed(side[1:])]
    rubber = finish('Rubber', (.009, .009, .009), .05, .54, .25)
    slab('Base', outline, -.02, .27, .105, black)
    slab('Seam', outline, .008, .029, .008, brass)
    slab('Cover', outline, .23, .226, .088, limestone)
    for sign in (-1, 1):
        trigger = box((.64, .23, .28), black, .08)
        trigger.location = (sign * .98, .72, -.02)
        trigger.rotation_euler.z = -sign * .13
        x, y = sign * .485, -.179
        disc(x, y, .226, .297, .036, brass)
        disc(x, y, .244, .274, .052, black)
        disc(x, y, .29, .21, .046, rubber)
        disc(x, y, .323, .13, .109, black)
        disc(x, y, .405, .203, .084, rubber)
        disc(x, y, .486, .171, .006, black)
        disc(x, y, .491, .15, .005, rubber)
        button = box((.158, .076, .05), silver, .022)
        button.location = (.282 * sign, .36, .25)
    disc(-.962, .245, .226, .363, .022, brass)
    disc(-.962, .245, .243, .339, .019, rubber)
    cross = [(-1,-3),(1,-3),(1,-1),(3,-1),(3,1),(1,1),(1,3),(-1,3),(-1,1),(-3,1),(-3,-1),(-1,-1)]
    slab('Directional pad', [(-.962 + .095*x, .245 + .095*y) for x, y in cross], .35, .094, .017, black)
    for i in range(4):
        x, y = .962 + .234*cos(i*pi/2), .245 + .234*sin(i*pi/2)
        disc(x, y, .228, .145, .023, rubber)
        disc(x, y, .24, .12, .107, brass if i % 2 else black)
    disc(0, .17, .228, .133, .035, black)
    disc(0, .17, .26, .092, .012, brass)
    # Inlay the same nested arches as the archive mark on the center key.
    lines = bpy.data.curves.new('Inlay', 'CURVE')
    lines.dimensions = '3D'
    lines.bevel_depth = .0036
    for r in (.056, .04, .024, .008):
        arch = lines.splines.new('POLY')
        coords = [(-r, -.055)] + [(r*cos(i*pi/20), r*sin(i*pi/20)) for i in range(20, -1, -1)] + [(r, -.055)]
        arch.points.add(len(coords)-1)
        for point, (x, y) in zip(arch.points, coords):
            point.co = (x, y+.17, .271, 1)
    scene.collection.objects.link(bpy.data.objects.new('Archive mark', lines))
    lines.materials.append(black)
    for i in range(-3, 4):
        for j in range(-1, 2):
            disc(.036*i, -.044+.033*j, .229, .009, .003, rubber)
    return (-2.5, -5.15, 8.8), 3.91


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


studies = {'orbit': orbit, 'column': column, 'shell': shell, 'flag': flag, 'controller': controller}
requested = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
for name in requested or studies:
    render(name, studies[name])
