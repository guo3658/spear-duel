"""Bake the built-in costumes from the original 2.11.7 performers directory.

Usage: python3 scripts/attire.py INPUT_DIR OUTPUT_DIR [qinghe chuan ...]
Offline only, requires numpy and Pillow. All measurements are in bind space.
Preserves the bone order, morph channels and UV layout of the source cast.
"""
import io
import json
from pathlib import Path
import struct
import sys

import numpy as np
from PIL import Image, ImageFilter
from surface import normalized, subdivide


# Silk, lining, piping, shoulder enamel, embroidery repeat.
DYES = {
    'qinghe': ('8e1626', 'e9dbbb', 'dbab62', '271b27', 5),
    'chuan': ('116069', 'c4eee1', 'ebbc75', '203443', 4),
    'yue': ('d43e31', 'fff3dd', 'ffd287', '402138', 3),
    'xing': ('544494', 'afe6ff', 'b9f8ff', '29264b', 6),
    'lan': ('d15a26', 'ffedaa', 'ffd585', '473338', 4),
    'kane': ('078375', 'cdf6df', 'fce5a4', '1b3941', 3),
    'shuo': ('345787', 'bddeee', 'ff9846', '242b44', 6),
    'duo': ('c48126', 'fff0bd', 'fae8b4', '40303a', 4),
    'ilay': ('793465', 'ffdfb7', 'ffc16f', '452641', 5),
    'lorn': ('244d90', 'e3edff', 'efb869', '1e3149', 4),
}


def ramp(x):
    u = np.clip(x, 0, 1)
    return u * u * (3 - 2 * u)


def band(x, radius, fade=.0014):
    return ramp((radius - abs(x)) / fade + .5)


def pigment(code):
    return np.array(tuple(bytes.fromhex(code)), dtype=np.float32)


def blend(a, b, weight):
    return a + (b - a) * weight[..., None]


def atlas(pos, uv, faces, size):
    """Rasterize a rest-space position map, padding UV islands before mipmapping."""
    uv = uv * size - .5
    coords = np.zeros((size[1], size[0], 3), np.float32)
    valid = np.zeros(coords.shape[:2], bool)
    # Group similarly sized bounds, so fingers don't pay for large coat panels.
    tri = uv[faces]
    lo = np.maximum(0, np.ceil(tri.min(axis=1)).astype(int))
    hi = np.minimum(size, 1 + np.floor(tri.max(axis=1)).astype(int))
    extent = hi - lo
    for group in np.unique(np.ceil(np.log2(np.maximum(1, extent.max(axis=1))))):
        ids = np.flatnonzero((np.ceil(np.log2(np.maximum(1, extent.max(axis=1)))) == group)
                             & (extent.min(axis=1) > 0))
        batch = max(1, int(400000 / 4**group))
        for start in range(0, len(ids), batch):
            ix = ids[start:start+batch]
            a, b, c = tri[ix].transpose(1, 0, 2)
            dx, dy = (b-a).T
            ex, ey = (c-a).T
            det = dx*ey - dy*ex
            den = np.where(abs(det) < 1e-8, 1, det)[:, None, None]
            w, h = extent[ix].max(axis=0)
            col = lo[ix, 0, None, None] + np.arange(w)[None, None, :]
            row = lo[ix, 1, None, None] + np.arange(h)[None, :, None]
            x, y = col - a[:, 0, None, None], row - a[:, 1, None, None]
            u = (x * ey[:, None, None] - y * ex[:, None, None]) / den
            v = (y * dx[:, None, None] - x * dy[:, None, None]) / den
            i, r, k = np.nonzero((u >= 0) & (v >= 0) & (u + v <= 1) & (abs(det[:, None, None]) > 1e-8))
            x, y = col[i, 0, k], row[i, r, 0]
            a, b, c = pos[faces[ix[i]]].transpose(1, 0, 2)
            coords[y, x] = a + (b-a) * u[i, r, k, None] + (c-a) * v[i, r, k, None]
            valid[y, x] = True
    for _ in range(5):
        for dy, dx in [(1, 0), (-1, 0), (0, -1), (0, 1)]:
            y, x = np.nonzero(~valid & np.roll(valid, (dy, dx), (0, 1)))
            coords[y, x] = coords[(y-dy) % size[1], (x-dx) % size[0]]
            valid[y, x] = True
    return coords, valid


