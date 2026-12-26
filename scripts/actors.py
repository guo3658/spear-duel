"""Build in-game glTF skins from Microsoft Rocketbox's MIT licensed adult avatars.

Run with Python 3, ufbx 0.0.5, NumPy and Pillow. Inputs are unmodified
Assets/Avatars/{Adults,Professions} folders from the pinned upstream release.
The separate private screening room has no path through this exporter.
"""
from pathlib import Path
import io, json, re, struct, sys, os
import numpy as np
import ufbx
from PIL import Image
from surface import subdivide, pony_motion, wisps, hairline
import gc
Image.init()
gc.disable()

CAST = dict(qinghe="Female_Adult_02", yue="Sports_Female_02", ilay="Military_Female_01",
            xing="Female_Adult_07",lan="Security_Female_01", chuan="Male_Adult_03",
            kane="Sports_Male_02",lorn="Military_Male_04", shuo="Construction_Male_02",
            duo="Fire_Male_03")
COMMIT = "0943055db6ec570bcef9f2c8b41c9e5467c808f9"
CHANNELS = ['eyeBlinkLeft','eyeBlinkRight','jawOpen','browDownLeft','browDownRight',
            'mouthSmileLeft','mouthSmileRight','cheekSquintLeft','cheekSquintRight','browInnerUp','noseSneerLeft','noseSneerRight',
            'eyeSquintLeft','eyeSquintRight','mouthPressLeft','mouthPressRight','mouthFrownLeft',
            'mouthFrownRight','mouthLowerDownLeft','mouthLowerDownRight','eyeWideLeft','eyeWideRight']
def name(src):
    src=src.replace("Bip01 ","")
    if src=="Pelvis": return "Hips"
    if src.startswith(('L ','R ')):
        side='Left' if src[0]=='L' else 'Right'
        leaf=src[2:]
        f=re.fullmatch(r'Finger([0-4])([12]?)',leaf)
        if f:
            return side+'Hand'+['Thumb','Index','Middle','Ring','Pinky'][int(f[1])]+str(1+int(f[2] or 0))
        return side+{'Thigh':'UpLeg','Calf':'Leg','UpperArm':'Arm','Forearm':'ForeArm',
                     'Clavicle':'Shoulder','Toe0':'ToeBase'}.get(leaf,leaf)
    return src

def matrix(x):
    return np.vstack((np.array(x).T,[0,0,0,1]))

class GLB:
    def __init__(self,source):
        self.data=bytearray()
        self.j=dict(asset=dict(version='2.0',generator='Spear Duel / '+source,
                      copyright='Microsoft Rocketbox (c) 2020 Microsoft, MIT. Modified for Spear Duel.'),
                    scene=0, scenes=[dict(nodes=[])],nodes=[],accessors=[],meshes=[],buffers=[],bufferViews=[],
                    materials=[],images=[],textures=[])
    def store(self,blob):
        i=len(self.j['bufferViews'])
        self.j['bufferViews'].append(dict(buffer=0,byteOffset=len(self.data),byteLength=len(blob)))
        self.data.extend(blob)
        self.data.extend(b'\0'*(-len(blob)%4))
        return i
    def array(self,arr,typ,kind=5126,bounds=False):
        x=np.asarray(arr,dtype={5126:'<f4',5123:'<u2',5125:'<u4'}[kind])
        if not np.isfinite(x).all():raise ValueError(typ)
        d=dict(bufferView=self.store(x.tobytes()),componentType=kind,count=len(x),type=typ)
        if bounds: d.update(min=x.min(axis=0).tolist(),max=x.max(axis=0).tolist())
        self.j['accessors'].append(d)
        return len(self.j['accessors'])-1
    def texture(self,path,alpha=False):
        with Image.open(path) as im:
            im=im.convert('RGBA' if alpha else 'RGB')
            buf=io.BytesIO()
            if alpha: im.save(buf,format='PNG')
            else: im.save(buf,format='JPEG',quality=92,subsampling=0)
        i=len(self.j['images'])
        self.j['images'].append(dict(bufferView=self.store(buf.getvalue()),mimeType='image/png' if alpha else 'image/jpeg'))
        self.j['textures'].append(dict(source=i))
        return i
    def write(self,out):
        self.j['buffers']=[dict(byteLength=len(self.data))]
        s=json.dumps(self.j,separators=(',',':')).encode()
        s+=b' '*(-len(s)%4)
        out.parent.mkdir(exist_ok=True,parents=True)
        out.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(s)+len(self.data),len(s),b'JSON')+s+
                        struct.pack('<I4s',len(self.data),b'BIN\0')+self.data)

