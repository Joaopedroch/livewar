"""LiveWar miniatures. Original models, adapting the orthographic Cycles studio,
satin finish and palette conventions in Geowatch art/render.py (Apache-2.0).
Run with npm run art. Local headless process only, independent of an open .blend.
"""
import bpy, bmesh, sys, os, math, random
from math import sin, cos, pi, tau
from mathutils import Vector, Matrix, Euler
from pathlib import Path
root = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'art'))
args = sys.argv[sys.argv.index('--')+1:]
names = args[0].split(',')
frames = int(args[1])
res = int(args[2])
near = (0,0,0)
def rgb(value):
    return tuple(((int(value[i:i+2],16)/255+.055)/1.055)**2.4 for i in [0,2,4])

def satin(color,metal=.24,rough=.62,glow=0):
    m=bpy.data.materials.new('Satin '+color)
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*rgb(color),1)
    p.inputs['Emission Color'].default_value=(*rgb(color),1)
    p.inputs['Emission Strength'].default_value=glow
    p.inputs['Metallic'].default_value=metal if high_contrast else min(metal,.3)
    p.inputs['Roughness'].default_value=rough
    p.inputs['Specular IOR Level'].default_value=.31
    m.diffuse_color=(*rgb(color),1)
    return m

def studio(key):
    global steel,iron,white,black,silver,sky,navy,azure,teal,glow,gold,orange,red,sun,sage,olive,moss,coal,sand,ice,xtra,sc,motions,whole
    # Keep the original blue satin, fill and rounded edges on the small
    # rotor guards and radar dishes so they stand out over the terrain.
    global high_contrast
    high_contrast=key in ('drone','base')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc=bpy.context.scene
    sc.render.engine='CYCLES'
    sc.cycles.samples=16
    sc.cycles.use_denoising=False
    sc.cycles.max_bounces=3
    sc.render.film_transparent=True
    sc.render.image_settings.file_format='PNG'
    sc.render.image_settings.color_mode='RGBA'
    sc.render.resolution_y=sc.render.resolution_x=res
    sc.render.resolution_percentage=100
    sc.frame_start=1
    sc.frame_end=37
    sc.render.fps=24
    sc.view_settings.view_transform='Standard'
    sc.view_settings.exposure=-.25 if high_contrast else .15
    sc.render.use_persistent_data=True
    sc.world=bpy.data.worlds.new("Fill")
    sc.world.color=(.56,.60,.69) if high_contrast else (.42,.43,.44)
    cam=bpy.data.objects.new('Icon',bpy.data.cameras.new('Studio'))
    sc.collection.objects.link(cam)
    cam.data.type='ORTHO'
    cam.data.ortho_scale={'airforce':3.3,'fighter':3.45,'glide':2.65,'helicopter':3.84,'naval':3.64,'carrier':3.63,'armor':3.85,'base':3.33,'infantry':2.62,'artillery':4.3,'drone':3.5,'strike':3.43,'biplane':3.58,'propeller':3.54,'landship':3.56,'medium':3.55,'battleship':3.64,'rifleman':2.64,'missile':5.0,'sam':3.6,'mlrs':4.7,'submarine':4.1,'fortification':3.4,'convoy':3.1,'smoke':3.5}.get(key,3)
    cam.location=({'fighter':(4.2,-6.8,11.0),'glide':(5,-9,10),'airforce':(-4.2,-6.8,8.0),'biplane':(6,-8,5.3),'propeller':(5,-7,8),'rifleman':(4,-10,2.1),'landship':(6,-10,4.2),'helicopter':(5,-9,4.2),'drone':(-6,-8,6.7),'naval':(5,-10,5.9),'infantry':(4.0,-10,2.1),'base':(5,-9,6.1),'smoke':(5.6,-9,3.2)}.get(key,(5.6,-9,5.2)))
    cam.rotation_euler=(-Vector(cam.location)).to_track_quat('-Z','Y').to_euler()
    sc.camera=cam
    for pos,w,s,col in [((-3,-4,6),520,4,(1,.97,.92)),((3,1,4),720,3,(.8,.93,1)),((5,-3,-1),140,2,(1,.86,.75))]:
        l=bpy.data.lights.new('Softbox','AREA')
        l.energy=w
        l.shape='RECTANGLE'
        l.size=s
        l.size_y=.5*s
        l.color=col
        a=bpy.data.objects.new('Softbox',l)
        sc.collection.objects.link(a)
        a.location=pos
        a.rotation_euler=(-Vector(pos)).to_track_quat('-Z','Y').to_euler()
    if high_contrast:
        white=satin('eff8ff',rough=.27,glow=.18)
        silver=satin('a5bacd',.38,.27,.18)
        steel=satin('61748f',.42,.27,.18)
        iron=satin('354660',.46,.27,.18)
        black=satin('152232',.14,.36,.18)
        sky=satin('63ceff',.26,.16,.18)
        navy=satin('11428a',.51,.19,.18)
        azure=satin('186ceb',.18,.27,.18)
        ice=satin('26e0ff',.14,.19,.53)
        gold=satin('ffa717',.27,.27,.18)
        orange=satin('ff561c',.16,.27,.18)
        red=satin('de2636',.18,.27,.18)
    else:
        white=satin('c4c2b8')
        silver=satin('8d918e',.38)
        steel=satin('5a615e',.42)
        iron=satin('3a3f3d',.46)
        black=satin('1f2221',.14)
        coal=satin('2d312f',.18)
        sky=satin('6c848d',.26)
        navy=satin('3f4b55',.51)
        azure=satin('4e6373',.18)
        teal=satin('577872',.28)
        ice=satin('9fb7b6',.14,glow=.9)
        glow=satin('c4652c',.22,glow=.9)
        gold=satin('a3864a',.27)
        orange=satin('a15a36',.16)
        red=satin('8b3b33',.18)
        sun=satin('d4b46e',.04,glow=.9)
        sage=satin('7b8059',.16)
        olive=satin('5a6140',.23)
        moss=satin('3b4231',.18)
        sand=satin('a69871',.14)
        xtra=satin('4b3d31',.11)
    motions=[]
    whole=group('Display motion')

