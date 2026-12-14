import numpy as np, cv2, sys
from PIL import Image, ImageDraw
OUT=256
def find(im):
    g=cv2.medianBlur(cv2.cvtColor(im,cv2.COLOR_BGR2GRAY),5); w=im.shape[1]
    cs=cv2.HoughCircles(g,cv2.HOUGH_GRADIENT,dp=1.2,minDist=w//4,param1=120,param2=60,minRadius=w//9,maxRadius=w//5)
    cs=np.round(cs[0]).astype(int).tolist(); cs.sort(key=lambda c:(int(c[1]//(w/3)),c[0])); return cs
def treat(crop, hue, seed):
    rng=np.random.default_rng(seed)
    hsv=cv2.cvtColor(crop,cv2.COLOR_BGR2HSV).astype(np.int16)
    H,S,V=hsv[...,0],hsv[...,1],hsv[...,2]
    vio=(H>=112)&(H<=168)&(S>40)
    H[vio]=(hue+(H[vio]-140)//3)%180
    S[vio]=np.clip(np.maximum(S[vio]*1.3,130),0,255); V[vio]=np.clip(V[vio]*1.08,0,255)
    col=cv2.cvtColor(hsv.astype(np.uint8),cv2.COLOR_HSV2BGR)
    # posterize to a few inks (k-means)
    Z=col.reshape(-1,3).astype(np.float32)
    _,lab,cent=cv2.kmeans(Z,7,None,(cv2.TERM_CRITERIA_EPS+cv2.TERM_CRITERIA_MAX_ITER,20,1.0),3,cv2.KMEANS_PP_CENTERS)
    post=cent[lab.flatten()].reshape(col.shape).astype(np.uint8)
    # misregistration: shift color plate, keep black line plate in place
    lines=(cv2.cvtColor(col,cv2.COLOR_BGR2GRAY)<55)
    M=np.float32([[1,0,3],[0,1,2]]); shifted=cv2.warpAffine(post,M,(post.shape[1],post.shape[0]),borderMode=cv2.BORDER_REFLECT)
    out=shifted.copy(); out[lines]=(18,12,22)
    # halftone on midtones
    hgt,wid=out.shape[:2]; yy,xx=np.mgrid[0:hgt,0:wid]
    cell=7; cx=(xx%cell)-cell/2; cy=(yy%cell)-cell/2; d=np.sqrt(cx*cx+cy*cy)
    lum=cv2.cvtColor(out,cv2.COLOR_BGR2GRAY)/255.0
    dot=(d< (1-lum)*cell*0.55)&(lum>0.25)&(lum<0.8)
    out=out.astype(np.int16); out[dot]=(out[dot]*0.78).astype(np.int16)
    # grain + scuffs
    out+=rng.normal(0,9,out.shape[:2])[...,None].astype(np.int16)
    sc=np.zeros(out.shape[:2],np.uint8)
    for _ in range(40):
        x,y=rng.integers(0,wid,2),rng.integers(0,hgt,2); cv2.line(sc,(int(x[0]),int(y[0])),(int(x[0]+rng.integers(-25,25)),int(y[0]+rng.integers(-6,6))),255,1)
    out[sc>0]=(out[sc>0]*0.6+np.array([200,190,210])*0.4).astype(np.int16)
    return np.clip(out,0,255).astype(np.uint8)
def cut(im, c, hue, seed):
    x,y,r=c; R=int(r*1.06)
    crop=im[max(0,y-R):y+R, max(0,x-R):x+R].copy()
    t=treat(crop,hue,seed)
    rgb=cv2.cvtColor(t,cv2.COLOR_BGR2RGB); p=Image.fromarray(rgb).resize((OUT,OUT),Image.LANCZOS)
    m=Image.new('L',(OUT*4,OUT*4),0); ImageDraw.Draw(m).ellipse((6,6,OUT*4-6,OUT*4-6),fill=255); m=m.resize((OUT,OUT),Image.LANCZOS)
    p.putalpha(m); return p
if __name__=='__main__':
    sheet,names,hues=sys.argv[1],sys.argv[2].split(','),[int(h) for h in sys.argv[3].split(',')]
    im=cv2.imread(sheet); cs=find(im); assert len(cs)==9, cs
    tiles=[]
    for i,(c,n,h) in enumerate(zip(cs,names,hues)):
        p=cut(im,c,h,i); p.save(f'out/{n}.webp',quality=86); tiles.append(p)
    grid=Image.new('RGBA',(OUT*3+40,OUT*3+40),(12,10,40,255))
    for i,p in enumerate(tiles): grid.alpha_composite(p,(10+(i%3)*(OUT+10),10+(i//3)*(OUT+10)))
    grid.save(f'preview-{sheet}')
