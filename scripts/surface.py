"""Subdivide Rocketbox meshes in bind space. Keep UV cuts and collapse
the weight vectors back to four influences at each new edge midpoint."""
import numpy as np


def normalized(x):
    return x / np.maximum(np.linalg.norm(x, axis=1, keepdims=True), 1e-10)


def curved(pos, normals, a, b):
    d = pos[b] - pos[a]
    na, nb = normals[a], normals[b]
    dot = lambda x, y: np.sum(x * y, axis=1, keepdims=True)
    # Evaluate a cubic Hermite segment with the endpoint derivatives
    # projected into the two tangent planes. Limit overshoot on sharp folds.
    bulge = (dot(nb, d) * nb - dot(na, d) * na) / 8
    safe = np.minimum(1, .003 / np.maximum(np.linalg.norm(bulge, axis=1, keepdims=True), 1e-9))
    return (pos[a] + pos[b]) / 2 + bulge * safe * np.clip((dot(na, nb) - .25) * 2, 0, 1)


def subdivide(source, positions, uv, normals, joints, weights, shapes, triangles):
    faces = np.concatenate([np.array(ii).reshape(-1, 3) for ii in triangles.values()])
    edges = np.stack((faces, np.roll(faces, -1, axis=1)), axis=-1).reshape(-1, 2)
    edges, mids = np.unique(np.sort(edges, axis=1), axis=0, return_inverse=True)
    a, b = edges.T
    u, v, w = faces.T
    i, j, k = mids.reshape(-1, 3).T + len(positions)
    parts = np.stack((u, i, k, i, v, j, k, j, w, i, j, k), axis=1)
    start = 0
    for material, ii in triangles.items():
        count = len(ii) // 3
        triangles[material] = parts[start:start + count].flatten()
        start += count
    # Adjacent UV islands need identical displacements at the seam.
    avg = np.zeros((source.max() + 1, 3))
    np.add.at(avg, source, normals)
    shared = normalized(avg)[source]
    points = curved(positions, shared, a, b)
    new_normals = normalized(normals[a] + normals[b])
    bad = np.linalg.norm(new_normals, axis=1) < .5
    new_normals[bad] = normals[a[bad]]
    pair = np.c_[joints[a], joints[b]]
    values = np.c_[weights[a], weights[b]]
    for t in range(7):
        for s in range(t + 1, 8):
            same = pair[:, t] == pair[:, s]
            values[same, t] += values[same, s]
            values[same, s] = 0
    keep = np.argsort(-values, axis=1, kind='stable')[:, :4]
    ids = np.take_along_axis(pair, keep, axis=1)
    mass = np.take_along_axis(values, keep, axis=1)
    mass /= mass.sum(axis=1, keepdims=True)
    updated = {key: np.vstack([x, (x[a] + x[b]) * .5]) for key, x in shapes.items()}
    return (np.vstack([positions, points]), np.vstack([uv, (uv[a] + uv[b]) * .5]),
            np.vstack([normals, new_normals]), np.vstack([joints, ids]),
            np.vstack([weights, mass]), updated)


def pony_motion(p):
    # The ponytail root is fixed just below the occiput in Sports_Female_02.
    t = np.clip((1.519 - p[:, 1]) / .214, 0, 1) ** 1.6
    t *= np.clip((-p[:, 2] - .113) / .037, 0, 1)
    return {'tailLift': np.c_[t * 0, .028 * t, -.065 * t],
            'tailSwing': np.c_[.044 * t, .003 * t, -.005 * t],
            'tailReturn': np.c_[-.044 * t, .003 * t, -.005 * t]}


