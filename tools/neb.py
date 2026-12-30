import numpy as np,sys
from scipy.ndimage import map_coordinates as mc, gaussian_filter as G
rng=np.random.default_rng(11); H=1200;Wd=2400
la=np.linspace(np.pi/2,-np.pi/2,H)[:,None]; lo=np.linspace(-np.pi,np.pi,Wd)[None]
P=np.stack(np.broadcast_arrays(np.cos(la)*np.sin(lo),np.cos(la)*np.cos(lo),np.sin(la)),0)
g=[G(rng.normal(size=(48,)*3),.7,mode='wrap') for _ in range(6)]; g=[x/x.std() for x in g]
def fbm(p,k,o=6,f=2.2,ridge=False):
    t=0;a=1;s=0
    for i in range(o):
        n=mc(g[(k+i)%6],p*f+7.3*i+3*k,order=1,mode='grid-wrap'); n=(1-np.abs(n))*1.0 if ridge else n
        t=t+a*n; s+=a; a*=.55; f*=2.05
    return t/s
w=np.stack([fbm(P,k,4,1.6) for k in(0,1,2)]); Q=P+.26*w
band=np.exp(-((P@np.array([0]) if False else (P[0]*.42+P[2]*.86-P[1]*.12-.16))/.62)**2)   # diagonal galactic band
d1=np.clip(.78+.8*fbm(Q,1,7,3.6),0,2); d2=np.clip(.50+.95*fbm(Q,3,7,5.0),0,2); fil=np.clip(fbm(Q,4,7,4.2,True)-.05,0,1)**2.0; dust=np.clip(fbm(Q,5,8,4.0)*1.5+.02,0,1.4)
hot=np.clip(fbm(Q,2,6,3.0)-.22,0,2)
pals={ # deep sky, cloud 1, cloud 2, filament, hot core
 'carina':((.004,.012,.035),(.02,.16,.30),(.62,.20,.07),(1.0,.62,.30),(.95,.80,.62)),
 'orion':((.010,.004,.030),(.13,.035,.34),(.72,.05,.26),(1.0,.42,.55),(.50,.72,1.0)),
 'andromeda':((.004,.008,.028),(.03,.11,.46),(.52,.05,.40),(.08,.66,.70),(1.0,.66,.30))}
col=pals[sys.argv[1]]; c=[np.array(x) for x in col]; X=lambda a:a[...,None]
E=c[0]*1.2+X(band*d1*.75)*c[1]+X(band**1.4*d2*.85)*c[2]+X(band*fil*d2*.65)*c[3]+X(band**2*hot**2*.9)*c[4]
E*=X(np.exp(-2.6*dust*band)) ; l=E.max(-1,keepdims=True); E=E*(l/.30)**.95*1.0; E=np.minimum(E,1.6); print(E.mean(),E.max())
np.save(sys.argv[1]+'.neb.npy',E.astype(np.float32))
k=26000; v=rng.normal(size=(k,3)); v/=np.linalg.norm(v,axis=1,keepdims=True); m=rng.pareto(1.35,k).clip(0,40)*.06
b=np.exp(-((v[:,0]*.42+v[:,2]*.86-v[:,1]*.12-.16)/.42)**2); m*=.35+1.1*b
i=((.5-np.arcsin(v[:,2])/np.pi)*(H-1)).astype(int); j=((.5+np.arctan2(v[:,0],v[:,1])/(2*np.pi))*(Wd-1)).astype(int)
tint=np.array([[1,.78,.55],[1,.95,.9],[.62,.78,1]])[rng.integers(0,3,k)]
S=np.zeros_like(E); np.add.at(S,(i,j),tint*m[:,None]); S=np.stack([G(S[...,q],.42) for q in range(3)],-1)*3
np.save(sys.argv[1]+'.sky.npy',(E+S*X(np.exp(-1.2*dust*band))).astype(np.float32)); np.save(sys.argv[1]+'.soft.npy',np.stack([G(E[...,q],9,mode=('nearest','wrap')) for q in range(3)],-1).astype(np.float32))
