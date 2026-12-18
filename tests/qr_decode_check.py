# Decodes encoder output with OpenCV to prove the local QR encoder produces valid, scannable codes.
import json,sys,numpy as np,cv2
data=json.load(open(sys.argv[1]))
def render(rows,scale):
    n=len(rows);q=4;img=np.full(((n+2*q)*scale,)*2,255,np.uint8)
    for y,r in enumerate(rows):
        for x,c in enumerate(r):
            if c=='1': img[(y+q)*scale:(y+q+1)*scale,(x+q)*scale:(x+q+1)*scale]=0
    return img
def dec(img):
    for D in (cv2.QRCodeDetectorAruco(),cv2.QRCodeDetector()):
        try:
            r=D.detectAndDecode(img)[0]
        except Exception: r=''
        if r: return r
    return ''
bad=[];n=0;vers={}
for d in data:
    if d['text']=='' : continue
    img=render(d['m'],8 if d['size']<150 else 5)
    got=dec(img);n+=1
    ok=(got==d['text']) or (got.encode('latin-1','ignore')==d['text'].encode('utf-8'))
    vers.setdefault(d['ecc'],[]).append(d['v'])
    if not ok: bad.append((d['ecc'],d['v'],d['text'][:30],got[:30]))
print('decoded',n,'codes; failures',len(bad))
for b in bad[:20]: print('FAIL',b)
print({k:(min(v),max(v),len(v)) for k,v in vers.items()})
sys.exit(1 if bad else 0)
