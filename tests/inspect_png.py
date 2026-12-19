# Usage: inspect_png.py file fx,fy [fx,fy ...]  (fractions 0..1) -> JSON {size,mode,format,points:[[r,g,b,a]...],transparent:fraction,partial:count}
import sys,json
from PIL import Image
im=Image.open(sys.argv[1]);rgba=im.convert('RGBA');w,h=im.size
pts=[]
for a in sys.argv[2:]:
    fx,fy=map(float,a.split(','));pts.append(list(rgba.getpixel((min(w-1,int(fx*w)),min(h-1,int(fy*h))))))
al=rgba.getchannel('A').tobytes()
print(json.dumps({'size':[w,h],'mode':im.mode,'format':im.format,'points':pts,'transparent':sum(1 for v in al if v==0)/len(al),'partial':sum(1 for v in al if 0<v<255)}))