def add(obj,parent):
    sc.collection.objects.link(obj)
    obj.parent=parent
    return obj

def group(name,pos=near,parent=None):
    e=add(bpy.data.objects.new(name,None),parent)
    e.location=pos
    return e

def part(bm,m,p,r,parent,name):
    me=bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    me.update()
    me.materials.append(m)
    o=add(bpy.data.objects.new(name,me),parent or whole)
    o.location=p
    o.rotation_euler=r
    return o

def bevel(bm,r,segments=None):
    if segments is None:segments=3 if high_contrast else 2
    if not high_contrast:r*=.4
    if r:
        bmesh.ops.bevel(bm,geom=list(bm.edges),offset=r,segments=segments,affect='EDGES',clamp_overlap=True)
        for f in bm.faces:
            f.smooth=f.calc_area()<r*1.1
    return bm

def box(p,d,m,r=.028,rot=near,parent=None):
    bm=bmesh.new()
    bmesh.ops.create_cube(bm,size=1)
    bmesh.ops.scale(bm,vec=d,verts=list(bm.verts))
    return part(bevel(bm,min(r,min(d)*.48)),m,p,rot,parent,'Panel')

def ball(p,d,m,parent=None,rot=near,n=14):
    bm=bmesh.new()
    bmesh.ops.create_uvsphere(bm,u_segments=n,v_segments=max(6,n//2),radius=1)
    bmesh.ops.scale(bm,vec=d,verts=list(bm.verts))
    for f in bm.faces:f.smooth=True
    return part(bm,m,p,rot,parent,'Dome')

def tube(a,b,r,m,parent=None,top=None,n=14):
    bm=bmesh.new()
    d=Vector(b)-Vector(a)
    bmesh.ops.create_cone(bm,cap_ends=True,cap_tris=False,segments=n,radius1=r,radius2=r if top is None else top,depth=d.length)
    for f in bm.faces:f.smooth=len(f.verts)==4
    return part(bm,m,(Vector(a)+Vector(b))*.5,d.to_track_quat('Z','Y').to_euler(),parent,'Tube')

def torus(p,r,w,m,parent=None,rot=near,n=28):
    bm=bmesh.new()
    vs=[[bm.verts.new(((r+w*cos(j*tau/8))*cos(i*tau/n),(r+w*cos(j*tau/8))*sin(i*tau/n),w*sin(j*tau/8))) for j in range(8)] for i in range(n)]
    for i in range(n):
        for j in range(8):
            bm.faces.new([vs[i-1][j-1],vs[i][j-1],vs[i][j],vs[i-1][j]]).smooth=True
    return part(bm,m,p,rot,parent,'Rim')

def prism(outline,z0,z1,m,r=.015,parent=None,rot=near,pos=near):
    bm=bmesh.new()
    bot=[bm.verts.new((x,y,z0)) for x,y in outline]
    top=[bm.verts.new((x,y,z1)) for x,y in outline]
    bm.faces.new(bot[::-1])
    bm.faces.new(top)
    for i in range(len(top)):
        bm.faces.new((bot[i-1],bot[i],top[i],top[i-1]))
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    return part(bevel(bm,r,2),m,pos,rot,parent,'Hull')

def animate(obj,fn): motions.append((obj,fn));return obj

def run(name):
    studio(name)
    globals()[name]()
    # Bake matching actions for sprite playback and the binary glTF.
    for i in range(37):
        sc.frame_set(i+1)
        for obj,fun in motions:
            fun(obj,tau*i/36)
            for path in ('location','scale','rotation_euler'):
                obj.keyframe_insert(data_path=path,frame=i+1,group='Movement')
    sc.frame_set(1)
    # Merge per rigid part, retaining the animation hierarchy, to limit GPU draw calls.
    for par in [o for o in sc.objects if o.type=='EMPTY']:
        meshes=[o for o in par.children if o.type=='MESH' and not o.animation_data]
        if len(meshes)>1:
            bpy.ops.object.select_all(action='DESELECT')
            for o in meshes:o.select_set(True)
            bpy.context.view_layer.objects.active=meshes[0]
            bpy.ops.object.join()
    target=root/'public'/'models'/f'{name}.glb'
    bpy.ops.export_scene.gltf(filepath=str(target),export_format='GLB',export_cameras=False,export_lights=False,export_yup=True,export_animations=True,export_animation_mode='SCENE',export_frame_range=True,export_force_sampling=True,export_extras=False)
    direct=root/'work'/'frames'/name
    direct.mkdir(parents=True,exist_ok=True)
    for i in range(frames):
        sc.frame_set(i+1)
        sc.render.filepath=str(direct/('%02d.png'%i))
        bpy.ops.render.render(write_still=True)
    print('Finished LiveWar',name,flush=True)

for module in ['aircraft','ground','naval','effects','archive','reports']:
    exec((root/'art'/(module+'.py')).read_text(),globals())
for key in names:
    run(key)