def costume(name, female, p, source, equipment):
    base, inner, gilt, plate, petals = DYES[name]
    silk, ivory, gold, iron = map(pigment, (base, inner, gilt, plate))
    dark = pigment('171b2a')
    x, y, z = p.T
    # Both source skeletons have the arms lowered about 45 degrees.
    u = abs(x)
    v = y - (0 if female else .059)
    depth = z + (.062 if female else .006)
    limb = (u - (.359 if female else .416)) * .69 - (v-1.21) * .64 + depth*.32
    arm = ramp((u - .211 + (1.25-v)*.085) / .036) * ramp((v-.8)/.13)
    if equipment:
        arm *= 0
    # Preserve local seams and folds. Neutralise the old colour of the suit.
    luma = source[:,0]*.25 + source[:,1]*.64 + source[:,2]*.11
    light = np.clip(.56 + .004 * luma, .47, 1.29)
    cloud = np.sin(75*x + 2*np.sin(v*68)) * np.cos(79*v+np.sin(x*102))
    folds = np.cos(89*v+17*x+4*depth) * np.sin(26*v-7*x)
    fabric = silk * ((.93 + .055*cloud + .065*folds + .09*np.sin(v*14))[:, None])
    rgb = blend(dark * 1.32, fabric, ramp((v-.78)/.19))
    relief = np.zeros_like(v)

    def layer(mask, colour, height=0):
        nonlocal rgb, relief
        rgb = blend(rgb, colour, mask)
        relief += mask * height

    chest = ramp((depth-.027)/.028) * (1-arm)
    # Wrap collar with an overlapping diagonal lapel, twin braid and figured silk.
    slope = 1.78 if female else 1.47
    line = v - 1.235 - slope*u
    torso = (1-arm)*ramp((v-1.04)/.04)
    layer(chest*ramp((line+.006)/.012), ivory*.92)
    lapel = np.minimum(abs(line), abs(v-1.235+slope*x) + ramp(-x/.015)*.3)
    if name in ('kane','yue','xing'):
        lapel = abs(v-1.205-1.45*u+.21*x)
    if name in ('lan','shuo','duo'):
        lapel = np.minimum(abs(v-1.31-.75*u), abs(x+.058)*1.67)
    edge = chest*torso
    swirls = np.sin(128*v+4*np.cos(x*71)) + np.cos(121*x+3*np.sin(v*55))
    layer(torso*band(swirls,.16,.16)*.39*ramp((-line-.046)/.009), silk*1.33, .04)
    layer(edge*band(lapel,.071), dark*.74, .14)
    layer(edge*band(lapel,.057), iron, .36)
    layer(edge*band(lapel,.042), silk*.65, .14)
    layer(edge*band(lapel,.023), dark, .15)
    layer(edge*(band(lapel-.046,.004)+band(lapel-.018,.002)), gold, .63)
    layer(edge*band(lapel-.032-.006*np.sin(217*x),.002), gold*.87, .35)
    # Brocade skirt panels, folded sash, stitched leather belt.
    hem = v - .86 + .18*u + .04*x
    skirt = (1-arm)*ramp((v-.42)/.045)
    bottom = .57 if name == 'qinghe' else .745
    panel = skirt*band(x+.026,.095)*ramp((.99-v)/.024)*ramp((v-bottom)/.02)
    layer(panel, silk*(.68+.14*cloud)[:,None], .35)
    layer(panel*band(abs(x+.026)-.087,.002), gold*.86, .35)
    layer(skirt*band(hem,.038), iron, .4)
    layer(skirt*band(abs(hem)-.024,.003), gold, .4)
    layer(skirt*band(hem,.009)*band(np.cos(123*x+54*depth),.68,.18), silk, .2)
    waist = v-1.026+.095*x-.18*u*u
    sash = (1-arm)*band(waist,.085)
    layer(sash, silk*(.75+.23*np.sin(265*waist+19*x))[:, None], .49)
    layer((1-arm)*band(waist,.048), dark, .5)
    layer((1-arm)*band(abs(waist)-.039,.004), gold, .6)
    layer((1-arm)*band(abs(waist)-.029,.002), gold*.7, .3)
    layer((1-arm)*band(waist,.014)*band(np.sin(61*x+44*depth),.24,.14), gold*.83, .54)
    # Rosette buckle and a smaller clasp at the collar.
    for cx, cy, r in [(x, waist, .046), (x-.07, v-1.126, .019)]:
        theta = np.arctan2(cy,cx)
        radius = np.hypot(cx,cy) / r
        rosette = radius - .13*np.cos(petals*theta)
        layer(chest*band(rosette,1.17,.07), dark, .6)
        layer(chest*band(rosette,1,.07), gold, .6)
        layer(chest*band(rosette,.88,.07), iron, .3)
        layer(chest*band(radius+.18*np.cos(theta*petals)-.51,.083,.055), gold, .44)
        layer(chest*band(radius,.26,.05), gold*1.28, .55)
    # Layered shoulder lames; each underside has a narrow shadow and brass lip.
    shoulder = (u-.165)*.66 + (1.4-v)*.75
    cap = ramp((u-.096)/.032) * ramp((v-1.2)/.065) * ramp((.214-shoulder)/.025)
    if equipment:
        cap = ramp((v-1.04)/.025)
        shoulder = 1.4-v+.23*u
    lamella = (shoulder+.022) % .052
    layer(cap, iron*(.81 + .58*lamella/.052)[:, None], .35)
    layer(cap*band(lamella-.004,.005), dark*.6, .36)
    layer(cap*band(lamella-.009,.002), gold, .45)
    layer(cap*band(lamella-.044-.004*np.cos(225*depth),.0017), gold*.69, .36)
    layer(cap*band(lamella-.016,.002), silk, .19)
    layer(cap*band(lamella-.032,.005)*band(np.sin(depth*62+x*30),.27,.13), gold, .75)
    # Pair of fitted vambraces, crossed bindings and flared boot tops.
    cuff = arm * band(limb-.12,.095)
    layer(cuff, iron, .54)
    layer(cuff*band(abs(limb-.12)-.084,.007), gold, .5)
    layer(cuff*band(abs(limb-.12)-.068,.003), gold*.78, .25)
    layer(cuff*band(limb-.12,.06)*band(np.sin(80*limb+depth*24),.39,.11), silk*1.16, .37)
    layer(cuff*band(limb-.12,.06)*band(np.sin(80*limb-depth*24),.21,.11), gold, .35)
    boot = .377+.15*depth+.17*u-y
    layer(ramp(boot/.009), iron*.8, .34)
    layer(band(boot-.035,.027), silk*.74, .44)
    layer(band(boot-.006,.005)+band(boot-.062,.003), gold, .38)
    layer(band(boot-.18,.106)*band(np.sin(83*y-38*u),.44,.15), dark, .21)
    # Bare fingers and neck stay in the original skin atlas.
    keep = arm*ramp((limb-.224)/.008)
    if name=='qinghe':
        keep *= ramp((source[:,0]-source[:,2]-6)/16)
    keep = np.maximum(keep, ramp((v-1.451)/.015)*ramp((.066-u)/.014))
    return blend(rgb*light[:, None], source, keep), relief*(1-keep)


