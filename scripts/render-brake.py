"""Render the Shellton hero asset with Blender in background mode."""
import bpy
import math
import os
from mathutils import Vector

# Work in a new scene so an open Blender project is unaffected.
scene = bpy.data.scenes.new("Shellton Studio")
bpy.context.window.scene = scene

def material(name, color, metallic=0, roughness=0.3):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Roughness"].default_value = roughness
    return mat

steel = material("Brushed steel", (.38, .41, .45), .9, .3)
dark = material("Graphite anodized hub", (.025, .032, .043), .8, .25)
red = material("Shellton red lacquer", (.55, .008, .018), .55, .22)
black = material("Vent interior", (.008, .009, .012), .2, .4)
silver = material("Polished fasteners", (.65, .69, .73), 1, .19)
white = material("Caliper lettering", (.92, .92, .92), .25, .27)

# Fine irregularity catches the studio lights on the rotor.
nodes = steel.node_tree.nodes
noise = nodes.new("ShaderNodeTexNoise")
noise.inputs["Scale"].default_value = 210
bump = nodes.new("ShaderNodeBump")
bump.inputs["Strength"].default_value = .13
bump.inputs["Distance"].default_value = .018
steel.node_tree.links.new(noise.outputs["Fac"], bump.inputs["Height"])
steel.node_tree.links.new(bump.outputs["Normal"], nodes.get("Principled BSDF").inputs["Normal"])

def finish(obj, mat, bevel=.025):
    obj.data.materials.append(mat)
    if bevel:
        mod = obj.modifiers.new("Machined edges", "BEVEL")
        mod.width = bevel
        mod.segments = 3
    obj.modifiers.new("Surface normals", "WEIGHTED_NORMAL")
    return obj

def ring(name, outer, inner, z, depth, mat):
    verts, faces = [], []
    count = 192
    for height, radius in [(z-depth/2, outer), (z+depth/2, outer), (z-depth/2, inner), (z+depth/2, inner)]:
        verts.extend([(radius*math.cos(i*math.tau/count), radius*math.sin(i*math.tau/count), height) for i in range(count)])
    for i in range(count):
        j = (i+1) % count
        faces.extend([(i,j,count+j,count+i),(2*count+i,3*count+i,3*count+j,2*count+j),(count+i,count+j,3*count+j,3*count+i),(i,2*count+i,2*count+j,j)])
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    return finish(obj, mat, .012)

def cylinder(name, radius, depth, position, mat, vertices=64):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=position)
    obj = bpy.context.object
    obj.name = name
    return finish(obj, mat, .012)

def block(name, position, scale, mat, bevel=.1):
    bpy.ops.mesh.primitive_cube_add(size=1, location=position)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(obj, mat, bevel)

ring("Rear rotor", 2.05, .83, -.13, .12, steel)
rotor = ring("Drilled front rotor", 2.05, .83, .12, .14, steel)
for i in range(40):
    a = i*math.tau/40
    fin = block("Cooling vane", (1.5*math.cos(a),1.5*math.sin(a),-.005),(.95,.055,.14), dark,.01)
    fin.rotation_euler.z = a
# Actual drilled holes through the front disc.
cutters = []
for i in range(16):
    for radius, offset in [(1.25,0), (1.55,.07), (1.85,.14)]:
        angle = i*math.tau/16 + offset
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=.053, depth=.6, location=(radius*math.cos(angle),radius*math.sin(angle),.12))
        cutters.append(bpy.context.object)
bpy.ops.object.select_all(action="DESELECT")
for obj in cutters:
    obj.select_set(True)
bpy.context.view_layer.objects.active = cutters[0]
bpy.ops.object.join()
cutter = bpy.context.object
bpy.context.view_layer.objects.active = rotor
boolean = rotor.modifiers.new("Precision drilled ventilation", "BOOLEAN")
boolean.operation = "DIFFERENCE"
boolean.object = cutter
bpy.ops.object.modifier_apply(modifier=boolean.name)
bpy.data.objects.remove(cutter, do_unlink=True)
ring("Hub carrier", .96, .32, .23, .28, dark)
ring("Hub lip", .44, .31, .41, .12, silver)
for i in range(5):
    a = i*math.tau/5
    x,y = .67*math.cos(a), .67*math.sin(a)
    cylinder("Lug seat", .14, .035, (x,y,.39), black)
    cylinder("Hex lug", .105, .105, (x,y,.43), silver,6)
for i in range(10):
    a=i*math.tau/10+.15
    cylinder("Carrier fixing", .052,.03,(.9*math.cos(a),.9*math.sin(a),.388),silver,6)
# Sculpted opposed-piston caliper with bridge, pads and bleed screws.
block("Inner brake pad",(1.63,0,.24),(.6,1.65,.18),black,.12)
block("Caliper body",(1.81,0,.49),(.79,1.86,.62),red,.23)
for y in [-.63,.63]:
    block("Caliper shoulder",(1.76,y,.47),(.98,.49,.56),red,.18)
    cylinder("Caliper bolt",.08,.04,(1.8,y,.79),dark,6)
block("Caliper lower bridge",(1.83,0,-.25),(.68,1.8,.3),red,.13)
for y in [-.4,.4]:
    cylinder("Piston housing",.29,.14,(1.58,y,.55),red)
# Lettering across the red outer face.
bpy.ops.object.text_add(location=(1.82,-.47,.81))
text = bpy.context.object
text.name = "SHELLTON engraved brand"
text.data.body = "SHELLTON"
text.data.align_x = "LEFT"
text.data.size = .16
text.data.extrude = .001
text.rotation_euler.z = math.pi/2
text.data.materials.append(white)

def area(name, position, color, power, size):
    bpy.ops.object.light_add(type="AREA", location=position)
    light=bpy.context.object
    light.name=name
    light.data.color=color
    light.data.energy=power
    light.data.shape="DISK"
    light.data.size=size
    light.rotation_euler=(Vector((0,0,0))-light.location).to_track_quat("-Z","Y").to_euler()

area("Large softbox",(-3,-4,7),(1,.94,.91),1400,5)
area("Cold edge",(3,4,5),(.67,.77,1),1700,4)
area("Red rim",(-4,1,2),(1,.015,.025),1200,3)
area("Caliper highlight",(5,-2,4),(1,.9,.85),900,3)
world = bpy.data.worlds.new("Black studio")
world.use_nodes=True
world.node_tree.nodes["Background"].inputs[0].default_value=(.13,.15,.18,1)
world.node_tree.nodes["Background"].inputs[1].default_value=.4
scene.world=world
bpy.ops.object.camera_add(location=(4.3,-6.7,8.6))
camera=bpy.context.object
camera.rotation_euler=(Vector((.1,0,0))-camera.location).to_track_quat("-Z","Y").to_euler()
camera.data.type="ORTHO"
camera.data.ortho_scale=5.5
scene.camera=camera
scene.render.engine="CYCLES"
scene.cycles.samples=40
scene.cycles.use_denoising=True
scene.render.resolution_x=1400
scene.render.resolution_y=1400
scene.render.resolution_percentage=100
scene.render.film_transparent=True
scene.render.image_settings.file_format="PNG"
scene.render.image_settings.color_mode="RGBA"
scene.view_settings.view_transform="AgX"
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
scene.render.filepath=os.path.join(root,"public","shellton-brake-3d.png")
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.environ.get("TEMP",root),"shellton-brake-studio.blend"))
bpy.ops.render.render(write_still=True)
