# Generates test fixtures for image tool tests (PIL). Usage: python3 make_fixtures.py fixtures/
import sys,os,random,struct
from PIL import Image,ImageDraw
d=sys.argv[1];os.makedirs(d,exist_ok=True);random.seed(7)
# photo-like JPEG with noise (compresses non-trivially)
im=Image.new('RGB',(1600,1200))
px=im.load()
for y in range(1200):
    for x in range(1600):
        px[x,y]=((x//4+random.randint(0,40))%256,(y//4+random.randint(0,40))%256,((x+y)//6+random.randint(0,40))%256)
im.save(f'{d}/photo.jpg',quality=95)
# PNG with alpha (transparent top-left quarter, semi-transparent gradient)
a=Image.new('RGBA',(600,400),(0,0,0,0));dr=ImageDraw.Draw(a);dr.ellipse((100,50,500,350),fill=(20,120,220,255));dr.rectangle((0,0,150,100),fill=(255,0,0,128))
a.save(f'{d}/alpha.png');a.convert('RGB').save(f'{d}/opaque.png')
im.resize((800,600)).save(f'{d}/pic.webp',quality=90)
Image.new('P',(100,80)).save(f'{d}/anim.gif',save_all=True,append_images=[Image.new('P',(100,80),1)],duration=100,loop=0)
im.resize((120,90)).save(f'{d}/pic.bmp')
# EXIF orientation 6 (rotate 90 CW when displayed): stored 200x100 -> displayed 100x200
o=Image.new('RGB',(200,100),(255,255,255));dd=ImageDraw.Draw(o);dd.rectangle((0,0,99,99),fill=(255,0,0))
ex=o.getexif();ex[0x0112]=6;o.save(f'{d}/exif6.jpg',exif=ex.tobytes(),quality=95)
Image.new('L',(7000,7000),128).save(f'{d}/huge.png',optimize=False,compress_level=9)
open(f'{d}/fake.heic','wb').write(b'\x00\x00\x00\x18ftypheic'+os.urandom(200))
open(f'{d}/icon.svg','w').write('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>')
open(f'{d}/big.png','wb').write(os.urandom(26*1024*1024))
open(f'{d}/corrupt.png','wb').write(b'\x89PNG\r\n\x1a\n'+os.urandom(300))
open(f'{d}/doc.pdf','wb').write(b'%PDF-1.4\n%fake')
print('fixtures ok')
