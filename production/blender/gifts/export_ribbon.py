"""Build the bow from guided splines, then sample the actual Blender cloth for release.
Run in Blender after bake_ribbon_animation.py. Coordinates in the cache are Y up.
"""
from pathlib import Path
import bpy, json, gzip
import numpy as np
here = Path(__file__).resolve().parent
config=json.loads((here/'ribbon_animation_config.json').read_text())
cache=np.load(here/'cloth.npz')['position']
fps, duration, cols = 32, 4, 9
xedge,zedge,top=.74,.61,1.02
frames=duration*fps+1
names=['East loop','West loop','Silk knot','East band','West band','North band','South band']
lengths=[145,145,49,97,97,97,97]
u=np.linspace(-1,1,cols)[None,:,None]
def ease(a,b,t):
    v=np.clip((t-a)/(b-a),0,1)
    return v*v*(3-2*v)

def unit(v):
    return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-8)

def path(control,n):
    p=np.asarray([control[0],*control,control[-1]])
    x=np.arange(12)[None,:,None]/12
    a,b,c,d=[p[i:len(p)-3+i,None,:] for i in range(4)]
    q=.5*(2*b+x*((c-a)+x*((2*a-5*b+4*c-d)+x*(3*b-a-3*c+d))))
    q=np.vstack((q.reshape(-1,3),p[-1]))
    s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=-1))]
    return np.stack([np.interp(np.linspace(0,s[-1],n),s,c) for c in q.T],axis=-1)

def weave(p,width,twist,pleat=.003,pinch=0):
    v=np.linspace(0,1,len(p))[:,None,None]
    t=unit(np.gradient(p,axis=0))[:,None,:]
    b=unit(np.cross(t,[0,0,1]))
    a=np.cross(b,t)
    w=twist(v)
    across=np.cos(w)*a+np.sin(w)*b
    normal=np.cos(w)*b-np.sin(w)*a
    fold=pleat*(np.sin(5.3*u+v*6)+.42*np.sin(10*u-9*v))+.0015*abs(u)**10
    return p[:,None,:]+across*(width/2*u*(1-pinch*np.cos(v*6.28)**8))+normal*fold

def cloth(t,n):
    f=np.clip(t*config['fps'],0,len(cache)-1)
    p=cache[int(f)]*(1-f%1)+cache[min(int(f)+1,len(cache)-1)]*(f%1)
    def sample(axis,count):
        nonlocal p
        i=np.linspace(0,p.shape[axis]-1,count)
        p0=np.take(p,i.astype(int),axis)
        p=p0+(np.take(p,np.ceil(i).astype(int),axis)-p0)*(i%1).reshape((-1,1,1) if axis==0 else (1,-1,1))
    sample(0,n)
    sample(1,cols)
    return p[:,:,[0,2,1]]

