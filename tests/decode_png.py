import sys,cv2
img=cv2.imread(sys.argv[1],cv2.IMREAD_GRAYSCALE)
if img is None: print('');sys.exit(0)
# pad quiet zone & upscale small images for robustness
img=cv2.copyMakeBorder(img,20,20,20,20,cv2.BORDER_CONSTANT,value=255)
for D in (cv2.QRCodeDetectorAruco(),cv2.QRCodeDetector()):
    try: r=D.detectAndDecode(img)[0]
    except Exception: r=''
    if r: print(r,end='');sys.exit(0)
print('',end='')
