import sys,json
from PIL import Image
p=sys.argv[1];im=Image.open(p);ex=im.getexif()
out={'format':im.format,'size':list(im.size),'mode':im.mode,'orient':ex.get(0x0112)}
rgb=im.convert('RGBA');out['px']={k:list(rgb.getpixel(v)) for k,v in {'tl':(1,1),'center':(im.size[0]//2,im.size[1]//2),'tr':(im.size[0]-2,1),'bl':(1,im.size[1]-2)}.items()}
print(json.dumps(out))