def bow(t,side,n):
    # The free end is pulled first. As the bight opens, the folded heel peels over the rim.
    t-=.16 if side<0 else 0
    pull=ease(0,.64,t)
    loose=ease(.37,1.76,t)
    slide=ease(1.37,2.38,t)
    fall=t-2.38
    sag=ease(.12,.95,fall)
    v=np.linspace(0,1,n)[:,None,None]
    p=path([
        (.01,.067,-.023),(.142,.178,-.035),(.34,.264-.026*side,-.049),
        (.433,.198,-.041),(.395,.096,-.021),(.234,.065,.016),(.064,.087,.039),
        (.028,.089,.056),(.145,.097,.142),(.29+.085*pull,.08+.09*pull,.238),
        (.41+.10*pull,.042+.135*pull,.31+.03*side)],n)
    tied=weave(p,.154,lambda s:.17+.86*np.sin(s*8-.47)+.21*side,.008,.42)
    opened=weave(path([(.04,.053,-.01),(.251,.145,.028),(.505,.162,.126),
        (.683,.113,.163),(.81,.106,.24),(.93,.22,.306),(1.095,.185,.366)],n),
        .132,lambda s:.65*np.sin(8*s+side),.005)
    tied[:,:,1]+=pull*.062*np.sin(v[:,:,0]*np.pi)
    # Keep the folded tail inside the centre wrap until it exits at the side.
    neck=(1-ease(.086,.15,tied[:,:,0]))*(1-ease(.12,.6,t))
    tied[:,:,2]-=neck*np.maximum(0,tied[:,:,2]-.112)
    tied[:,:,1]-=neck*np.maximum(0,tied[:,:,1]-.133)
    moving=tied*(1-loose)+opened*loose
    k=71
    heel=weave(path([(.027,-.616,0),(.026,-.345,.014),(.006,-.126,.005),
                     (.006,-.038,0),(.018,.018,0)],k),.116,lambda s:.19*np.sin(s*6.28),.002)
    tip=cloth(fall,n-k+1)
    heel[-1]=tip[0]
    out=np.concatenate([heel[:-1],tip])
    out[:,:,0]=np.maximum(out[:,:,0],.011+.017*ease(.08,.26,-out[:,:,1]))
    out[:,:,0]+=xedge+.024+.038*sag
    out[:,:,1]-=.378*sag
    out[:,:,2]+=.235+.046*np.sin(5*v[:,:,0])+.055*sag
    # Keep the trailing fold above the deck until it is outside the lip.
    p=moving*(1-slide)+out*slide
    # Unfold the contact into a signed distance before bending it round the lip.
    radius=xedge+.018
    deck=np.maximum(moving[:,:,1],.03)
    distance=(moving[:,:,0]-radius)*(1-slide)-np.minimum(0,out[:,:,1])*slide
    over=np.maximum(0,moving[:,:,0]-radius)*(1-slide)
    p[:,:,0]=radius+np.minimum(0,distance)+over+(out[:,:,0]-radius)*slide
    p[:,:,1]=deck*(1-slide)+np.maximum(0,out[:,:,1])*slide-np.maximum(0,distance-over)
    # Store slack as a travelling fold while the loop feeds over the corner.
    if 0 < loose and slide < 1:
        crest=(np.sin(v[:,:,0]*np.pi)**2)*(1+np.sin(v[:,:,0]*5*np.pi-4*slide))
        low,high=0,.16
        for _ in range(11):
            amplitude=(low+high)/2
            line=p[:,cols//2].copy()
            line[:,1]+=crest[:,0]*amplitude
            if np.linalg.norm(np.diff(line,axis=0),axis=-1).sum()<1.298:low=amplitude
            else:high=amplitude
        p[:,:,1]+=low*crest*ease(0,.22,loose)*(1-ease(.87,1,slide))
    p[:,:,1]+=top
    p[:,:,0]*=side
    p[:,:,2]-=.04 if side<0 else 0
    return p

def sash(t,i,n):
    rot=i>=5 or i==2
    edge=zedge if rot else xedge
    side=-1 if i in (4,5) else 1
    knot=i==2
    s=ease(.66 if knot else 1.65+.08*(i-3),2.7+.054*i,t)
    d=ease(2.6,3.54,t)
    bias=.125 if knot else .0
    f=np.linspace(0,1,n)[:,None,None]
    if knot:
        p=path([(-.041,.025,0),(-.093,.079,0),(-.081,.162,0),(.008,.181,0),(.15,.148,0),
                (.158,.059,0),(.073,.037,0)],n)
        p[:,1]+=top
        strip=weave(p,.166,lambda x:x*.14,.005)
        # The loosened knot opens into a curl, slides to the front then folds down.
        q=weave(path([(-.04,top+.035,bias),(.09,top+.105,bias),(.25,top+.069,bias),
                      (.34,top+.11,bias),(.42,top+.166,bias)],n),.139,lambda x:x*.44,.004)
        shape=ease(.5,1.46,t)
        strip=strip*(1-shape)+q*shape
        dist=strip[:,:,0]+s*.926-edge
        strip[:,:,0]=edge+np.minimum(0,dist)+.032*s
        strip[:,:,1]=np.maximum(top+.028,strip[:,:,1])-np.maximum(0,dist)
        rest=weave(path([(edge+.052,.066,.059),(edge+.094,.09,.172),
                          (edge+.18,.135,.23),(edge+.24,.062,.293)],n),.118,lambda x:1.04+1.45*x,.005)
        strip=strip*(1-d)+rest*d
    else:
        # Fixed length folded around a moving contact, surplus gathers on snow.
        row=np.linspace(0,top+edge,n)
        travel=(edge+.99)*s
        y=row-travel
        p=np.zeros((n,3))
        p[:,0]=edge+.011+np.minimum(0,top-y)+.025*s
        p[:,1]=np.minimum(y,top)+(.023 if rot else .011)
        p[:,0]+=.015*s*np.sin(row*7+i)
        p[:,2]=s*(.047*np.sin(6*row+i))
        below=np.maximum(.057-p[:,1],0)
        p[:,0]+=below*.173+.068*np.sin(12*below)
        p[:,2]+=(-1 if i%2 else 1)*(.29*np.sin(below*3.1)+.063*np.sin(below*9))
        p[:,1]=np.maximum(p[:,1],.057)+.07*(1-np.cos(below*13))
        # Transport the cross-section through the bends where horizontal derivatives vanish.
        tangent=unit(np.gradient(p,axis=0))
        across=np.empty_like(p)
        across[-1]=[0,0,1]
        for j in range(n-2,-1,-1):
            vec=across[j+1]
            across[j]=unit(vec-tangent[j]*np.dot(vec,tangent[j]))
        normal=np.cross(across,tangent)
        a=s*.32*np.sin(f*11)
        strip=p[:,None,:]+.058*u*(np.cos(a)*across[:,None,:]+np.sin(a)*normal[:,None,:])
        strip+=normal[:,None,:]*(.001+.003*s)*np.sin(5*u+f*8)
    strip[:,:,0]=np.where(strip[:,:,1]<top+.005,np.maximum(strip[:,:,0],edge+.009),strip[:,:,0])
    strip[:,:,0]*=side
    return strip[:,:,[2,1,0]] if rot else strip

def frame(t):
    parts=[bow(t,1,lengths[0]),bow(t,-1,lengths[1])]
    parts.extend(sash(t,i,lengths[i]) for i in range(2,len(lengths)))
    result=np.concatenate(parts)
    result[:,:,1]=np.maximum(result[:,:,1],.032)
    return result

data=np.array([frame(i/fps) for i in range(frames)])
# Smooth the guided folds in time. Leave Blender's falling ends untouched.
for _ in range(4):
    strip=data[:,sum(lengths[:2]):]
    strip[1:-1]=.25*strip[:-2]+.5*strip[1:-1]+.25*strip[2:]
for part,first in enumerate(np.cumsum([0]+lengths[:-1])):
    segment=data[:,first:first+lengths[part]]
    axis=2 if part in (2,5,6) else 0
    edge=zedge if axis==2 else xedge
    wall=segment[:,:,:,axis]
    y=segment[:,:,:,1]
    under=y<top+.004
    wall[under]=np.sign(wall[under])*np.maximum(np.abs(wall[under]),edge+.004)
if not np.isfinite(data).all() or np.max(abs(data))>1.6:raise ValueError('Animation out of range')
packed=np.rint(data*20000).astype('<i2')
out=here.parents[2]/'public/detail/ribbon.bin'
with gzip.GzipFile(filename=str(out),mode='wb',mtime=0,compresslevel=6) as file:
    file.write(np.array([fps,frames,cols,len(lengths),*lengths],dtype='<u2').tobytes())
    file.write(packed[0].tobytes())
    file.write(np.diff(packed,axis=0).tobytes())
print(out,packed.shape,out.stat().st_size,flush=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.fps=fps
scene.frame_end=frames
bpy.data.batch_remove(ids=[w for w in bpy.data.workspaces if any(
    s.type=='FILE_BROWSER' for screen in w.screens for area in screen.areas for s in area.spaces)])
def save(name):
    bpy.ops.wm.save_as_mainfile(filepath=str(here/(name+'.blend')),compress=True)
def material(name,r,a,s):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    shader=m.node_tree.nodes.get('Principled BSDF')
    for key,value in [('Base Color',(.68,.39,.13,1)),('Roughness',r),('Anisotropic',a),('Sheen Weight',s)]:
        shader.inputs[key].default_value=value
    return m
materials=[material('Soft silk',.55,.38,.42),material('Crepe satin',.37,.68,.23),material('Champagne',.28,.82,.16)]
for i,m in enumerate(materials):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.27,location=(i*.6- .6,0,.4))
    bpy.context.object.data.materials.append(m)
save('ribbon_materials')
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete()
bpy.ops.mesh.primitive_cube_add(size=1,location=(0,0,top/2))
base=bpy.context.object
base.name='Packaging proxy'
base.dimensions=(2*xedge,2*zedge,top)
base.modifiers.new('Collision','COLLISION')
xyz=data[:,:,:,[0,2,1]].copy()
xyz[:,:,:,1]*=-1
start=0
objects=[]
for name,rows in zip(names,lengths):
    grid=xyz[:,start:start+rows].reshape((frames,-1,3)).astype('f')
    start+=rows
    geo=bpy.data.meshes.new(name)
    geo.from_pydata(grid[0].tolist(),[],[(a,a+cols,a+cols+1,a+1) for a in range((rows-1)*cols) if a%cols<cols-1])
    layer=geo.uv_layers.new()
    for loop in geo.loops:
        r,c=divmod(loop.vertex_index,cols)
        layer.data[loop.index].uv=(r/(rows-1),c/(cols-1))
    for poly in geo.polygons:poly.use_smooth=True
    obj=bpy.data.objects.new(name,geo)
    scene.collection.objects.link(obj)
    geo.materials.append(materials[1])
    obj.modifiers.new('Hem','SOLIDIFY').thickness=.00065
    objects.append((obj,grid))
save('ribbon_master')
for obj,grid in objects:
    obj.shape_key_add(name='Tied')
    for i in range(2,frames,2):
        k=obj.shape_key_add(name='Pose %03d'%i)
        k.data.foreach_set('co',grid[i].ravel())
        for at,val in [(i-1,0),(i+1,1),(i+3,0)]:
            k.value=val
            k.keyframe_insert('value',frame=at)
scene.frame_set(1)
save('ribbon_unwrap')
