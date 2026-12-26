"""Estimate a continuous 3-D throw from the project clip. No frame or face data in the output."""
import sys,json
from pathlib import Path
import cv2
import numpy as np
from scipy.ndimage import gaussian_filter1d as gauss, median_filter
from scipy.optimize import minimize
from scipy.interpolate import PchipInterpolator
START, RELEASE, END = 325, 440, 471
def fit(marks):
    # Four passes measure the same camera. Pixel positions constrain x/y
    # while the landmark network supplies a depth prior with wider error bars.
    t=np.nanmedian(marks,axis=0)
    root=(t[:,23]+t[:,24])/2
    data=t[:,:,2:5]-root[:,None,2:5]
    xy=(t[:,:,:2]-root[:,None,:2])*np.array([1,-1])/306
    data[:,:,:2]=xy
    conf=np.clip(t[:,:,5],.04,1)
    assert np.isfinite(data).all()
    target=np.array([
        (12,11,.335),(24,23,.213),(24,12,.517),(23,11,.517),
        (11,13,.261),(13,15,.240),(12,14,.261),(14,16,.240),
        (23,25,.401),(25,27,.413),(24,26,.401),(26,28,.413),
        (27,31,.146),(28,32,.146),(27,29,.066),(28,30,.066),
        (29,31,.195),(30,32,.195),(15,19,.087),(16,20,.087),
        (7,8,.145),(7,11,.197),(8,12,.197)])
    start,end=target[:,:2].astype(int).T
    # Joint residuals in metres. The second time difference is a soft
    # acceleration prior, not a clamp on speed at hand opening.
    inv=conf[:,:,None] / np.array([.017,.016,.082])**2
    inv[:,[7,8,19,20]]*=.65
    def energy(flat):
        x=flat.reshape(data.shape)
        v=x-data
        g=v*inv
        loss=(g*v).sum()
        acc=np.diff(x,n=2,axis=0)
        k=1/.016**2
        loss+=k*(acc**2).sum()
        g[:-2]+=k*acc
        g[1:-1]-=2*k*acc
        g[2:]+=k*acc
        delta=x[:,end]-x[:,start]
        length=np.maximum(1e-6,np.linalg.norm(delta,axis=2))
        err=length-target[:,2]
        mult=1/.010**2
        loss+=mult*(err**2).sum()
        f=delta*(mult*err/length)[:,:,None]
        for j,(a,b) in enumerate(zip(start,end)):
            g[:,b]+=f[:,j]
            g[:,a]-=f[:,j]
        return loss/2,g.ravel()
    sol=minimize(energy,gauss(data,1.2,axis=0).ravel(),jac=True,method='L-BFGS-B',options={'maxiter':1600,'ftol':1e-9})
    p=sol.x.reshape(data.shape)
    assert np.isfinite(p).all() and sol.success,(sol.message,sol.fun,sol.nit)
    errors=306*np.linalg.norm(p[:,:,:2]-xy,axis=2)
    ids=np.unique(np.r_[start,end])
    print('Clip',START,RELEASE,END,'poses',len(p),'bones',len(start),'iterations',sol.nit)
    print('Camera reprojection to median observations (px), p50/p95',np.round(np.percentile(errors[:,ids],[50,95]),2))
    print('Median visibility of wrist, elbow, shoulder',np.round(np.median(conf[:,[16,14,12]],axis=0),3))
    return p,t

def measure_shaft(movie,pts):
    stream=cv2.VideoCapture(str(movie))
    stream.set(cv2.CAP_PROP_POS_FRAMES,START)
    values=[]
    for t in range(RELEASE-START+1):
        ok,frame=stream.read()
        assert ok
        palm=(pts[t,16,:2]+pts[t,20,:2])*.5
        # A long straight edge at the grasp avoids the shorter arm contours
        # and the white lines on the ground. Use the median of both edges.
        gray=cv2.cvtColor(frame[:490],cv2.COLOR_BGR2GRAY)
        edges=cv2.Canny(gray,62,125)
        lines=cv2.HoughLinesP(edges,1,np.pi/720,threshold=54,minLineLength=88,maxLineGap=12)
        angles=[]
        if lines is not None:
            for x,y,X,Y in lines.reshape(-1,4):
                slope=np.degrees(np.arctan2(y-Y,X-x))
                if not (12<slope<58):continue
                distance=abs((X-x)*(palm[1]-y)-(Y-y)*(palm[0]-x))/np.hypot(X-x,Y-y)
                if distance<24: angles.append(slope)
        values.append(np.median(angles) if angles else np.nan)
    stream.release()
    obs=np.array(values)
    valid=np.flatnonzero(np.isfinite(obs))
    assert len(valid)>80
    dense=np.interp(np.arange(len(obs)),valid,obs[valid])
    filtered=median_filter(dense,5,mode='nearest')
    ok=np.flatnonzero(np.abs(obs-filtered)<4.)
    print('Shaft detected, retained, total',len(valid),len(ok),len(values))
    assert len(ok)>80
    angle=gauss(np.interp(np.arange(len(obs)),ok,obs[ok]),1.4,mode='nearest')
    print('Pitch (deg) at draw, plant, final drive and release',np.round(angle[[0,78,96,-1]],1))
    return angle

def retime(p,shaft):
    p=gauss(p,.94,axis=0)
    def norm(q):
        return q/np.linalg.norm(q,axis=-1,keepdims=True)
    def bone(i,j):
        return norm(p[:,j]-p[:,i])
    pelvis=(p[:,23]+p[:,24])*.5
    shoulders=(p[:,11]+p[:,12])*.5
    head=(p[:,7]+p[:,8])*.5
    axis=bone(12,11)
    hip=bone(24,23)
    features=[np.column_stack((np.arctan2(axis[:,0],axis[:,2]),np.arctan2(hip[:,0],hip[:,2]),axis[:,1])),
        norm(shoulders-pelvis),norm(head-shoulders),axis]
    for j in (1,0):
        for a,b in ((23,25),(25,27),(27,31),(11,13),(13,15),(15,19)):
            features.append(bone(a+j,b+j))
    # Zero tilt offset on release so user aim, AI, server and preview match.
    pitch=np.pad(shaft-shaft[-1],(0,END-RELEASE))
    wrist=p[:,16]-pelvis
    features.extend([wrist,pitch[:,None]])
    tracks=np.hstack(features)
    assert tracks.shape==(END-START+1,52)
    # Fixed source-frame landmarks: cross-step, blocking foot, forearm
    # rotation, last frame gripping the shaft, follow-through.
    grid=PchipInterpolator([0,16,24,29,31,34,40,53],[325,372,400,419,430,440,451,471])
    rows=PchipInterpolator(np.arange(START,END+1),tracks)(grid(np.arange(54)))
    assert np.isfinite(rows).all()
    for j in range(3,48,3):rows[:,j:j+3]=norm(rows[:,j:j+3])
    print('Shoulder rotation',np.round(np.rad2deg(rows[[0,24,29,31,34,40,53],0]),1))
    print('Wrist relative to pelvis (m)',np.round(rows[[0,24,29,31,34,40,53],48:51],3))
    return rows

if __name__=='__main__':
    capture=np.load(sys.argv[1])
    start=START-int(capture['first'])
    p,t=fit(capture['marks'][:,start:start+END-START+1])
    shaft=measure_shaft(sys.argv[2],t)
    rows=retime(p,shaft)
    Path('src/optical.generated.ts').write_text('// Normalized motion only. See scripts/optical.py and docs/来源与动捕.md.\nexport const optical='+json.dumps(rows.round(5).tolist(),separators=(',',':'))+'\n')
