import numpy as np, os
from PIL import Image
from scipy.ndimage import gaussian_filter as G
O='bake'; os.makedirs(O,exist_ok=True); rng=np.random.default_rng(3)
def tex(a,b,s): t=G(rng.normal(size=s),(a,b),mode='wrap'); return t/t.std()
u8=lambda t:(np.clip(t/6+.5,0,1)*255).astype('uint8')     # +-3 sigma
n1,n2=tex(1.4,40,(256,2048)),tex(.6,14,(256,2048))
w1,w2,bl=tex(.8,30,(1024,1024)),tex(5,80,(1024,1024)),tex(18,18,(1024,1024))
Image.fromarray(np.stack([u8(n1),u8(n2),0*u8(n1)],-1)).save(O+'/disc.webp',quality=86)
Image.fromarray(np.stack([u8(w1),u8(w2),u8(bl)],-1).transpose(1,0,2)).save(O+'/wood.webp',quality=82)   # grain runs along v
E=np.load('andromeda.neb.npy'); print(E.shape,E.max())
im=Image.fromarray((np.sqrt(np.clip(E/1.6,0,1))*255).astype('uint8')); im.resize((2048,1024),3).save(O+'/sky.webp',quality=84); im.resize((256,128),3).save(O+'/sky-soft.webp',quality=90)
os.system('ls -la '+O)
