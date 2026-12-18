# Background-remover fixtures (PIL). Usage: python3 make_bg_fixtures.py fixtures/
import sys,os,random
from PIL import Image,ImageDraw
d=sys.argv[1];os.makedirs(d,exist_ok=True);random.seed(11)
# 1) flat green background, red disc, with a green "hole" (same colour as bg) inside the disc
im=Image.new('RGB',(400,300),(0,176,80));dr=ImageDraw.Draw(im)
dr.ellipse((110,60,290,240),fill=(208,32,32));dr.ellipse((185,135,215,165),fill=(0,176,80));im.save(f'{d}/bg_green.png')
# 2) noisy light-grey background (JPEG), blue square
im=Image.new('RGB',(400,300));px=im.load()
for y in range(300):
    for x in range(400):
        n=random.randint(-6,6);px[x,y]=(238+n,238+n,238+n)
ImageDraw.Draw(im).rectangle((125,75,275,225),fill=(30,70,200));im.save(f'{d}/bg_noisy.jpg',quality=88)
# 3) very wide image (downscale on export): 5000x200 white bg, black bar in middle
im=Image.new('RGB',(5000,200),(255,255,255));ImageDraw.Draw(im).rectangle((2000,50,3000,150),fill=(0,0,0));im.save(f'{d}/bg_wide.png')
# 4) already-transparent border (RGBA) with an opaque red square
im=Image.new('RGBA',(120,120),(0,0,0,0));ImageDraw.Draw(im).rectangle((30,30,90,90),fill=(255,0,0,255));im.save(f'{d}/bg_alpha.png')
# 5) busy border (no single dominant colour): random colour noise
im=Image.new('RGB',(200,150));px=im.load()
for y in range(150):
    for x in range(200):px[x,y]=(random.randint(0,255),random.randint(0,255),random.randint(0,255))
im.save(f'{d}/bg_busy.png')
# 6) 1x1
Image.new('RGB',(1,1),(255,255,255)).save(f'{d}/bg_1px.png')
print('ok')
# 7) anti-aliased red disc on green (supersampled) -> soft edge pixels exist
S=4;big=Image.new('RGB',(400*S,300*S),(0,176,80));ImageDraw.Draw(big).ellipse((110*S,60*S,290*S,240*S),fill=(208,32,32));big.resize((400,300),Image.LANCZOS).save(f'{d}/bg_aa.png')
