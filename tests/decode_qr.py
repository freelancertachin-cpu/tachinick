import sys,cv2
im=cv2.imread(sys.argv[1]);
if im is None: print('ERR:unreadable');sys.exit(1)
d=cv2.QRCodeDetector();t,_,_=d.detectAndDecode(im)
if not t:
    # retry on enlarged image (card QR is small)
    im2=cv2.resize(im,None,fx=2,fy=2,interpolation=cv2.INTER_NEAREST);t,_,_=d.detectAndDecode(im2)
print(t if t else 'ERR:nodecode')