def wisps():
    """Tapered, layered flyaways anchored to the existing ponytail tie."""
    rng = np.random.default_rng(2601)
    p, normal, triangles = [], [], []
    for n in range(156):
        az = rng.uniform(0, np.pi * 2)
        width = rng.uniform(.00021, .00083)
        length = rng.uniform(.148, .227)
        wander = rng.uniform(-.013, .013)
        phase = rng.uniform(0, 6.283)
        spread = rng.uniform(.57, 1.15)
        for j in range(13):
            t = j / 12
            a = az + .31 * t + .08 * np.sin(6 * t + phase)
            r = spread * (.012 + .031 * np.sin(2.44 * t)) + .0022 * np.sin(7*t+phase)
            z = -.142 - .056 * t - .004 * np.sin(4*t+phase) * t
            x = .002 + r * np.cos(a) + wander * t
            y = 1.508 - length * t
            w = width * (1 - .96 * t**2)
            m = len(p)
            for side in (-1, 1):
                p.append([x + w * side * np.sin(a), y, z + .64*r*np.sin(a) - w*side*np.cos(a)])
                normal.append([np.cos(a), .1, np.sin(a)])
            if j:
                triangles.extend([m-2, m-1, m, m, m-1, m+1])
    return np.array(p), normalized(np.array(normal)), triangles


def hairline(p, normals, uv, slot, female):
    """Lay down fine curved strips on the actual scalp, borrowing its albedo UVs."""
    # Each parting has a separate growth direction, length and lift in mm.
    styles = dict(qinghe=(-.25,28,3.9), xing=(.47,31,4.4), yue=(-.53,27,3.4),
                  lan=(-.18,24,2.7), ilay=(.24,16,2), chuan=(.65,18,2.1),
                  kane=(-.44,14,2.9), lorn=(.1,10,1.6), shuo=(.25,12,1.9), duo=(-.1,13,2))
    part, length, lift = styles[slot]
    rng = np.random.default_rng(2700+list(styles).index(slot))
    eye, front = (1.612,.029) if female else (1.686,.094)
    x,y,z = p.T
    # Exclude eyes, brows, ears, nape and the region beneath a cap.
    covered = slot in ('lan','ilay','lorn','shuo','duo')
    scalp = ((y>eye+.053) & (z<front-.012)) | ((z<front-.085) & (y>eye-.054))
    # Do not extrude skin at the ears into the surrounding hair.
    scalp &= ~((np.abs(x)>.054) & (y<eye+.019) & (z>front-.124))
    if covered: scalp &= (y<eye+.039) & (z<front-.089)
    scalp &= (normals[:,1]>-.46) & (np.abs(x)<.108)
    idx = np.flatnonzero(scalp)
    if not len(idx): return
    n = min(520 if not covered else 132,len(idx)*2)
    idx = rng.choice(idx,n)
    axis = normals[idx]
    roots = p[idx]
    comb = np.c_[part - 3*roots[:,0], np.clip((roots[:,2]-front+.072)*13,-1,.75), -np.ones(n)]
    if slot=='kane': comb[:,2]=-.43
    comb += rng.normal(0,.15,size=(n,3))
    v = normalized(comb-axis*np.sum(comb*axis,axis=1,keepdims=True))
    side = np.cross(axis,v)
    t = np.linspace(0,1,7)[None,:,None]
    rand = lambda a,b:rng.uniform(a,b,(n,1,1))
    span = length*.001*rand(.39,1.05)
    arc = t*span
    rise = (.00035 + lift*.00066*rand(.3,1)*np.sin(2.33*t)) - arc**2/.19
    w = (.00010+rand(0,.00029))*(1-.96*t*t)
    center = (roots[:,None]+v[:,None]*arc + axis[:,None]*rise +
              side[:,None]*(rand(-.002,.002)+rand(-.002,.002)*np.sin(t*4)))
    points=np.stack((center-side[:,None]*w,center+side[:,None]*w),axis=2)
    faces = (np.arange(n)[:,None]*14+np.arange(6)[None,:]*2).reshape(-1,1)
    return (points.reshape(-1,3), np.repeat(axis,14,axis=0),
            np.repeat(uv[idx],14,axis=0)+np.tile([[0,0],[.00025,.0003]],(n*7,1)),
            (faces+[0,1,2,2,1,3]).flatten())
