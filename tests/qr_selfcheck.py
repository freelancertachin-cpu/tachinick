# Independent structural validator for encoder output: reads format info, unmasks, extracts codewords with its own
# function-module map, de-interleaves, verifies Reed-Solomon syndromes (all zero) and parses the byte-mode payload.
import json,sys
EXP=[0]*512;LOG=[0]*256;x=1
for i in range(255):
    EXP[i]=x;LOG[x]=i;x<<=1
    if x&0x100:x^=0x11D
for i in range(255,512):EXP[i]=EXP[i-255]
def gmul(a,b):return 0 if a==0 or b==0 else EXP[LOG[a]+LOG[b]]
ECCW={'L':[-1,7,10,15,20,26,18,20,24,30,18,20,24,26,30,22,24,28,30,28,28,28,28,30,30,26,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30]}
def func_map(v):
    n=4*v+17;F=[[False]*n for _ in range(n)]
    for i in range(n):F[6][i]=F[i][6]=True
    for (cx,cy) in ((3,3),(n-4,3),(3,n-4)):
        for dy in range(-4,5):
            for dx in range(-4,5):
                x,y=cx+dx,cy+dy
                if 0<=x<n and 0<=y<n:F[y][x]=True
    if v>1:
        na=v//7+2;step=26 if v==32 else -(-(v*4+4)//(na*2-2))*2;pos=[6]+[n-7-step*i for i in range(na-2,-1,-1)]
        pos=sorted(set([6]+[n-7-step*i for i in range(na-1)]))
        for i,a in enumerate(pos):
            for j,b in enumerate(pos):
                if (i==0 and j==0) or (i==0 and j==len(pos)-1) or (i==len(pos)-1 and j==0):continue
                for dy in range(-2,3):
                    for dx in range(-2,3):F[b+dy][a+dx]=True
    for i in range(9):F[8][i]=F[i][8]=True
    for i in range(8):F[8][n-1-i]=True;F[n-1-i][8]=True
    if v>=7:
        for i in range(6):
            for j in range(3):F[i][n-11+j]=True;F[n-11+j][i]=True
    return F
MASK=[lambda x,y:(x+y)%2==0,lambda x,y:y%2==0,lambda x,y:x%3==0,lambda x,y:(x+y)%3==0,lambda x,y:(x//3+y//2)%2==0,lambda x,y:x*y%2+x*y%3==0,lambda x,y:(x*y%2+x*y%3)%2==0,lambda x,y:((x+y)%2+x*y%3)%2==0]
def check(d,tab):
    v=d['v'];n=4*v+17;M=[[c=='1' for c in r] for r in d['m']];F=func_map(v)
    # format bits (copy 1) -> mask
    bits=0
    for i in range(6):bits|=M[i][8]<<i
    bits|=M[7][8]<<6;bits|=M[8][8]<<7;bits|=M[8][7]<<8
    for i in range(9,15):bits|=M[8][14-i]<<i
    f=bits^0x5412;mask=(f>>10)&7&0x7;mask=((f>>10)&7)
    eccbits=(f>>13)&3
    if {1:'L',0:'M',3:'Q',2:'H'}[eccbits]!=d['ecc']:return 'format ecc mismatch'
    mk=MASK[mask&7]
    bitsl=[];up=True;x=n-1
    while x>=1:
        if x==6:x-=1
        for vert in range(n):
            for j in range(2):
                xx=x-j;y=(n-1-vert) if ((x+1)&2)==0 else vert
                if not F[y][xx]:
                    b=M[y][xx]^mk(xx,y);bitsl.append(int(b))
        x-=2
    total=(len(bitsl))//8
    cw=[int(''.join(map(str,bitsl[i*8:i*8+8])),2) for i in range(total)]
    ec=d['eccw'];nb=d['nb']
    ns=nb-total%nb;sl=total//nb
    lens=[(sl-ec+(0 if i<ns else 1)) for i in range(nb)]
    blocks=[[] for _ in range(nb)]
    idx=0
    for i in range(sl+1-ec if False else sl+1):
        pass
    # de-interleave: data part then ec part
    maxd=max(lens);pos=0
    for i in range(maxd):
        for j in range(nb):
            if i<lens[j]:blocks[j].append(cw[pos]);pos+=1
    for i in range(ec):
        for j in range(nb):blocks[j].append(cw[pos]);pos+=1
    for blk in blocks:
        for r in range(ec):
            s=0
            for c in blk:s=gmul(s,EXP[r])^c
            if s:return 'syndrome nonzero'
    data=[c for j,blk in enumerate(blocks) for c in blk[:lens[j]]]
    bs=''.join(f'{c:08b}' for c in data)
    if bs[:4]!='0100':return 'mode?'
    cc=8 if v<=9 else 16;ln=int(bs[4:4+cc],2);payload=bytes(int(bs[4+cc+8*i:4+cc+8*i+8],2) for i in range(ln))
    return '' if payload==d['text'].encode('utf-8') else 'payload mismatch'
if __name__=='__main__':
    data=json.load(open(sys.argv[1]));bad=0
    for d in data:
        if d['text']=='':continue
        e=check(d,None)
        if e:bad+=1;print('FAIL',d['ecc'],d['v'],len(d['text']),e)
    print('checked',len(data),'bad',bad);sys.exit(1 if bad else 0)
