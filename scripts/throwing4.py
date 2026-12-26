"""Aggregate full-body markerless javelin data. Only geometric statistics leave this script.

Usage: python3 scripts/throwing4.py skeleton_data.zip json_annotations.zip
Source, paper and archive identifiers are recorded in docs/来源与动捕.md.
"""
import collections
import json
import math
import statistics
import sys
import zipfile
from pathlib import Path

median = statistics.median
counts = collections.Counter()
samples = []
names = ('right_ankle right_knee right_hip left_hip left_knee left_ankle pelvis thorax '
         'upper_neck head_top right_wrist right_elbow right_shoulder left_shoulder left_elbow left_wrist').split()


def clip(source, mark):
    def reject(why):
        counts[why] += 1
    order = source['meta_info']['keypoint_id2name']
    assert all(order[str(i)] == key for i, key in enumerate(names))
    frames = {}
    for frame in source['instance_info']:
        if len(frame['instances']) != 1:
            continue
        inst = frame['instances'][0]
        frames[frame['frame_id']] = (inst['keypoints'], inst['keypoint_scores'])
    end = mark['exact_throw']
    wind = mark['throw']['start']
    if not (2 <= end - wind <= 25):
        return reject('phase')
    if not all(i in frames for i in range(wind - 6, end + 6)):
        return reject('missing')
    # Register a fixed pelvis-to-chest scale for the whole clip, not one
    # scale per frame (foreshortening during the block is meaningful).
    length = median(math.dist(p[6],p[7]) for t,(p,_) in frames.items() if wind - 8 <= t < wind)
    if length < 25:
        return reject('resolution')
    # Keep side views where the throwing wrist is behind the shoulder
    # during withdrawal and above it near the labelled release.
    withdraw = median((frames[t][0][10][0]-frames[t][0][12][0])/length for t in range(wind-6,wind))
    if abs(withdraw) < .54:
        return reject('view')
    forward = -1 if withdraw > 0 else 1
    def ext(t):
        pts, conf = frames[t]
        wrist = pts[10]
        return (pts[12][1]-wrist[1])/length + .3*conf[10]
    peak = max(range(end-2,end+3),key=ext)
    if ext(peak)<.88 or frames[peak][1][10]<.42:
        return reject('occluded release')
    # Do not confuse the lead arm with a mirrored throwing arm.
    if forward*(frames[peak+2][0][10][0]-frames[peak+2][0][12][0])/length < -.14:
        return reject('occluded follow through')
    def normalized(frame):
        pts,conf = frame
        x,y = pts[6]
        return [((p[0]-x)*forward/length,(y-p[1])/length,c) for p,c in zip(pts,conf)]
    # Match drive, last plant, release and recovery to a common phase grid.
    drive=max(mark['drive']['start'],wind-26)
    start=min(wind-3,peak-5)
    stop=min(peak+max(8,end-wind+5),mark['recovery']['end'])
    if drive>=start or stop<peak+5:
        return reject('duration')
    anchors=[(0,drive),(22,start),(29,peak-4),(34,peak),(53,stop)]
    sample=[]
    for n in range(54):
        (l,a),(r,b)=next((s,t) for s,t in zip(anchors,anchors[1:]) if s[0]<=n<=t[0])
        at=a+(b-a)*(n-l)/(r-l)
        t=math.floor(at)
        if t not in frames or t+1 not in frames:
            return reject('discontinuous')
        A,B=normalized(frames[t]),normalized(frames[t+1])
        sample.append([(x+(u-x)*(at-t), y+(v-y)*(at-t), min(c,d)) for (x,y,c),(u,v,d) in zip(A,B)])
    stance=median(sample[t][5][0]-sample[t][0][0] for t in range(28,35))
    if stance<.70 or sample[29][10][0]>-.16:
        return reject('foreshortened or switched stance')
    samples.append(sample)
    counts['accepted'] += 1


with zipfile.ZipFile(sys.argv[1]) as poses,zipfile.ZipFile(sys.argv[2]) as marks:
    for name in sorted(marks.namelist()):
        if not name.endswith('.json'):
            continue
        number = name.split('_')[-1][:-5]
        clip(json.loads(poses.read('with_name/video_'+number+'.json')), json.loads(marks.read(name)))
print(dict(counts))
if len(samples)<12:
    raise ValueError('Too few compatible trials')
track=[]
sizes=[]
for t in range(54):
    row=[]
    for k in range(16):
        pts=[a[t][k] for a in samples if a[t][k][2]>.38]
        sizes.append(len(pts))
        if len(pts)<6:
            raise ValueError(('Too few observations',t,k,len(pts)))
        for axis in [0,1]:
            values=sorted(p[axis] for p in pts)
            trim=len(values)//5
            row.append(statistics.mean(values[trim:len(values)-trim]))
    track.append(row)
# Small zero-phase filter with less smoothing through the release.
curve=[]
for i,row in enumerate(track):
    a=.135 if abs(i-34)<=3 else .25
    curve.append([round((1-2*a)*v+a*(track[max(i-1,0)][k]+track[min(i+1,53)][k]),5) for k,v in enumerate(row)])
# The free wrist is often occluded behind the body after the throw.
# Dampen short keypoint swaps without filtering across the release.
for _ in range(3):
    prev=curve
    curve=[]
    for t,row in enumerate(prev):
        sigma=1.95 if t>=39 else (1.25 if t<26 else 0)
        if not sigma:
            curve.append(row)
            continue
        kernel=[(prev[i],math.exp(-.5*((i-t)/sigma)**2)) for i in range(max(0,t-4),min(len(prev),t+5))]
        curve.append([round(sum(p[k]*w for p,w in kernel)/sum(w for p,w in kernel),5) for k in range(len(row))])
assert all(math.isfinite(x) for row in curve for x in row)
print('16 joints, 54 phases, min/max confidence-filtered samples',min(sizes),max(sizes))
for t in [0,16,24,29,31,32,33,34,35,36,40,46,53]:
    print(t,' '.join('%s,%s'%(round(curve[t][j*2],2),round(curve[t][j*2+1],2)) for j in (7,10,11,12,15,0,5)))
Path('src/throwing4.generated.ts').write_text(
    '// Aggregated kinematics from Throwing4. See docs/来源与动捕.md. Pelvis-relative MPII order, Y up.\n'
    + 'export const attempts = '+str(len(samples))+'\nexport const fullThrow = '+json.dumps(curve,separators=(',',':'))+'\n')

