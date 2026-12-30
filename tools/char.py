# Fret: the character, sculpted from distance fields so every part is one smooth handmade form
from lib import *
from skimage.measure import marching_cubes
from scipy.ndimage import gaussian_filter as GF, map_coordinates as mc
rng=np.random.default_rng(4); NZ=[GF(rng.normal(size=(40,)*3),1.1,mode='wrap') for _ in range(3)]; NZ=[n/n.std() for n in NZ]
def nz(p,f,k=0): return mc(NZ[k],np.stack([p[...,0],p[...,1],p[...,2]])*f+11*k,order=1,mode='grid-wrap')
V=lambda *a:np.array(a,float)
def cap(p,a,b,ra,rb,s=(1,1,1)):
    a,b=V(*a),V(*b); d=b-a; h=np.clip(((p-a)@d)/(d@d),0,1); q=(p-a-h[...,None]*d)*V(*s); return np.linalg.norm(q,axis=-1)-(ra+(rb-ra)*h)
def ell(p,c,r): r=V(*r); q=(p-V(*c))/r; k=np.linalg.norm(q,axis=-1); return (k-1)*r.min()
def su(a,b,k=.08): h=np.clip(.5+.5*(b-a)/k,0,1); return b+(a-b)*h-k*h*(1-h)
def box(p,c,h,r): q=np.abs(p-V(*c))-V(*h)+r; return np.linalg.norm(np.maximum(q,0),axis=-1)+np.minimum(q.max(-1),0)-r
def sculpt(name,f,lo,hi,step,m,colf=None):
    ax=[np.arange(l,h+step,step) for l,h in zip(lo,hi)]; P=np.stack(np.meshgrid(*ax,indexing='ij'),-1)
    F=f(P); v,t,_,_=marching_cubes(F.astype(np.float32),0,spacing=(step,)*3); v=v+V(*lo)
    me=bpy.data.meshes.new(name); me.from_pydata(v.tolist(),[],t[:,::-1].tolist()); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    if colf is not None:
        c=np.concatenate([colf(v),np.ones((len(v),1))],1).astype(np.float32); at=me.color_attributes.new('Col','FLOAT_COLOR','POINT'); at.data.foreach_set('color',c.ravel())
        n=m.node_tree; a=n.nodes.new('ShaderNodeAttribute'); a.attribute_name='Col'; n.links.new(a.outputs['Color'],n.nodes['Principled BSDF'].inputs['Base Color'])
    o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); me.materials.append(m); return o
def weave(m,s=90,st=.25):
    n=m.node_tree; no=n.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=s; no.inputs['Detail'].default_value=6; tc=n.nodes.new('ShaderNodeTexCoord'); n.links.new(tc.outputs['Object'],no.inputs['Vector']); b=n.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value=st; b.inputs['Distance'].default_value=.01; n.links.new(no.outputs['Fac'],b.inputs['Height']); n.links.new(b.outputs[0],n.nodes['Principled BSDF'].inputs['Normal']); return m