def export(base,slot,out):
    profile=CAST[slot]
    folder=base/'Assets'/'Avatars'/('Adults' if 'Adult' in profile else 'Professions')/profile
    src=folder/'Export'/(profile+'_facial.fbx')
    assert src.exists(), src
    axes=ufbx.CoordinateAxis
    scene=ufbx.load_file(str(src),target_axes=ufbx.CoordinateAxes(axes.POSITIVE_X,axes.POSITIVE_Y,axes.POSITIVE_Z),
        target_unit_meters=1.0)
    # Keep the ufbx Python wrappers alive while iterating borrowed views.
    hold=[]
    def pin(x):
        hold.append(x)
        return x
    nodes=pin(list(scene.nodes)); meshes=pin(list(scene.meshes));skins=pin(list(scene.skin_deformers))
    materials=pin(list(scene.materials)); shapes=pin(list(scene.blend_shapes)); channels=pin(list(scene.blend_channels))
    bones=[n for n in nodes if n.name.startswith('Bip01 ')]
    index={n.name:i for i,n in enumerate(bones)}
    rest={n.name:np.array(n.node_to_world.c3) for n in bones}
    for skin in skins:
        for c in pin(list(skin.clusters)):
            if c.bone_node.name in index:rest[c.bone_node.name]=np.array(c.bind_to_world.c3)
    glb=GLB(profile)
    g=glb.j
    inv=[]
    for b in bones:
        parent=b.parent.name
        pt=rest[b.name]
        t=np.eye(4)
        t[:3,3]=-pt
        inv.append(t.T.copy())
        if parent in index:pt=pt-rest[parent]
        else:g['scenes'][0]['nodes'].append(index[b.name])
        n=dict(name=name(b.name),translation=pt.tolist())
        children=[index[c.name] for c in bones if c.parent.name==b.name]
        if children:n.update(children=children)
        g['nodes'].append(n)
    g['skins']=[dict(joints=list(range(len(bones))),inverseBindMatrices=glb.array(inv,'MAT4'))]
    textures=list((folder/'Textures').glob('*.tga'))
    cache={}
    def material(label):
        kind=next((k for k in ('opacity','helmet','hat','equipment','head','body') if k in label.lower()),'body')
        if kind in cache:return cache[kind]
        def find(k):
            return next((x for x in textures if '_'+kind+'_'+k in x.name.lower() and 'wrinkle' not in x.name.lower()),None)
        col=find('color')
        if not col: raise FileNotFoundError(str((profile,kind,label)))
        alpha=kind=='opacity'
        pbr=dict(baseColorTexture=dict(index=glb.texture(col,alpha)),roughnessFactor=.71 if kind=='head' else .84,metallicFactor=0)
        m=dict(name=label,doubleSided=True,pbrMetallicRoughness=pbr)
        if alpha:m.update(alphaMode='MASK',alphaCutoff=.34)
        if find('normal'):m.update(normalTexture=dict(index=glb.texture(find('normal')),scale=.41 if kind=='head' else .61))
        cache[kind]=len(g['materials'])
        g['materials'].append(m)
        return cache[kind]
    for mesh in meshes:
        instance=pin(mesh.instances)[0]
        if not len(mesh.skin_deformers) or any(t in instance.name.lower() for t in ('pistol','gun','flashlight','mask','lowpoly','midpoly')):continue
        skin=pin(mesh.skin_deformers)[0]
        cl=pin(list(skin.clusters))
        geo=matrix(cl[0].bind_to_world)@matrix(cl[0].geometry_to_bone)
        v=np.einsum("ij,kj->ik",np.array(mesh.vertices),geo[:3,:3])+geo[:3,3]
        vi=np.array(mesh.vertex_indices).astype(int)
        uv=pin(mesh.vertex_uv)
        normal=pin(mesh.vertex_normal)
        uvIndex=np.array(uv.indices).astype(int)
        normalIndex=np.array(normal.indices).astype(int)
        # Weld only coincident polygon corners with identical UVs and normals.
        uvtable=np.array(uv.values); uvtable[:,1]=1-uvtable[:,1]
        ntable=np.einsum("ij,jk->ik",np.array(normal.values),np.linalg.inv(geo[:3,:3]))
        ntable/=np.maximum(np.linalg.norm(ntable,axis=1,keepdims=True),1e-10)
        packed=np.c_[vi,np.round(uvtable[uvIndex],6),np.round(ntable[normalIndex],5)]
        unique,indices=np.unique(packed,axis=0,return_inverse=True)
        indices=indices.reshape(-1)
        key=unique[:,0].astype(int)
        J=np.zeros((len(v),4),int)
        W=np.zeros((len(v),4))
        wts=pin(skin.weights)
        lookup=[index.get(c.bone_node.name,index["Bip01 Pelvis"]) for c in cl]
        for i,sw in enumerate(pin(skin.vertices)):
            for j in range(min(4,sw.num_weights)):
                w=wts[sw.weight_begin+j]
                J[i,j]=lookup[w.cluster_index]
                W[i,j]=w.weight
        W[W.sum(axis=1)==0,0]=1
        W/=W.sum(axis=1,keepdims=True)
        shapes={}
        for d in pin(list(mesh.blend_deformers)):
            for channel in pin(list(d.channels)):
                k=channel.name.split('_')[-1]
                k=k[:1].lower()+k[1:]
                if k not in CHANNELS or k in shapes: continue
                sh=pin(channel.target_shape)
                delta=np.zeros_like(v)
                delta[np.array(sh.offset_vertices,dtype=int)]=np.einsum("ij,kj->ik",np.array(sh.position_offsets).reshape((-1,3)),geo[:3,:3])
                shapes[k]=delta[key]
        local=pin(list(instance.materials))
        faces=pin(mesh.faces)
        mats=pin(mesh.face_material)
        tri={}
        for i,f in enumerate(faces):
            a=f.index_begin
            group=tri.setdefault(mats[i] if len(mats) else 0,[])
            for j in range(1,f.num_indices-1):group.extend([indices[a],indices[a+j],indices[a+j+1]])
        pos,uv,normals,joints,weights,shapes=subdivide(
            key,v[key],unique[:,1:3],unique[:,3:],J[key],W[key],shapes,tri)
        def emit(positions,normals,tex,bones,weights,indices,mat,changes):
            attrs=dict(POSITION=glb.array(positions,'VEC3',bounds=True),
                       NORMAL=glb.array(normals,'VEC3'),
                       JOINTS_0=glb.array(bones,'VEC4',5123),WEIGHTS_0=glb.array(weights,'VEC4'))
            if tex is not None:attrs.update(TEXCOORD_0=glb.array(tex,'VEC2'))
            pr=dict(attributes=attrs,indices=glb.array(indices,'SCALAR',5123 if len(positions)<65536 else 5125),material=mat)
            obj=dict(primitives=[pr])
            if changes:
                pr.update(targets=[dict(POSITION=glb.array(x,'VEC3',bounds=True)) for x in changes.values()])
                obj.update(weights=[0]*len(changes),extras=dict(targetNames=list(changes)))
            g['scenes'][0]['nodes'].append(len(g['nodes']))
            g['nodes'].append(dict(name=profile,mesh=len(g['meshes']),skin=0))
            g['meshes'].append(obj)
            print(profile,g['materials'][mat]['name'],len(positions),'verts',len(changes),'expressions',flush=True)
        for mi,ii in tri.items():
            label=local[mi].name if local else instance.name
            if any(t in label.lower() for t in ('pistol','gun','flashlight','mask')):continue
            # Split by material so costumes don't allocate the face's morph textures.
            rows,indices=np.unique(ii,return_inverse=True)
            changes={k:x[rows] for k,x in shapes.items() if 'head' in label.lower() or np.max(np.abs(x[rows]))>.00005}
            if slot=='yue' and any(x in label.lower() for x in ('head','opacity')):
                changes.update(pony_motion(pos[rows]))
            emit(pos[rows],normals[rows],uv[rows],joints[rows],weights[rows],indices.flatten(),material(label),changes)
            if 'head' in label.lower():
                detail=hairline(pos[rows],normals[rows],uv[rows],slot,'Female' in profile)
                if detail:
                    points,direction,tex,inds=detail
                    strand=len(g['materials'])
                    base=g['materials'][material(label)]['pbrMetallicRoughness']
                    g['materials'].append(dict(name=label.split('_')[0]+'_hair',doubleSided=True,
                        pbrMetallicRoughness=dict(base,roughnessFactor=.59)))
                    joints_hair=np.zeros((len(points),4),int)
                    joints_hair[:,0]=index["Bip01 Head"]
                    influence=np.zeros_like(joints_hair);influence[:,0]=1
                    emit(points,direction,tex,joints_hair,influence,inds,strand,{})
    if slot=='yue':
        strands,normals,ii=wisps()
        mat=len(g['materials'])
        g['materials'].append(dict(name='f013_hair',doubleSided=True,
            pbrMetallicRoughness=dict(baseColorFactor=[.028,.015,.009,1.0],roughnessFactor=.55,metallicFactor=0)))
        b=np.zeros((len(strands),4),int);b[:,0]=index["Bip01 Head"]
        w=np.zeros_like(b);w[:,0]=1
        emit(strands,normals,None,b,w,ii,mat,pony_motion(strands))
    assert len(g['meshes']) and 'head' in cache
    glb.write(out/(slot+'.glb'))
    return hold,scene
if __name__=='__main__':
    import subprocess
    root=Path(sys.argv[1])
    destination=Path(sys.argv[2])
    if len(sys.argv)==3:
        for k in CAST:subprocess.run([sys.executable,__file__,str(root),str(destination),k],check=True)
    else:
        state=export(root,sys.argv[3],destination)
        # Python 3.9's ufbx binding lacks reliable teardown for borrowed
        # FBX handles. Each conversion runs in its own short-lived process.
        sys.stdout.flush()
        os._exit(0)
