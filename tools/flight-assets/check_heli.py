# GLB 다시 불러 노드 이름·크기 확인 + 미리보기 렌더
import bpy, sys, math
from mathutils import Vector
args = sys.argv[sys.argv.index("--") + 1:]
glb, png = args[0], args[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glb)
objs = {o.name: o for o in bpy.data.objects}
print("NODES", sorted(objs))
bpy.context.view_layer.update()
pts = [o.matrix_world @ Vector(c) for o in bpy.data.objects if o.type == "MESH" for c in o.bound_box]
lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
print("BBOX_BLENDER(m)", tuple(round(v, 2) for v in lo), tuple(round(v, 2) for v in hi))
for n in ("rotor_main", "rotor_tail", "body"):
    o = objs.get(n)
    print("NODE", n, "world_loc", tuple(round(v, 3) for v in o.matrix_world.translation) if o else None)
# 무대
sc = bpy.context.scene
sc.render.engine = "CYCLES"; sc.cycles.samples = 64; sc.cycles.device = "CPU"
sc.render.resolution_x, sc.render.resolution_y = 1400, 900
sc.render.film_transparent = False
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0.055, 0.07, 0.09, 1)
w.node_tree.nodes["Background"].inputs[1].default_value = 1.0
bpy.ops.object.light_add(type="SUN", rotation=(math.radians(50), math.radians(10), math.radians(35)))
bpy.context.active_object.data.energy = 3.5
bpy.ops.object.light_add(type="AREA", location=(-6, -6, 5))
a = bpy.context.active_object; a.data.energy = 900; a.data.size = 6
a.rotation_euler = (Vector((0, 0, 1.5)) - a.location).to_track_quat("-Z", "Y").to_euler()
bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0))
g = bpy.context.active_object; m = bpy.data.materials.new("g"); m.use_nodes = True
m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.09, 0.1, 0.11, 1)
g.data.materials.append(m)
cam_loc = Vector((-8.5, -9.0, 4.2))
bpy.ops.object.camera_add(location=cam_loc)
cam = bpy.context.active_object; sc.camera = cam
target = Vector((0, 0.3, 1.5))
cam.rotation_euler = (target - cam_loc).to_track_quat("-Z", "Y").to_euler()
cam.data.lens = 50
sc.render.filepath = png
bpy.ops.render.render(write_still=True)
print("RENDERED", png)
