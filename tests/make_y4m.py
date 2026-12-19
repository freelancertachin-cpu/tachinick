# usage: make_y4m.py qr.png out.y4m  -> 640x480 fake-camera clip containing the QR
import sys,cv2,numpy as np
q=cv2.imread(sys.argv[1],cv2.IMREAD_GRAYSCALE);q=cv2.resize(q,(400,400),interpolation=cv2.INTER_NEAREST)
f=np.full((480,640),255,np.uint8);f[40:440,120:520]=q
w,h=640,480
with open(sys.argv[2],'wb') as o:
    o.write(b'YUV4MPEG2 W640 H480 F30:1 Ip A1:1 C420jpeg\n')
    for i in range(30):
        o.write(b'FRAME\n');o.write(f.tobytes());o.write(np.full((h//2,w//2),128,np.uint8).tobytes());o.write(np.full((h//2,w//2),128,np.uint8).tobytes())