# arms: right of picture reaches out ("c'mon"), the other hangs with a too-long sleeve
SL,EL,HL=(.40,.0,1.98),(.84,-.10,1.78),(1.12,-.42,2.16)
SR,ER,HR=(-.40,.0,1.98),(-.62,.06,1.52),(-.60,-.10,1.13)
HC=(.05,-.05,2.70)
def build(step=.014):
    sk=mat('skin',(.42,.205,.115),.62); b=sk.node_tree.nodes['Principled BSDF']; b.inputs['Subsurface Weight'].default_value=.12; b.inputs['Subsurface Radius'].default_value=(.06,.02,.01)
    def skin(p):
        d=ell(p,HC,(.43,.40,.45)); d=su(d,ell(p,(.03,-.18,2.52),(.30,.25,.24)),.12); d=su(d,ell(p,(.075,-.455,2.62),(.055,.06,.05)),.05); d=su(d,cap(p,(0,.02,2.02),(.03,0,2.4),.13,.125),.06)
        d=np.minimum(d,ell(p,(0,-.02,1.92),(.33,.17,.22)))
        for c,dirs in ((HL,[(.10,-.10,.10),(.03,-.14,.15),(-.04,-.13,.16),(-.10,-.09,.12),(-.11,-.01,.0)]),(HR,[(.05,-.05,-.16),(.0,-.07,-.17),(-.05,-.05,-.16),(-.08,-.01,-.13),(.08,-.08,-.06)])):
            h=ell(p,c,(.115,.095,.115))
            for e in dirs: h=su(h,cap(p,c,V(*c)+V(*e)*1.45,.045,.036),.035)
            d=np.minimum(d,h)
        d=np.minimum(d,cap(p,EL,HL,.075,.065)); return d
    sculpt('skin',skin,(-.85,-.8,.8),(1.45,.55,3.3),step,sk)
    # hair: a huge lopsided piece of night sky with gold stars in it
    hm=mat('hair',(.006,.005,.018),.55)
    def hair(p):
        d=ell(p,(.05,.10,2.86),(.52,.46,.42))
        for c,r in (((-.42,.10,2.86),.34),((-.62,.12,2.52),.27),((.42,.14,2.95),.33),((.08,.08,3.24),.36),((.52,.16,2.58),.24),((-.28,.06,3.16),.34),((.74,.12,3.02),.20),((-.74,.10,2.22),.17),((.40,.05,3.28),.22),((.0,.30,2.5),.36)): d=su(d,np.linalg.norm(p-V(*c),axis=-1)-r,.10)
        n=nz(p,9)*.034+nz(p,19,1)*.022; w=.030*np.sin(26*p[...,2]+9*nz(p,3,2)+10*p[...,0]); d=d-n-w
        fr=ell(p,(.09,-.50,2.60),(.36,.42,.36)); d=np.maximum(d,-fr)
        for a,b_,r in (((-.22,-.36,3.02),(-.33,-.43,2.78),.075),((.02,-.40,3.05),(-.08,-.48,2.88),.085),((.28,-.36,3.02),(.40,-.42,2.80),.07)): d=su(d,cap(p,a,b_,r,.03)-.012*np.sin(40*p[...,2]+20*p[...,0]),.05)
        return d
    h=sculpt('hair',hair,(-1.15,-.75,1.9),(1.2,.9,3.8),step,hm)
    vs=np.array([v.co[:] for v in h.data.vertices]); ns=np.array([v.normal[:] for v in h.data.vertices]); g=mat('star',(1,.66,.24),.3,0,5)
    for i in rng.choice(len(vs),110,replace=False):
        r=.006+.012*rng.random()**4; bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=r,location=vs[i]+ns[i]*.003); bpy.context.object.data.materials.append(g)
    tk=weave(mat('tank',(.86,.80,.68),.9),140,.2); sculpt('tank',lambda p:np.maximum(ell(p,(0,0,1.52),(.36,.225,.66))-.01*nz(p,5),-ell(p,(.02,-.12,2.10),(.21,.32,.24))),(-.5,-.4,.8),(.5,.4,2.2),step,tk)
    # oversized open shirt, full sleeves
    def fold(p): return .020*nz(p,3.2)+.012*np.sin(15*p[...,2]+7*p[...,0]+3*nz(p,2,1))
    def shirt(p):
        q=p*V(1,1.5,1); out=np.maximum(cap(q,(0,.03,1.15),(0,.03,1.92),.60,.44)-fold(p),.80+.05*np.sin(5*p[...,0]+1)-p[...,2]); out=su(out,cap(p,(-.36,.02,2.0),(.36,.02,2.0),.155,.155),.10); d=np.maximum(out,-(out+.055))
        op=np.abs(p[...,0]-.03-.05*np.sin(4*p[...,2]))-(.14+.13*np.clip(2.05-p[...,2],0,1.4)); d=np.maximum(d,-np.maximum(op,p[...,1]+.02)); d=np.maximum(d,-ell(p,(.02,-.10,2.18),(.20,.30,.22)))
        arm=su(cap(p,SL,EL,.20,.215),cap(p,EL,V(*EL)+(V(*HL)-V(*EL))*.42,.215,.235),.08)-fold(p)*1.2; cut=(p-(V(*EL)+(V(*HL)-V(*EL))*.52))@((V(*HL)-V(*EL))/np.linalg.norm(V(*HL)-V(*EL))); arm=np.maximum(arm,cut); arm=np.maximum(arm,-np.maximum(cap(p,EL,HL,.175,.19),-.25-cut))
        ar2=su(cap(p,SR,ER,.20,.215),cap(p,ER,V(*HR)+V(0,0,.12),.215,.205),.08)-fold(p)*1.2; ar2=np.maximum(ar2,1.17-p[...,2]); ar2=np.maximum(ar2,-np.maximum(cap(p,ER,HR,.165,.16),p[...,2]-1.42))
        return np.minimum(su(d,arm,.05),su(d,ar2,.05))
    def plaid(v):
        # each panel carries the checks at its own offset, so they never quite line up
        x,y,z=v.T; pan=np.where(x>.52,2,np.where(x<-.50,1,0)); ang=np.arctan2(x,-y); u=np.where(pan==0,ang*.42,x*.8+y*.7); w=z+pan*.055+(x>0)*.03; 
        P1=.23; a=(u/P1)%1; b=(w/P1)%1; A=(a<.5)*1.; B=(b<.5)*1.; c0=V(.20,.012,.035); c1=V(.055,.012,.085); base=c0*(1-.5*(A+B))[:,None]+c1*(.5*(A+B))[:,None]; base=np.where(((A*B)>0)[:,None],V(.03,.012,.075),base)
        ln=(np.abs(a-.25)<.035)|(np.abs(b-.25)<.035); ln2=(np.abs(a-.75)<.028)|(np.abs(b-.75)<.028); base=np.where(ln[:,None],V(.85,.46,.11),base); return np.where(ln2[:,None],V(.72,.62,.50),base)
    sculpt('shirt',shirt,(-1.0,-.75,.6),(1.4,.6,2.4),step*.85,weave(mat('shirt',(.5,.05,.05),.92),110,.3),plaid)
    dn=weave(mat('denim',(.028,.05,.125),.88),160,.45)
    def jeans(p):
        f=.016*nz(p,3.5,1)+.013*np.sin(24*p[...,2]+5*p[...,0])*np.clip(1-p[...,2]/.55,0,1); hip=ell(p,(0,.02,1.12),(.36,.24,.25)); l=cap(p,(.18,.02,1.08),(.30,-.05,.16),.215,.30,(1,1.12,1)); r=cap(p,(-.18,.02,1.08),(-.27,.10,.16),.215,.30,(1,1.12,1)); d=su(su(hip,l,.08),r,.08)-f; return np.maximum(d,.085-p[...,2])
    sculpt('jeans',jeans,(-.75,-.5,0),(.75,.55,1.4),step,dn)
    sh=mat('shoe',(.84,.78,.66),.6); sculpt('shoes',lambda p:np.maximum(np.minimum(ell(p,(.33,-.22,.10),(.17,.33,.15)),ell(p,(-.29,-.07,.10),(.17,.33,.15))),-p[...,2]+.0),(-.6,-.65,-.03),(.6,.4,.35),step,sh)
    # face, drawn in ink and a little uneven on purpose
    ink=mat('ink',(.010,.006,.012),.35); wh=mat('wh',(.95,.92,.85),.4); 
    def blob(c,r,m,rot=(0,0,0)):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,radius=1,location=c,rotation=rot); o=bpy.context.object; o.scale=r; o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o
    blob((-.115,-.435,2.71),(.050,.022,.074),ink); blob((.235,-.405,2.72),(.057,.024,.086),ink,(0,0,.35)); blob((-.098,-.457,2.742),(.016,.008,.02),wh); blob((.258,-.427,2.758),(.018,.008,.023),wh)
    tube('b1',[(-.20,-.405,2.835),(-.14,-.437,2.872),(-.05,-.445,2.862)],.018,ink); tube('b2',[(.15,-.435,2.885),(.24,-.412,2.93),(.34,-.345,2.905)],.020,ink)
    t=np.linspace(0,1,24); mx=-.10+.36*t; lowr=2.475-.105*np.sin(np.pi*t**.85)+.045*t; upr=2.475-.012*np.sin(np.pi*t)+.045*t
    from mathutils.bvhtree import BVHTree
    bv=BVHTree.FromObject(bpy.data.objects['skin'],bpy.context.evaluated_depsgraph_get())
    def on(x,z,o=.004):
        hit=bv.ray_cast(Vector((x,-2,z)),Vector((0,1,0))); return (x,(hit[0].y if hit[0] else -.4)-o,z)
    def sheet(n,up,lo_,m,o):
        k=8; vs=[on(mx[i],up[i]+(lo_[i]-up[i])*j/k,o) for i in range(24) for j in range(k+1)]; f=[(i*(k+1)+j,(i+1)*(k+1)+j,(i+1)*(k+1)+j+1,i*(k+1)+j+1) for i in range(23) for j in range(k)]
        me=bpy.data.meshes.new(n); me.from_pydata(vs,[],f); ob=bpy.data.objects.new(n,me); bpy.context.collection.objects.link(ob); me.materials.append(m)
    sheet('mouth',upr,lowr,mat('mo',(.10,.008,.015),.5),.004); sheet('teeth',upr,upr+(lowr-upr)*.33,wh,.008); tube('lip',[on(a,b,.004) for a,b in zip(mx,upr)],.010,ink)
    for x,z in ((-.03,2.63),(.02,2.605),(.17,2.60),(.22,2.63),(.28,2.61)): blob(on(x,z,0),(.009,.004,.009),mat('fk',(.95,.55,.18),.4,0,.6))   # freckles as a small constellation
    # guitar pick on a string round the neck
    tube('cord',[(-.13,-.16,2.05),(-.05,-.215,1.86),(.02,-.245,1.74),(.08,-.215,1.88),(.14,-.15,2.05)],.007,ink); pk=blob((.02,-.262,1.68),(.062,.012,.07),mat('pick',(.95,.52,.10),.25,0,.25))
    # lankier body, so it reads as a young adult and not a toddler
    fz=lambda z:np.where(z<2.05,z*1.27,z+2.05*.27)
    for o in bpy.context.collection.objects:
        if o.type=='CURVE':
            for sp in o.data.splines:
                for pt in sp.points: pt.co.z=float(fz(pt.co.z))
        elif o.type=='MESH':
            if o.location.length>0: o.location.z=float(fz(o.location.z))
            else:
                n=len(o.data.vertices); c=np.empty(n*3,np.float32); o.data.vertices.foreach_get('co',c); c=c.reshape(-1,3); c[:,2]=fz(c[:,2]); o.data.vertices.foreach_set('co',c.ravel()); o.data.update()
