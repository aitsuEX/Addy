import bpy, numpy as np, math, sys, random
from mathutils import Vector, noise
def reset(w=1600,h=900,samples=64,exposure=0):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='CPU'
    s.cycles.samples=samples; s.cycles.use_denoising=True; s.cycles.use_adaptive_sampling=True
    s.render.resolution_x=w; s.render.resolution_y=h; s.view_settings.exposure=exposure
    try: s.view_settings.look='AgX - Medium High Contrast'
    except Exception as e: print(e)
    s.world=bpy.data.worlds.new('w'); s.world.use_nodes=True
    return s
def mat(name,col,rough=.8,metal=0,emit=0,spec=.5):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    b.inputs['Specular IOR Level'].default_value=spec
    if emit: b.inputs['Emission Color'].default_value=(*col,1); b.inputs['Emission Strength'].default_value=emit
    return m
def grid(name,X,Y,Z,m,keep=None,smooth=True):
    ny,nx=X.shape; v=np.stack([X,Y,Z],-1).reshape(-1,3)
    i=np.arange(ny*nx).reshape(ny,nx); f=np.stack([i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]],-1)
    f=f[keep] if keep is not None else f.reshape(-1,4)
    me=bpy.data.meshes.new(name); me.from_pydata(v.tolist(),[],f.tolist()); 
    if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); me.materials.append(m); return o
def tube(name,pts,r,m):
    c=bpy.data.curves.new(name,'CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=4
    s=c.splines.new('POLY'); s.points.add(len(pts)-1)
    for p,q in zip(s.points,pts): p.co=(*q,1)
    o=bpy.data.objects.new(name,c); bpy.context.collection.objects.link(o); c.materials.append(m); return o
def cam(loc,look,lens=35):
    c=bpy.data.cameras.new('c'); c.lens=lens; c.clip_end=5000; o=bpy.data.objects.new('c',c); o.location=loc
    o.rotation_euler=(Vector(look)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); bpy.context.collection.objects.link(o); bpy.context.scene.camera=o; return o
def light(kind,loc,look,energy,col=(1,1,1),size=1,spot=.6):
    l=bpy.data.lights.new('l',kind); l.energy=energy; l.color=col
    if kind=='AREA': l.size=size
    elif kind=='SUN': l.angle=size
    else: l.shadow_soft_size=size
    if kind=='SPOT': l.spot_size=spot; l.spot_blend=.3
    o=bpy.data.objects.new('l',l); o.location=loc; o.rotation_euler=(Vector(look)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); bpy.context.collection.objects.link(o); return o
def person(loc,h=1.0,rot=0,shirt=(.45,.03,.03),trou=(.03,.03,.04)):
    root=bpy.data.objects.new('p',None); bpy.context.collection.objects.link(root)
    M=[mat('sk',(.35,.17,.1)),mat('hair',(.012,.008,.007),.5),mat('tr',trou),mat('sh',shirt)]
    n=M[3].node_tree; ch=n.nodes.new('ShaderNodeTexChecker'); ch.inputs['Scale'].default_value=14; ch.inputs['Color1'].default_value=(*shirt,1); ch.inputs['Color2'].default_value=(.8,.68,.5,1)
    tc=n.nodes.new('ShaderNodeTexCoord'); n.links.new(tc.outputs['Object'],ch.inputs['Vector']); n.links.new(ch.outputs['Color'],n.nodes['Principled BSDF'].inputs['Base Color'])
    def cone(r1,r2,d,l,m,rx=0,ry=0,sy=1):
        bpy.ops.mesh.primitive_cone_add(vertices=24,radius1=r1,radius2=r2,depth=d,location=l,rotation=(rx,ry,0)); o=bpy.context.object; o.scale=(1,sy,1); o.data.materials.append(m); o.parent=root
        b=o.modifiers.new('b','BEVEL'); b.width=.02; b.segments=3; bpy.ops.object.shade_smooth(); return o
    cone(.12,.075,.47,(-.09,0,.235),M[2],0,.05); cone(.12,.075,.47,(.1,.03,.235),M[2],0,-.06)
    cone(.19,.13,.38,(0,0,.62),M[3],0,0,.7)
    cone(.075,.055,.36,(-.19,0,.6),M[3],0,.28); cone(.075,.055,.36,(.2,.02,.6),M[3],-.1,-.3)
    cone(.035,.035,.1,(0,0,.83),M[0])
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.075,location=(0,0,.9)); o=bpy.context.object; o.data.materials.append(M[0]); o.parent=root
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5,radius=.115,location=(.012,-.03,.915)); o=bpy.context.object
    for v in o.data.vertices: v.co*=1+.35*noise.noise(v.co*14)+.2*noise.noise(v.co*40)
    o.scale=(1.1,1,1.05); o.data.materials.append(M[1]); o.parent=root
    root.location=loc; root.scale=(h,h,h); root.rotation_euler=(0,0,rot); return root
def render(path): 
    bpy.context.scene.render.filepath=path; bpy.ops.render.render(write_still=True)
