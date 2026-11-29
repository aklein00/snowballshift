"""Export the approved Blender scene for the game.

blender -b "<review scene>.blend" -P scripts/export-environment.py -- /tmp/lantern.glb
gltfpack -i /tmp/lantern.glb -o dist/art/models/lantern-environment.glb -kn -cc -ce ext -vp 16 -si 0.72 -se 0.00004
"""
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix

scene = bpy.context.scene
environment = bpy.data.collections['Environment · remodeled geometry']
tower = bpy.data.objects['Santa’s watchtower · reviewed model']
targets = []
batches = {'Landscape': [], 'CrewPortal': [], 'SupplyPortal': []}

# The review materials mix distance haze into their surface. The game supplies
# that effect in world space so the original wood, snow and glass remain portable.
for material in bpy.data.materials:
    if not material.use_nodes:
        continue
    nodes = material.node_tree.nodes
    surface = next((n for n in nodes if n.type == 'BSDF_PRINCIPLED'), None)
    output = next((n for n in nodes if n.type == 'OUTPUT_MATERIAL'), None)
    if surface and output:
        material.node_tree.links.new(surface.outputs['BSDF'], output.inputs['Surface'])

vertex_material = bpy.data.materials.new('Painted surfaces')
vertex_material.use_nodes = True
nodes = vertex_material.node_tree.nodes
surface = nodes.get('Principled BSDF')
surface.inputs['Roughness'].default_value = .86
colors = nodes.new('ShaderNodeVertexColor')
colors.layer_name = 'Paint'
vertex_material.node_tree.links.new(colors.outputs['Color'], surface.inputs['Base Color'])

def copy_mesh(original, transform, batch, side=0):
    # A bevel on every twig or stair nail costs more triangles than the hero
    # structures combined. Their square-cut silhouettes survive at game scale.
    if original.name.startswith(('Ravine ·', 'Distant pass ·', 'Bridge · cut stone',
                                 'Bridge · windblown', '02 ·', '15 ·')):
        for modifier in original.modifiers:
            modifier.show_viewport = False
    evaluated = original.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh = bpy.data.meshes.new_from_object(evaluated)
    mesh.transform(transform)
    if side:
        # The two prototype portals share a review mesh. Drop the painted
        # glyphs so live recruitment and hit-count signs can occupy the frame.
        editable = bmesh.new()
        editable.from_mesh(mesh)
        discard = [f for f in editable.faces if f.calc_center_median().x * side < 0
                   or mesh.materials[f.material_index].name.startswith('Ivory applique')]
        bmesh.ops.delete(editable, geom=discard, context='FACES')
        editable.to_mesh(mesh)
        editable.free()
        mesh.transform(Matrix.Translation((-side * 4.57, -7.95, 0)))
    colors = mesh.color_attributes.new(name='Paint', type='BYTE_COLOR', domain='CORNER')
    palette = []
    for index, material in enumerate(list(mesh.materials)):
        surface = next(n for n in material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        base = surface.inputs['Base Color']
        plain = not base.is_linked and surface.inputs['Emission Strength'].default_value == 0
        plain = plain and surface.inputs['Metallic'].default_value < .2
        palette.append(tuple(base.default_value) if plain else (1, 1, 1, 1))
        if plain:
            mesh.materials[index] = vertex_material
    for face in mesh.polygons:
        color = palette[face.material_index]
        for corner in face.loop_indices:
            colors.data[corner].color = color
    obj = bpy.data.objects.new(batch, mesh)
    scene.collection.objects.link(obj)
    batches[batch].append(obj)

for obj in list(environment.objects):
    if obj.type != 'MESH' or obj.hide_render:
        continue
    if obj.name.startswith('Upgrade portals'):
        for side, batch in [(-1, 'CrewPortal'), (1, 'SupplyPortal')]:
            copy_mesh(obj, obj.matrix_world, batch, side)
    else:
        copy_mesh(obj, obj.matrix_world, 'Landscape')
for obj in tower.instance_collection.all_objects:
    if obj.type == 'MESH' and not obj.hide_render:
        copy_mesh(obj, tower.matrix_world @ obj.matrix_world, 'Landscape')

for name, objects in batches.items():
    assert objects, name
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.name = name
    obj.data.name = name
    targets.append(obj)
bpy.ops.object.select_all(action='DESELECT')
for obj in targets:
    obj.select_set(True)
destination = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
bpy.ops.export_scene.gltf(filepath=str(destination), export_format='GLB',
                          use_selection=True, export_animations=False,
                          export_cameras=False, export_lights=False,
                          export_vertex_color='ACTIVE', export_all_vertex_colors=False)
