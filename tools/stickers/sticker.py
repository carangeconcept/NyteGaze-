import numpy as np, cv2, math, sys
from PIL import Image, ImageDraw, ImageFilter
import proc
S=320; SS=4; N=S*SS; C=N/2
def flat_art(crop,hue,seed):
    t=proc.treat(crop,hue,seed); t=cv2.bilateralFilter(t,9,60,60)
    Z=t.reshape(-1,3).astype(np.float32); _,lab,cen=cv2.kmeans(Z,6,None,(3,10,1.0),2,cv2.KMEANS_PP_CENTERS)
    return cen[lab.flatten()].reshape(t.shape).astype(np.uint8)
def ring_pts(r_fn,n=720):
    return [(C+r_fn(a)*math.cos(a), C+r_fn(a)*math.sin(a)) for a in [i*2*math.pi/n for i in range(n)]]
R=N*0.47
SHAPES={
 'circle':  lambda a: R,
 'scallop': lambda a: R-N*0.018*(1-abs(math.cos(a*7))),
 'burst':   lambda a: R-N*0.035*abs(((a*24/(2*math.pi))%1)*2-1),
 'wavy':    lambda a: R-N*0.016*(1+math.sin(a*9)),
 'gear':    lambda a: R-(N*0.03 if math.cos(a*16)<0 else 0),
 'octa':    lambda a: R*math.cos(math.pi/8)/max(0.0001,math.cos(((a+math.pi/8)%(math.pi/4))-math.pi/8)),
}
def hexrgb(h): h=h.lstrip('#'); return tuple(int(h[i:i+2],16) for i in (0,2,4))
def shade(c,f): return tuple(max(0,min(255,int(v*f))) for v in c)
def make(crop,hue,seed,shape,deco,border):
    bc=hexrgb(border); dark=shade(bc,0.55); light=tuple(min(255,int(v*0.6+255*0.4)) for v in bc)
    base=Image.new('RGBA',(N,N),(0,0,0,0)); d=ImageDraw.Draw(base)
    pts=ring_pts(SHAPES[shape])
    # shadow
    sh=Image.new('RGBA',(N,N),(0,0,0,0)); ImageDraw.Draw(sh).polygon([(x+N*0.012,y+N*0.022) for x,y in pts],fill=(0,0,0,150))
    base.alpha_composite(sh.filter(ImageFilter.GaussianBlur(N*0.012)))
    d=ImageDraw.Draw(base); d.polygon(pts,fill=bc+(255,))
    # subtle vinyl highlight on top-left
    hl=Image.new('L',(N,N),0); ImageDraw.Draw(hl).ellipse((N*0.08,N*0.06,N*0.62,N*0.5),fill=60); hl=hl.filter(ImageFilter.GaussianBlur(N*0.06))
    mask=Image.new('L',(N,N),0); ImageDraw.Draw(mask).polygon(pts,fill=255)
    hl=Image.fromarray(np.minimum(np.array(hl),np.array(mask))); white=Image.new('RGBA',(N,N),(255,255,255,0)); white.putalpha(hl); base.alpha_composite(white)
    d=ImageDraw.Draw(base)
    rin=N*0.385; rdeco=(R+rin)/2
    if deco=='stitch':
        for i in range(40):
            a0=i*2*math.pi/40; a1=a0+2*math.pi/40*0.55
            d.line([(C+rdeco*math.cos(a0),C+rdeco*math.sin(a0)),(C+rdeco*math.cos(a1),C+rdeco*math.sin(a1))],fill=dark+(255,),width=int(N*0.008))
    elif deco=='studs':
        for i in range(12):
            a=i*2*math.pi/12; x,y=C+rdeco*math.cos(a),C+rdeco*math.sin(a); r=N*0.016
            star=[(x+(r if k%2==0 else r*0.45)*math.cos(k*math.pi/4-math.pi/2),y+(r if k%2==0 else r*0.45)*math.sin(k*math.pi/4-math.pi/2)) for k in range(8)]
            d.polygon(star,fill=light+(255,))
    elif deco=='dots':
        for i in range(30):
            a=i*2*math.pi/30; x,y=C+rdeco*math.cos(a),C+rdeco*math.sin(a); r=N*0.008; d.ellipse((x-r,y-r,x+r,y+r),fill=dark+(255,))
    elif deco=='rivets':
        for i in range(8):
            a=i*2*math.pi/8+math.pi/8; x,y=C+rdeco*math.cos(a),C+rdeco*math.sin(a); r=N*0.014
            d.ellipse((x-r,y-r,x+r,y+r),fill=dark+(255,)); d.ellipse((x-r*0.5,y-r*0.6,x+r*0.2,y-r*0.05),fill=light+(255,))
    elif deco=='double':
        for rr,w in ((R-N*0.02,int(N*0.006)),(rin+N*0.012,int(N*0.006))):
            d.ellipse((C-rr,C-rr,C+rr,C+rr),outline=dark+(255,),width=w)
    elif deco=='ticks':
        for i in range(60):
            a=i*2*math.pi/60; l=N*(0.02 if i%5==0 else 0.01)
            d.line([(C+(rdeco-l)*math.cos(a),C+(rdeco-l)*math.sin(a)),(C+(rdeco+l)*math.cos(a),C+(rdeco+l)*math.sin(a))],fill=dark+(255,),width=int(N*0.005))
    elif deco=='notch':
        for i in range(10):
            a=i*2*math.pi/10; x,y=C+R*math.cos(a),C+R*math.sin(a); r=N*0.022; d.ellipse((x-r,y-r,x+r,y+r),fill=(0,0,0,0))
    # inner art with thin dark ring
    art=flat_art(crop,hue,seed); ai=Image.fromarray(cv2.cvtColor(art,cv2.COLOR_BGR2RGB)).resize((int(rin*2),int(rin*2)),Image.LANCZOS)
    am=Image.new('L',ai.size,0); ImageDraw.Draw(am).ellipse((0,0,ai.size[0]-1,ai.size[1]-1),fill=255); ai.putalpha(am)
    d.ellipse((C-rin-N*0.01,C-rin-N*0.01,C+rin+N*0.01,C+rin+N*0.01),fill=(20,14,26,255))
    base.alpha_composite(ai,(int(C-rin),int(C-rin)))
    # cut notches through everything if notch style
    if deco=='notch':
        a_=np.array(base); 
        for i in range(10):
            a=i*2*math.pi/10; x,y=C+R*math.cos(a),C+R*math.sin(a); r=N*0.022
            yy,xx=np.ogrid[:N,:N]; a_[((xx-x)**2+(yy-y)**2)<r*r]=0
        base=Image.fromarray(a_)
    return base.resize((S,S),Image.LANCZOS)
if __name__=='__main__':
    sheet=sys.argv[1]; spec=[x.split(':') for x in sys.argv[2].split(',')]
    im=cv2.imread(sheet); cs=proc.find(im); tiles=[]
    for i,(c,(name,hue,shape,deco,border)) in enumerate(zip(cs,spec)):
        x,y,r=c; Rr=int(r*1.06); crop=im[max(0,y-Rr):y+Rr, max(0,x-Rr):x+Rr].copy()
        p=make(crop,int(hue),i,shape,deco,border); p.save(f'stick/{name}.webp',quality=88); tiles.append(p)
    g=Image.new('RGBA',(S*3+40,S*3+40),(10,9,32,255))
    for i,p in enumerate(tiles): g.alpha_composite(p,(10+(i%3)*(S+10),10+(i//3)*(S+10)))
    g.convert('RGB').save(f'stickers-{sheet}',quality=90)
