"""Small, original painted backdrop for the 2D title screen only."""
from PIL import Image, ImageDraw
import numpy as np
rng=np.random.default_rng(2512)
w,h=1920,1080
x=np.arange(w)
y=np.arange(h)[:,None]
def blend(a,b,p):
    return np.array(a)+(np.array(b)-a)*np.clip(p,0,1)[...,None]
glow=np.exp(-((x-w/2)/1024)**2-((y-739)/357)**2)
sky=blend([3,8,19],[44,79,124],glow)
for i in range(4):
    rough=sum(np.interp(x,np.arange(0,w+k,k),rng.normal(size=len(np.arange(0,w+k,k))))*(k**.76) for k in [2,5,11,24,58,145])
    ridge=np.int32(572+44*i+rough*.82+86*np.exp(-((x-w/2)/349)**2))
    ridge=np.minimum(768,ridge)
    # Thin patches of moonlight on the crests.
    line=y-ridge
    slope=np.gradient(ridge.astype(float))
    shade=np.maximum(0,np.tanh(slope[(x+y//3-ridge//3)%w]*.58))
    albedo=(.12+shade)*np.exp(-np.maximum(line,0)/32)*rng.uniform(.3,1,size=(h,w))
    rock=blend([5,14,29],[49,79,110],albedo+(.46-i*.14))
    sky=np.where((line>0)[...,None],rock,sky)
sky=blend(sky,[48,75,102],np.exp(-((y-768)/38)**2)*.5)
water=sky[(1538-y+rng.normal(size=(h,1))*4).clip(0,h-1).astype(int),x]
sky=np.where((y>769)[...,None],blend(water,[3,8,17],(y-769)/182+.29),sky)
img=Image.fromarray(np.uint8(sky))
draw=ImageDraw.Draw(img)
for j in range(1400):
    px,py=rng.integers([0,0],[w,631])
    c=int(rng.uniform(26,126))
    draw.point((px,py),(c,c+9,c+24))
img.save('public/horizon.webp',quality=78,method=6)