def face(image, female):
    # Eye, brow and lip positions are shared by the built-in head atlases.
    out = np.array(image.filter(ImageFilter.UnsharpMask(1.8, 64, 4)), dtype=np.float32)
    y, x = np.ogrid[:image.height, :image.width]
    x, y = x/image.width, y/image.height
    u = abs(x-.5)
    def spot(cx, cy, w, h):
        return np.exp(-(((u-cx)/w)**2 + ((y-cy)/h)**2))
    skin = spot(0,.318,.217,.211)
    smooth = np.asarray(image.filter(ImageFilter.GaussianBlur(4)),dtype=np.float32)
    out = blend(out,smooth,skin*(.52 if female else .34))
    blush = spot(.115,.344,.061,.041)
    lips = spot(0,.404,.046,.013)
    brow = spot(.071,.247-.016*np.sin(29*(u-.023)),.06,.014)
    eyes = spot(.071,.281,.041,.017)
    out += skin[..., None] * [4, 2, 2]
    out += (blush + lips*2.6)[..., None] * ([9,-10,-6] if female else [4,-4,-3])
    out *= 1-(brow*(.43 if female else .31)+eyes*.23)[..., None]
    # Catchlight and dark limbal ring in the separate iris island.
    iris = np.hypot(x-.264, y-.933)
    out *= 1-(band(iris-.016,.002,.003)*.43)[...,None]
    out += (165*np.exp(-((x-.258)**2+(y-.927)**2)/.000006))[...,None]
    return out


def tailor(pos, normals, female):
    """Raise the stepped edges of the shoulder plates, sash and boot cuffs."""
    x, y, z = pos.T
    u = abs(x)
    v = y - (0 if female else .059)
    shoulder = (u-.165)*.66 + (1.4-v)*.75
    cap = ramp((u-.105)/.032)*ramp((v-1.23)/.05)*ramp((.215-shoulder)/.033)
    tier = (shoulder+.022) % .052
    rise = cap * (.008+.006*ramp(tier/.048)) * ramp((normals[:,1]+.25)/.63)
    waist = v-1.026+.095*x-.18*u*u
    rise += band(waist,.056,.028)*band(x,.20,.06)*.009
    rise += band(.377+.15*z+.17*u-y-.03,.04,.028)*.006
    return pos + normals*rise[:,None]