if __name__=='__main__':
    q=sys.argv[1]=='f'; s=reset(1500 if q else 900,1100 if q else 660,64 if q else 24,.1)
    build(.0155 if q else .022)
    objs=[o for o in bpy.context.collection.objects]; src=bpy.data.collections.new('fret'); 
    for o in objs: bpy.context.collection.objects.unlink(o); src.objects.link(o)
    for x,r in ((-1.75,0),(.65,-52),(2.75,168)):
        e=bpy.data.objects.new('i',None); e.instance_type='COLLECTION'; e.instance_collection=src; e.location=(x,0,0); e.rotation_euler=(0,0,math.radians(r)); bpy.context.collection.objects.link(e)
    fl=mat('floor',(.030,.018,.055),.45); grid('f',*np.meshgrid([-40,40],[-20,40]),np.zeros((2,2)),fl,smooth=False)
    w=s.world.node_tree.nodes['Background']; w.inputs[0].default_value=(.045,.03,.11,1); w.inputs[1].default_value=.7
    light('AREA',(-4,-5,6),(0,0,1.6),420,(1,.82,.60),2.5); light('AREA',(5,3,4),(.6,0,1.8),520,(.62,.22,1),2); light('AREA',(-5,4,3),(0,0,2),300,(.12,.30,1),2)
    cam((.5,-13,2.5),(.5,0,2.02),58); render(sys.argv[2])
