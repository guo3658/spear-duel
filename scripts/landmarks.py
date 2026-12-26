"""Local, silent optical pose measurement. Keep footage and raw points outside the game."""
import sys
from pathlib import Path
import cv2
import mediapipe as mp
import numpy as np

FIRST=311
END=487

def measure(movie):
    stream=cv2.VideoCapture(str(movie))
    if (abs(stream.get(cv2.CAP_PROP_FRAME_COUNT)-9386)>=5 or
        (stream.get(cv2.CAP_PROP_FRAME_WIDTH),stream.get(cv2.CAP_PROP_FRAME_HEIGHT))!=(1280,720) or
        abs(stream.get(cv2.CAP_PROP_FPS)-25)>.01):
        raise ValueError("Expected the original 1280 x 720, 25 fps throw sequence")
    stream.set(cv2.CAP_PROP_POS_FRAMES,FIRST)
    frames=[]
    for i in range(FIRST,END):
        ok,frame=stream.read()
        if not ok: raise ValueError(i)
        frames.append(cv2.cvtColor(frame,cv2.COLOR_BGR2RGB))
    stream.release()
    marks=np.full((4,len(frames),33,6),np.nan)
    pairs=[0,4,5,6,1,2,3,8,7,10,9]+[(i+1 if i%2 else i-1) for i in range(11,33)]
    for view in range(4):
        with mp.solutions.pose.Pose(model_complexity=1, smooth_landmarks=False,
            min_detection_confidence=.48,min_tracking_confidence=.4,static_image_mode=False) as estimator:
            for k in range(len(frames)):
                t=len(frames)-k-1 if view&1 else k
                image=frames[t]
                if view&2: image=cv2.flip(image,1)
                image.flags.writeable=False
                batch=estimator.process(image)
                if batch.pose_landmarks is None: continue
                for i,(p,q) in enumerate(zip(batch.pose_landmarks.landmark,batch.pose_world_landmarks.landmark)):
                    j=pairs[i] if view&2 else i
                    marks[view,t,j]=[1280*(1-p.x if view&2 else p.x),720*p.y,
                        -q.x if view&2 else q.x,-q.y,q.z,p.visibility]
        print('pass',view,'valid',np.sum(np.isfinite(marks[view,:,11,0])),flush=True)
    return marks
if __name__=='__main__':
    a=measure(Path(sys.argv[1]))
    np.savez_compressed(sys.argv[2],first=FIRST,marks=a)
