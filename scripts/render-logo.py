"""Create the Shellton 3D emblem and transparent wordmark in Blender."""
import bpy
import math
import os
from mathutils import Vector

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
destination = os.path.join(root, "design", "branding")
scene = bpy.data.scenes.new("Shellton Logo Studio")
bpy.context.window.scene = scene

def material(name, color, metallic, roughness):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Roughness"].default_value = roughness
    return mat

red = material("Shellton candy red", (.62, .004, .016), .68, .21)
chrome = material("Satin platinum", (.67, .72, .79), .88, .23)

def cubic(start, control1, control2, end, count=24):
    result=[]
    for i in range(1, count+1):
        t=i/count
        result.append(tuple((1-t)**3*start[j]+3*(1-t)**2*t*control1[j]+3*(1-t)*t*t*control2[j]+t**3*end[j] for j in range(2)))
    return result

def shape(name, points, mat):
    curve=bpy.data.curves.new(name, "CURVE")
    curve.dimensions="2D"
    curve.resolution_u=24
    curve.fill_mode="BOTH"
    curve.extrude=.13
    curve.bevel_depth=.024
    curve.bevel_resolution=4
    spline=curve.splines.new("POLY")
    spline.points.add(len(points)-1)
    for p, coord in zip(spline.points,points):
        p.co=((coord[0]-800)/240,(425-coord[1])/240,0,1)
    spline.use_cyclic_u=True
    obj=bpy.data.objects.new(name,curve)
    scene.collection.objects.link(obj)
    obj.data.materials.append(mat)
    return obj

# The S, open-ended wrench and gear follow the existing Shellton mark.
points=[(1082,153),(982,242),(697,242)]
points+=cubic(points[-1],(610,242),(604,372),(696,372))
points+=[(867,372)]
points+=cubic(points[-1],(940,372),(998,408),(1019,471))
points+=[(913,471)]
points+=cubic(points[-1],(898,456),(884,452),(861,452))
points+=[(690,452)]
points+=cubic(points[-1],(473,452),(474,153),(695,153))
points+=[(1082,153)]
shape("S upper red body",points,red)

points=[(742,342)]
points+=cubic(points[-1],(760,303),(789,288),(826,288))
points+=[(950,288)]
points+=cubic(points[-1],(984,288),(1009,278),(1024,255))
points+=cubic(points[-1],(1064,192),(1145,190),(1197,257))
points+=[(1112,257),(1086,294)]
points+=cubic(points[-1],(1077,307),(1079,323),(1086,335))
points+=[(1111,373),(1195,372)]
points+=cubic(points[-1],(1140,441),(1077,433),(1035,390))
points+=cubic(points[-1],(1005,352),(971,342),(929,342))
points+=[(742,342)]
shape("Open wrench",points,red)

points=[(1020,469)]
points+=cubic(points[-1],(1067,602),(970,674),(873,674))
points+=[(598,674),(622,593),(870,593)]
points+=cubic(points[-1],(930,593),(949,529),(913,469))
points+=[(1020,469)]
shape("S platinum lower return",points,chrome)

# The small gear crown is part of the lower stroke.
points=[]
for i in range(49):
    angle=math.radians(60+i*5)
    radius=128 if i%6 in (1,2,3) else 112
    points.append((576+radius*math.cos(angle),548+radius*math.sin(angle)))
for i in range(49):
    angle=math.radians(300-i*5)
    points.append((576+78*math.cos(angle),548+78*math.sin(angle)))
shape("Mechanical gear crown",points,chrome)
points=[(588,485),(849,485),(804,565),(586,565)]
points+=cubic(points[-1],(524,565),(526,485),(588,485))
shape("S inner platinum stroke",points,chrome)

# Join the platinum components as one solid before lighting the emblem.
platinum_parts = [obj for obj in scene.objects if obj.type == "CURVE" and obj.data.materials and obj.data.materials[0] == chrome]
bpy.ops.object.select_all(action="DESELECT")
for obj in platinum_parts:
    obj.select_set(True)
bpy.context.view_layer.objects.active = platinum_parts[0]
bpy.ops.object.convert(target="MESH")
base = platinum_parts[0]
for part in platinum_parts[1:]:
    bpy.context.view_layer.objects.active = base
    union = base.modifiers.new("Solid platinum join", "BOOLEAN")
    union.operation = "UNION"
    union.solver = "EXACT"
    union.object = part
    bpy.ops.object.modifier_apply(modifier=union.name)
    bpy.data.objects.remove(part, do_unlink=True)

def light(position, energy, color, size):
    bpy.ops.object.light_add(type="AREA", location=position)
    obj=bpy.context.object
    obj.data.energy=energy
    obj.data.color=color
    obj.data.shape="RECTANGLE"
    obj.data.size=size
    obj.data.size_y=size*.5
    obj.rotation_euler=(Vector((0,0,0))-obj.location).to_track_quat("-Z","Y").to_euler()

light((-3,3,6),650,(1,.94,.93),4)
light((4,-1,4),800,(.76,.83,1),3)
light((-3,-2,2),450,(1,.01,.025),2)
scene.world=bpy.data.worlds.new("Studio environment")
scene.world.node_tree.nodes["Background"].inputs[0].default_value=(.35,.35,.35,1)
scene.world.node_tree.nodes["Background"].inputs[1].default_value=.5
bpy.ops.object.camera_add(location=(0,-2.3,9))
camera=bpy.context.object
camera.rotation_euler=(Vector((0,0,0))-camera.location).to_track_quat("-Z","Y").to_euler()
camera.data.type="ORTHO"
camera.data.ortho_scale=4.05
scene.camera=camera
scene.render.engine="CYCLES"
scene.cycles.samples=48
scene.cycles.use_denoising=True
scene.render.resolution_x=1200
scene.render.resolution_y=1000
scene.render.resolution_percentage=100
scene.render.film_transparent=True
scene.render.image_settings.file_format="PNG"
scene.render.image_settings.color_mode="RGBA"
scene.view_settings.view_transform="AgX"
scene.render.filepath=os.path.join(destination,"shellton-emblem-3d.png")
bpy.ops.render.render(write_still=True)

def lettering(body, position, size, mat, spacing=1):
    bpy.ops.object.text_add(location=position)
    obj=bpy.context.object
    obj.name=body
    obj.data.body=body
    obj.data.align_x="CENTER"
    obj.data.size=size
    obj.data.space_character=spacing
    font_path = os.path.join(os.environ.get("WINDIR", "C:/Windows"), "Fonts", "arialbi.ttf")
    if os.path.exists(font_path):
        obj.data.font = bpy.data.fonts.load(font_path)
    obj.data.extrude=.025
    obj.data.bevel_depth=.004
    obj.data.materials.append(mat)
    return obj

lettering("SHELLTON",(0,-1.6,0),.58,chrome,1.1)
lettering("AUTO MECÂNICA",(0,-1.96,0),.16,red,1.6)
camera.location=(0,-2.4,10)
camera.rotation_euler=(Vector((0,-.4,0))-camera.location).to_track_quat("-Z","Y").to_euler()
camera.data.ortho_scale=4.8
scene.render.resolution_x=1600
scene.render.resolution_y=1500
scene.render.filepath=os.path.join(destination,"shellton-logo-3d.png")
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(destination,"shellton-logo-studio.blend"))
bpy.ops.render.render(write_still=True)