def headpiece(name, p, source):
    """Dark lacquer, folded brass rims and an inlaid crest above the brow."""
    silk, _, gilt, plate, petals = DYES[name]
    gold, base, accent = map(pigment,(gilt,plate,silk))
    x,y,z = p.T
    u = abs(x)
    level = dict(shuo=1.72,duo=1.725,ilay=1.638,lorn=1.713,lan=1.638)[name]
    h = y-level
    seam = h + .22*u
    luma = source.mean(axis=1)
    enamel = base*(.96+.002*luma+.16*np.sin(h*56))[:,None]
    rgb = blend(enamel,accent,band(seam-.013,.009))
    rgb = blend(rgb,gold,band(seam-.004,.002)+band(seam-.022,.0015))
    rgb = blend(rgb,gold*.85,band(u-.018,.0018))
    rgb = blend(rgb,gold,band(seam-.013,.003)*band(np.sin(x*148+z*73),.36,.15))
    radius = np.hypot(x,h-.038)
    medallion = radius-.0038*np.cos(petals*np.arctan2(h-.038,x))
    front = ramp((z-.024)/.026)
    rgb = blend(rgb,gold,front*band(medallion,.021))
    rgb = blend(rgb,base,front*band(medallion,.017))
    rgb = blend(rgb,gold,front*band(medallion,.011))
    rgb = blend(rgb,accent*1.35,front*band(radius,.006))
    return blend(source,rgb,ramp((h+.037)/.017))


