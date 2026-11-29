"""Render the fixed-camera scenery lighting. Run on the reviewed .blend file:
blender -b "<review scene>.blend" -P scripts/bake-environment-lighting.py -- /tmp/dispatch.png
Encode that render as dist/art/dispatch-lighting.webp (sRGB, quality 93).
"""
import sys
import bpy
from mathutils import Vector

scene = bpy.context.scene
camera = scene.camera
# World axes in Blender are X across, Y down the bridge and Z up.
camera.location = (0, -21.75, 12.5)
camera.rotation_euler = (Vector((0, 19, 2.5)) - camera.location).to_track_quat('-Z', 'Y').to_euler()
camera.data.sensor_fit = 'HORIZONTAL'
camera.data.sensor_width = 36
camera.data.lens = 34
bpy.data.collections['Existing characters · scale reference'].hide_render = True
for obj in bpy.data.collections['Environment · remodeled geometry'].objects:
    if obj.name.startswith('Upgrade portals'):
        obj.hide_render = True
for obj in bpy.data.objects:
    if obj.name.startswith(('Ravine ·', 'Distant pass ·', 'Bridge · cut stone',
                            'Bridge · windblown', '02 ·', '15 ·')):
        for modifier in obj.modifiers:
            modifier.show_render = False
scene.render.resolution_x = 1344
scene.render.resolution_y = 2304
scene.render.resolution_percentage = 100
scene.cycles.samples = 14
scene.render.filepath = sys.argv[sys.argv.index('--') + 1]
bpy.ops.render.render(write_still=True)
