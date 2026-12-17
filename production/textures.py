"""Deterministic botanical atlas, sky dome, bump and reflection maps. Run from repo root."""
from pathlib import Path
from math import sin, cos, pi
from random import Random
from PIL import Image, ImageDraw, ImageFilter
import numpy as np

out = Path('public')
rng = np.random.default_rng(2412)
r = Random(23)
u = r.uniform

def noise(w,h,x,y):
    # Tile the lattice before resampling to make the horizontal sky seam continuous.
    a = rng.standard_normal((y,x)).astype('f')
    im = Image.fromarray(np.tile(a,(3,3))).resize((w*3,h*3),Image.Resampling.BICUBIC)
    return np.asarray(im.crop((w,h,w*2,h*2)))

def sky():
    w,h = 4096,1024
    a = np.arange(w)*2*pi/w-pi
    b = (np.arange(h,0,-1).reshape(-1,1)/h-.12)*1.58
    mist = sum(noise(w,h,12*2**i,8*2**i)*.56**i for i in range(8))
    haze = np.exp(-np.maximum(b+.01,0)*5)
    glow = np.exp(-((a-.34)**2+(b-.33)**2)*7)
    band = np.exp(-((b-.62+.43*np.sin(2*a))**2)*47)
    def rgb(x):return np.array(x,dtype='f')
    light = (haze[...,None]*rgb([72,101,132])+rgb([5,12,30])+
             glow[...,None]*rgb([24,32,40])+
             ((band*.68+haze)*np.maximum(0,mist+.75))[...,None]*rgb([7,10,14]))
    im = Image.fromarray(np.clip(light,0,255).astype('uint8'))
    d=ImageDraw.Draw(im)
    for i in range(24000):
        x,y = r.randrange(w),r.randrange(h)
        if r.random()>.23+band[y,x]*.65:continue
        k = u(.08,.98)**2
        v = int(50+200*k)
        d.point((x,y),(v,v,min(255,v+21)))
        if k>.85:d.line((x,y-1,x,y+1),(v,v,255))
    im.save(out/'night.webp',quality=95)
    env = Image.new("RGB",(1024,512))
    env.paste(im.resize((1024,256)),(0,0))
    d=ImageDraw.Draw(env)
    d.rectangle((0,260,1024,512),fill=(156,170,194))
    for i in range(350):
        x,y = r.randrange(1024),r.randrange(120,372)
        m = u(1,7)
        d.ellipse((x-m,y-m,x+m,y+m),fill=r.choice(['#fff9de','#ffbb48','#fff','#171513']))
    env.save(out/'reflection.webp',quality=96)

def spruce():
    size=1024
    atlas=Image.new('RGBA',(size*2,size*2))
    for cell in range(4):
        im=Image.new('RGBA',(size,size))
        d=ImageDraw.Draw(im)
        def twig(x,y,angle,length,brightness):
            dx,dy=sin(angle),-cos(angle)
            d.line((x,y,x+dx*length,y+dy*length),'#534335',7)
            for i in range(int(length*1.6)):
                t=u(0,1)
                xx=x+dx*t*length
                yy=y+dy*t*length
                phi=angle+u(.22,1.43)*r.choice([-1,1])
                n=u(24,93)*(1-.35*t)
                vx,vy=sin(phi)*n,-cos(phi)*n
                k=u(.45,1.5)*brightness
                shade=(int(50*k),int(87*k),int(65*k))
                d.polygon([(xx-2,yy-2),(xx+2,yy+2),(xx+vx,yy+vy)],shade)
                d.line((xx,yy,xx+vx*.86,yy+vy*.86),shade,2)
                if i%4==0:d.line((xx+vx*.66,yy+vy*.66,xx+vx,yy+vy),tuple(min(255,v+35) for v in shade))
            if cell>=2:
                for _ in range(80):
                    t=u(.08,.99)
                    xx=x+dx*t*length+u(-23,23)
                    yy=y+dy*t*length+u(-19,16)
                    m=u(8,41 if cell==3 else 23)
                    l=int(u(137,206))
                    d.ellipse((xx-m,yy-m,xx+m,yy+m),(l,l+8,l+22))
                    d.ellipse((xx-m*.82,yy-m,xx+m*.82,yy+m*.45),(l+32,l+38,l+49))
        d.line((512,1024,512,131),'#594433',13)
        for t in range(10):
            for side in (-1,1):
                twig(512,985-80*t+u(-24,24),side*u(.48,1.35)*(1-t*.051),u(258,440)*(1-t*.059),u(.7,1.2))
        twig(512,724,0,600,1.24)
        atlas.paste(im,(cell%2*size,cell//2*size))
    atlas.resize((1536,1536),Image.Resampling.LANCZOS).save(out/'spruce.webp',quality=88)

def surface(name,x,y):
    a=sum(noise(512,512,x*2**i,y*2**i)*.83**i for i in range(5))
    a+=rng.standard_normal((512,512))*.82
    Image.fromarray(np.clip(132+a*23,0,255).astype('uint8')).save(out/(name+'.webp'),quality=92)

sky()
spruce()
surface('powder',18,18)
surface('bark',32,3)


def water():
    size = 512
    x, y = np.meshgrid(np.arange(size), np.arange(size))
    dx = np.zeros((size, size), dtype=np.float32)
    dy = np.zeros((size, size), dtype=np.float32)
    for fx, fy, amp, phase in [(1, 2, .012, .3), (2, 1, .009, 1.7), (3, 4, .004, 2.5), (5, 3, .002, 4.2)]:
        ax = 2 * pi * fx * x / size + phase
        ay = 2 * pi * fy * y / size - phase * .7
        dx += amp * 2 * pi * fx / size * np.cos(ax) * np.sin(ay)
        dy += amp * 2 * pi * fy / size * np.sin(ax) * np.cos(ay)
    nx, ny = -dx * 34, -dy * 34
    inv = 1 / np.sqrt(nx * nx + ny * ny + 1)
    rgb = np.stack([(nx * inv + 1) * 127.5, (ny * inv + 1) * 127.5, (inv + 1) * 127.5], axis=-1)
    Image.fromarray(np.clip(rgb, 0, 255).astype('uint8')).save(out/'water.webp', quality=98, method=6)

water()
