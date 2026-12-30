# builds the sculpted character, reduces it for the web, gives it a small skeleton and exports a GLB
from char import *
reset(100,100,1); build(.0185)
C=bpy.context; col=C.collection; fzz=lambda z: z*1.27 if z<2.05 else z+2.05*.27
def sel(os):
    bpy.ops.object.select_all(action='DESELECT'); 
    for o in os: o.select_set(True)
    C.view_layer.objects.active=os[0]
def join(name,os):
    sel(os); bpy.ops.object.convert(target='MESH'); os=[o for o in C.selected_objects]; C.view_layer.objects.active=os[0]
    if len(os)>1: bpy.ops.object.join()
    o=C.view_layer.objects.active; bpy.ops.object.transform_apply(location=True,rotation=True,scale=True); o.name=name; return o
mt=lambda n:[o for o in list(col.objects) if o.type in('MESH','CURVE') and o.data.materials and o.data.materials[0] and o.data.materials[0].name.split('.')[0]==n]
big={n:bpy.data.objects[n] for n in('skin','hair','tank','shirt','jeans','shoes')}
for n,t in dict(skin=7000,hair=13000,tank=900,shirt=10000,jeans=2600,shoes=1400).items():
    o=big[n]; m=o.modifiers.new('d','DECIMATE'); m.ratio=min(1,t/len(o.data.polygons)); sel([o]); bpy.ops.object.modifier_apply(modifier='d'); print(n,len(o.data.polygons))
stars=join('stars',mt('star'))
def pick(x,z,os): return [o for o in os if abs(o.location.x-x)<.06 and abs(o.location.z-z)<.12]
ink=[o for o in mt('ink') if o.type=='MESH']; wh=[o for o in mt('wh') if o.type=='MESH' and o.name!='teeth']
eL=pick(-.115,fzz(2.71),ink)+pick(-.098,fzz(2.74),wh); eR=pick(.235,fzz(2.72),ink)+pick(.258,fzz(2.758),wh); print('eyes',len(eL),len(eR)); eyes=[join('eyeL',eL),join('eyeR',eR)]
brow=join('brows',[bpy.data.objects['b1'],bpy.data.objects['b2']]); mouth=join('mouth',[bpy.data.objects['mouth'],bpy.data.objects['teeth'],bpy.data.objects['lip']])
fk=join('freckles',mt('fk')); pend=join('pendant',[bpy.data.objects['cord']]+mt('pick'))
def org(o,p): C.scene.cursor.location=p; sel([o]); bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
org(eyes[0],(-.115,-.435,fzz(2.71))); org(eyes[1],(.235,-.405,fzz(2.72))); org(mouth,(.08,-.42,fzz(2.475)))
# plaid coordinates travel in the UVs, squeezed to 0..1
o=big['shirt']; me=o.data; v=np.array([p.co[:] for p in me.vertices]); x,y,z=v.T; z=np.where(z<2.05*1.27,z/1.27,z-2.05*.27)
pan=np.where(x>.52,2,np.where(x<-.50,1,0)); u=np.where(pan==0,np.arctan2(x,-y)*.42,x*.8+y*.7); w=z+pan*.055+(x>0)*.03
uv=me.uv_layers.new(name='UV'); li=np.array([l.vertex_index for l in me.loops]); uv.data.foreach_set('uv',np.stack([(u[li]+2)/4,w[li]/4],-1).ravel()); 
for a in list(me.color_attributes): me.color_attributes.remove(a)
# skeleton
arm=bpy.data.armatures.new('rig'); A=bpy.data.objects.new('rig',arm); col.objects.link(A); sel([A]); bpy.ops.object.mode_set(mode='EDIT')
SLw=(SL[0],SL[1],fzz(SL[2])); ELw=(EL[0],EL[1],fzz(EL[2])); HLw=(HL[0],HL[1],fzz(HL[2]))
def bone(n,h,t,p=None): b=arm.edit_bones.new(n); b.head=h; b.tail=t; b.parent=arm.edit_bones[p] if p else None
bone('hips',(0,0,1.35),(0,0,1.75)); bone('chest',(0,0,1.75),(0,0,2.6),'hips'); bone('head',(0,.02,2.72),(0,.02,3.4),'chest'); bone('upperArm',SLw,ELw,'chest'); bone('foreArm',ELw,HLw,'upperArm')
bpy.ops.object.mode_set(mode='OBJECT')
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def skin(o,kind):
    P=np.array([p.co[:] for p in o.data.vertices]); x,y,z=P.T; W={}
    hd=np.ones(len(P)) if kind=='head' else (ss(2.72,2.92,z)*(np.abs(x)<.6) if kind=='skin' else 0*x)
    ar=ss(.36,.60,x)*(z>1.75)*(1-hd) if kind in('skin','shirt') else 0*x
    d=V(*HLw)-V(*ELw); al=((P-V(*ELw))@d)/(d@d); fa=ss(-.18,.22,al)*ar; ua=ar-fa; body=1-hd-ar; ch=ss(1.35,2.0,z)*body
    for n,w in dict(head=hd,foreArm=fa,upperArm=ua,chest=ch,hips=body-ch).items():
        g=o.vertex_groups.new(name=n)
        for i in np.where(w>.002)[0]: g.add([int(i)],float(w[i]),'REPLACE')
    m=o.modifiers.new('a','ARMATURE'); m.object=A; o.parent=A
for n,k in dict(skin='skin',shirt='shirt',tank='body',jeans='body',shoes='body').items(): skin(big[n],k)
skin(pend,'body')
for o in [big['hair'],stars,*eyes,brow,mouth,fk]:
    mw=o.matrix_world.copy(); o.parent=A; o.parent_type='BONE'; o.parent_bone='head'; C.view_layer.update(); o.matrix_world=mw
for m in bpy.data.materials:   # procedural bumps do not export
    if m.use_nodes:
        b=m.node_tree.nodes.get('Principled BSDF')
        for k in('Normal','Base Color'):
            for l in list(b.inputs[k].links): m.node_tree.links.remove(l)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=sys.argv[1],export_format='GLB',export_yup=True,export_animations=False,export_apply=False,export_attributes=False)
import os; print('GLB',os.path.getsize(sys.argv[1]),[o.name for o in col.objects])