def bake(src, dst):
    raw = src.read_bytes()
    end = 20 + int.from_bytes(raw[12:16], 'little')
    doc = json.loads(raw[20:end])
    if doc['asset'].get('extras', {}).get('attire'):
        raise ValueError('Use the unmodified 2.11.7 performer as input')
    views = doc['bufferViews']
    data = [raw[end+8+v['byteOffset']:end+8+v['byteOffset']+v['byteLength']] for v in views]

    def array(index):
        a = doc['accessors'][index]
        return np.frombuffer(data[a['bufferView']], {5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']]).reshape(a['count'],-1)

    def store(index, values):
        acc = doc['accessors'][index]
        data[acc['bufferView']] = values.astype(array(index).dtype).tobytes()
        acc['count'] = len(values)
        if 'min' in acc:
            acc.update(min=values.min(axis=0).tolist(), max=values.max(axis=0).tolist())

    def texture(entry):
        idx = doc['textures'][entry['index']]['source']
        key = doc['images'][idx]['bufferView']
        return key, Image.open(io.BytesIO(data[key])).convert('RGB')

    def save(key, rgb):
        stream = io.BytesIO()
        Image.fromarray(rgb.clip(0,255).astype('uint8')).save(stream, 'JPEG', quality=95, subsampling=0)
        data[key] = stream.getvalue()

    for mesh in doc['meshes']:
        pr = mesh['primitives'][0]
        mat = doc['materials'][pr['material']]
        title = mat['name']
        female = title.startswith(('f','sf'))
        kind = title.split('_')[-1]
        if kind not in ('body', 'head', 'equipment','helmet','hat'):
            continue
        attr = pr['attributes']
        key, image = texture(mat['pbrMetallicRoughness']['baseColorTexture'])
        if kind == 'head':
            save(key, face(image, female))
            mat['normalTexture']['scale'] = .32
            pos = array(attr['POSITION']).copy()
            x, y, z = pos.T
            jaw = band(y-(1.54 if female else 1.611),.037,.054)*ramp((z+(.05 if female else -.013))/.061)
            x *= 1-(.063 if female else .034)*jaw
            store(attr['POSITION'],pos)
            continue
        pos = array(attr['POSITION']).copy()
        if kind in ('helmet','hat'):
            pts, mask = atlas(pos,array(attr['TEXCOORD_0']),array(pr['indices']).reshape(-1,3),image.size)
            rgb = np.array(image,dtype=np.float32)
            rgb[mask] = headpiece(src.stem,pts[mask],rgb[mask])
            mat['pbrMetallicRoughness'].update(roughnessFactor=.52,metallicFactor=.18)
            save(key,rgb)
            continue
        if kind == 'body':
            # Tailor the waist without changing the rig, joints or grip.
            x, y, z = pos.T
            taper = band(y-(1.025 if female else 1.085), .081, .16)*band(x,.17,.07)
            x *= 1-.074*taper
            z *= 1-.045*taper
            if src.stem == 'qinghe':
                # Lower the heel and fill in the arch of the riding boot.
                y -= .029*ramp((.17-y)/.14)*ramp((y-.006)/.045)*ramp((.074-z)/.076)
            faces = {'body':array(pr['indices']).flatten().astype(int)}
            shared = np.unique(pos,axis=0,return_inverse=True)[1].flatten()
            pos, uv, n, joints, weights, _ = subdivide(
                shared,pos,array(attr['TEXCOORD_0']),array(attr['NORMAL']),
                array(attr['JOINTS_0']),array(attr['WEIGHTS_0']),{},faces)
            assert len(pos) < 65536
            ids = np.unique(pos,axis=0,return_inverse=True)[1].flatten()
            avg = np.zeros((ids.max()+1,3))
            np.add.at(avg,ids,n)
            rest = tailor(pos,normalized(avg)[ids],female)
            if src.stem=='qinghe':
                # The apron bridges the two thighs. Bias both layers over a
                # raised knee toward that leg, leaving a soft fold at centre.
                x,y,z = pos.T
                knee = ramp((.78-y)/.135)*ramp((y-.44)/.064)*ramp((z-.043)/.026)
                rest[:,2] += .014*knee
                pull = knee*ramp((abs(x)-.007)/.049)
                bones = [doc['nodes'][i]['name'] for i in doc['skins'][0]['joints']]
                for side,sign in [('Left',1),('Right',-1)]:
                    main = bones.index(side+'UpLeg')
                    same = joints==main
                    amount = pull*(x*sign>0)*same.any(axis=1)
                    weights *= 1-.87*amount[:,None]
                    weights += same*(.87*amount[:,None])
                weights /= weights.sum(axis=1,keepdims=True)
            # Recalculate normals on the displaced cloth, respecting hard edges.
            tri = faces['body'].reshape(-1,3)
            a,b,c = rest[tri].transpose(1,0,2)
            flat = np.cross(b-a,c-a)
            sums = np.zeros_like(n)
            for idx in tri.T:
                np.add.at(sums,idx,flat)
            n = normalized(n*.42+normalized(sums)*.58)
            for key0,value in [('POSITION',rest),('NORMAL',n),('TEXCOORD_0',uv),
                               ('JOINTS_0',joints),('WEIGHTS_0',weights)]:
                store(attr[key0],value)
            store(pr['indices'],faces['body'][:,None])
        pts, mask = atlas(pos,array(attr['TEXCOORD_0']),array(pr['indices']).reshape(-1,3),image.size)
        rgb = np.array(image,dtype=np.float32)
        relief = np.zeros(mask.shape,np.float32)
        for j in range(0,image.height,128):
            sl = slice(j,j+128)
            ok = mask[sl]
            rgb[sl][ok], relief[sl][ok] = costume(src.stem,female,pts[sl][ok],rgb[sl][ok],kind=='equipment')
        save(key,rgb)
        if 'normalTexture' in mat:
            key, normal = texture(mat['normalTexture'])
            if normal.size == image.size:
                dy, dx = np.gradient(relief)
                n = np.array(normal,dtype=np.float32)-127.5
                n[:,:,:2] *= .64
                n[:,:,0] -= dx*177
                n[:,:,1] += dy*177
                save(key,127.5 + n * (127.5/np.maximum(1,np.linalg.norm(n,axis=2)))[:,:,None])
    doc['asset']['extras'] = {'attire':'2.12'}
    buf = bytearray()
    for view, chunk in zip(views,data):
        view.update(byteLength=len(chunk),byteOffset=len(buf))
        buf.extend(chunk)
        buf.extend(b'\0' * (-len(buf)%4))
    doc['buffers'][0]['byteLength'] = len(buf)
    text = json.dumps(doc,separators=(',',':')).encode()
    text += b' '*(-len(text)%4)
    dst.write_bytes(struct.pack('<4s4I',b'glTF',2,28+len(text)+len(buf),len(text),0x4e4f534a)
                    +text+struct.pack('<II',len(buf),0x004e4942)+buf)
    print(src.stem, len(raw), dst.stat().st_size, flush=True)


if __name__ == '__main__':
    original, output = map(Path,sys.argv[1:3])
    if original.resolve() == output.resolve():
        raise ValueError('Use a separate output folder')
    output.mkdir(exist_ok=True, parents=True)
    for name in sys.argv[3:] or DYES:
        bake(original/(name+'.glb'),output/(name+'.glb'))
