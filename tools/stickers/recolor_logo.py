"""Recolor ONLY the NYTEGAZE logo medallion fill to a theme hue range. Shape untouched (pixel hue remap).
usage: recolor.py in out lo hi [sat] [dark] [lift]"""
import sys, numpy as np
from PIL import Image
def recolor(img, lo, hi, sat=1.0, dark=.62, lift=1.28, split=.42, cx=.509, cy=.413, R=.205):
    a=np.asarray(img.convert('RGB')).astype(np.float32)/255; H,W=a.shape[:2]
    cx,cy,R=cx*W,cy*H,R*W
    yy,xx=np.mgrid[0:H,0:W]; dist=np.hypot(xx-cx,yy-cy)
    fall=np.clip(1-(dist-R)/(R*.08),0,1)
    mx=a.max(2); mn=a.min(2); dlt=mx-mn
    r,g,b=a[...,0],a[...,1],a[...,2]
    h=np.zeros_like(mx); m=dlt>1e-6
    rr=(mx==r)&m; gg=(mx==g)&m&~rr; bb=m&~rr&~gg
    h[rr]=((g-b)[rr]/dlt[rr])%6; h[gg]=(b-r)[gg]/dlt[gg]+2; h[bb]=(r-g)[bb]/dlt[bb]+4; h*=60
    l=(mx+mn)/2; s=dlt/np.maximum(1e-6,1-np.abs(2*l-1))
    sel=(dlt*255>=28)&(h>=195)&(h<=340)&(fall>0)
    t=(h-195)/145; nh=(lo+(hi-lo)*t)%360
    k=np.clip((l-(split-.08))/.16,0,1); nl=np.minimum(.97,l*(dark+(lift-dark)*k)); ns=np.minimum(1,s*sat)
    # hsl -> rgb
    def f(n):
        kk=(n+nh/30)%12; aa=ns*np.minimum(nl,1-nl); return nl-aa*np.maximum(-1,np.minimum(np.minimum(kk-3,9-kk),1))
    new=np.stack([f(0),f(8),f(4)],2)
    w=(sel*fall)[...,None]
    out=a*(1-w)+new*w
    return Image.fromarray((np.clip(out,0,1)*255).astype(np.uint8))
if __name__=='__main__':
    i,o,lo,hi=sys.argv[1],sys.argv[2],float(sys.argv[3]),float(sys.argv[4]); x=[float(v) for v in sys.argv[5:]]
    kw=dict(zip(['sat','dark','lift'],x)); recolor(Image.open(i),lo,hi,**kw).save(o)
