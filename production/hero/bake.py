"""Bake tangent normals and a packed surface response from CC0 scans."""
from pathlib import Path
import numpy as np
from PIL import Image

root = Path(__file__).resolve().parent
out = root.parents[1] / 'public' / 'detail'
out.mkdir(parents=True, exist_ok=True)
def source(name, size=2048):
    return np.asarray(Image.open(root / 'textures' / (name+'.jpg')).resize((size,size),Image.Resampling.LANCZOS),dtype=np.float32)

def save(name, pixels, quality=94):
    Image.fromarray(np.uint8(np.clip(pixels,0,255))).save(out/(name+'.webp'),quality=quality,method=5)

def normal(name,x,y):
    length = np.sqrt(x*x+y*y+1)
    save(name,127.5+127.5*np.stack([x/length,y/length,1/length],axis=2),97)

# Short fibres and seam-to-seam, longitudinal warp. Coarse wrinkles come from the cloth mesh.
u = np.arange(2048,dtype='f')[None,:]*np.pi/1024
v = u.T
weave = source('crepe_satinnor_gl')/127.5-1
normal('silk',weave[:,:,0]*.44+.034*np.sin(142*u+np.sin(51*v)),
       weave[:,:,1]*.52+.15*np.sin(222*v+.23*np.sin(33*u)))
rough = source('crepe_satinRough',1024)
sheen = source('crepe_satinanisotropy_strength',1024)
save('threads',np.stack([sheen,rough*1.35+40,rough],axis=2))
raw = source('Paper006_2K-JPG_NormalGL')/127.5-1
height = source('Paper006_2K-JPG_Displacement')/255
dy,dx = np.gradient(height)
normal('paper',raw[:,:,0]*2.4-dx*5,raw[:,:,1]*2.4+dy*5)
save('grain',source('Paper006_2K-JPG_Roughness',1024)*1.44+29)
save('pine',source('pine_barkDiffuse',1024),93)
save('pine-normal',source('pine_barknor_gl'),96)
save('pine-height',source('pine_barkDisplacement',1024),94)
