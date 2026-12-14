# Die-cut sticker PANEL frame in the badge style, for CSS border-image (9-slice).
import numpy as np, cv2, math, sys
from PIL import Image, ImageDraw, ImageFilter
def noise(rng,shape,scale):
    s=(max(2,int(shape[0]/scale)),max(2,int(shape[1]/scale))); n=rng.random(s).astype(np.float32)
    return cv2.resize(n,(shape[1],shape[0]),interpolation=cv2.INTER_CUBIC)
def hexrgb(h): h=h.lstrip('#'); return np.array([int(h[i:i+2],16) for i in (0,2,4)],np.float32)
def make(name,border,deco,edge,seed,W=520,H=360,bw=34,rad=46):
    rng=np.random.default_rng(seed); SS=2;
    border='#%02x%02x%02x'%tuple(int(v*0.64+n*0.36) for v,n in zip(hexrgb(border),(46,40,96)))  # toned down
    w,h=W*SS,H*SS; B=bw*SS; R=rad*SS
    bc=hexrgb(border); g=bc.mean(); bc=np.clip(bc*0.82+g*0.12+np.array([12,6,-4]),0,255)
    ink=np.array([34,22,40],np.float32); paper=np.array([236,226,203],np.float32)
    # outer shape: rounded rect with edge style along perimeter
    pts=[]; m=8*SS
    def rr_point(t):  # t in [0,1) along rounded-rect perimeter (approx) returns point + outward normal
        x0,y0,x1,y1=m,m,w-m,h-m; r=R
        L=[x1-x0-2*r, (math.pi/2)*r, y1-y0-2*r, (math.pi/2)*r, x1-x0-2*r, (math.pi/2)*r, y1-y0-2*r, (math.pi/2)*r]
        P=sum(L); d=t*P
        segs=[('l',(x0+r,y0),(1,0),(0,-1)),('a',(x1-r,y0+r),-math.pi/2,0),('l',(x1,y0+r),(0,1),(1,0)),('a',(x1-r,y1-r),0,math.pi/2),
              ('l',(x1-r,y1),(-1,0),(0,1)),('a',(x0+r,y1-r),math.pi/2,math.pi),('l',(x0,y1-r),(0,-1),(-1,0)),('a',(x0+r,y0+r),math.pi,1.5*math.pi)]
        for (kind,*a),ln in zip(segs,L):
            if d<=ln:
                if kind=='l': (sx,sy),(dx,dy),(nx,ny)=a; return sx+dx*d,sy+dy*d,nx,ny,P
                (cx,cy),a0,a1=a; ang=a0+(d/ln)*(a1-a0); return cx+r*math.cos(ang),cy+r*math.sin(ang),math.cos(ang),math.sin(ang),P
            d-=ln
        return x0+r,y0,0,-1,P
    P=rr_point(0)[4]; N=1400
    wob=[rng.normal(0,1) for _ in range(7)]
    for i in range(N):
        t=i/N; x,y,nx,ny,_=rr_point(t); s=t*P/SS
        off=0
        if edge=='scallop': off=-6*SS*(1-abs(math.cos(s*math.pi/28)))
        elif edge=='zig': off=-7*SS*abs(((s/22)%1)*2-1)
        elif edge=='wavy': off=-4*SS*(1+math.sin(s/14))
        elif edge=='notch': off=-(8*SS if (s%46)<9 else 0)
        off+=1.2*SS*sum(wv*math.sin((k+2)*t*2*math.pi*3+k) for k,wv in enumerate(wob))/3
        pts.append((x+nx*off,y+ny*off))
    mask=Image.new('L',(w,h),0); ImageDraw.Draw(mask).polygon(pts,fill=255); M=np.array(mask).astype(np.float32)/255
    chew=noise(rng,(h,w),40)*0.6+noise(rng,(h,w),8)*0.4
    M=((cv2.GaussianBlur(M,(0,0),1.6)-0.5+(chew-0.5)*0.3)>0).astype(np.float32)
    yy,xx=np.mgrid[:h,:w].astype(np.float32)
    # inner panel area
    inner=Image.new('L',(w,h),0); ImageDraw.Draw(inner).rounded_rectangle((B,B,w-B,h-B),radius=max(6,R-B+18*SS),fill=255); I=np.array(inner).astype(np.float32)/255
    col=np.ones((h,w,3),np.float32)*bc
    grain=noise(rng,(h,w),3)*0.5+rng.random((h,w)).astype(np.float32)*0.5; col*=(0.88+0.16*grain)[...,None]
    shade=np.clip((xx/w+yy/h)*0.6,0,1); cell=7*SS; gx=(xx%cell)-cell/2; gy=(yy%cell)-cell/2
    dots=(np.hypot(gx,gy)<cell*0.5*np.sqrt(shade)*0.9).astype(np.float32); col*=(1-0.26*dots[...,None])
    wear=noise(rng,(h,w),90)*0.7+noise(rng,(h,w),18)*0.3; worn=(wear>0.86).astype(np.float32)
    scr=np.zeros((h,w),np.uint8)
    for _ in range(12):
        x0=rng.uniform(0,w); y0=rng.uniform(0,h); L_=rng.uniform(20,90)*SS; a=rng.uniform(0,6.28)
        cv2.line(scr,(int(x0),int(y0)),(int(x0+L_*math.cos(a)),int(y0+L_*math.sin(a))),255,int(rng.uniform(2,4)))
    worn=np.maximum(worn,scr/255.0)*(1-I); worn=cv2.GaussianBlur(worn,(0,0),1.2)
    col=col*(1-worn[...,None]*0.85)+paper*worn[...,None]*0.85
    # dark panel center (semi-transparent so the app's glass look stays) + halftone + grain
    center=np.array([14,12,40],np.float32); cgrain=(noise(rng,(h,w),2)*0.5+rng.random((h,w)).astype(np.float32)*0.5)
    ccol=center*(0.85+0.3*cgrain)[...,None]
    cdots=(np.hypot(gx,gy)<cell*0.18).astype(np.float32); ccol=ccol+cdots[...,None]*np.array([40,30,70])*0.5
    out=col*(1-I[...,None])+ccol*I[...,None]
    alpha=M*255*(1-I)+I*M*205
    img=Image.fromarray(np.dstack([out,alpha]).clip(0,255).astype(np.uint8),'RGBA')
    d=ImageDraw.Draw(img)
    # ink rim + gold rim just inside the border
    r2=max(6,R-B+18*SS)
    d.rounded_rectangle((B-5*SS,B-5*SS,w-B+5*SS,h-B+5*SS),radius=r2+5*SS,outline=(34,22,40,255),width=6*SS)
    d.rounded_rectangle((B-2*SS,B-2*SS,w-B+2*SS,h-B+2*SS),radius=r2+2*SS,outline=(230,170,60,255),width=3*SS)
    # border detail along mid-border line
    lay=Image.new('RGBA',(w,h),(0,0,0,0)); dl=ImageDraw.Draw(lay); inkc=(34,22,40,225); mid=(m+B)/2
    def mpt(t):
        x,y,nx,ny,_=rr_point(t); dd=(mid-m); return x-nx*dd, y-ny*dd
    if deco=='stitch':
        n=int(P/(26*SS))
        for i in range(n): dl.line([mpt(i/n),mpt((i+.5)/n)],fill=inkc,width=3*SS)
    elif deco=='dots':
        n=int(P/(20*SS))
        for i in range(n): x,y=mpt(i/n); r=2.6*SS; dl.ellipse((x-r,y-r,x+r,y+r),fill=inkc)
    elif deco=='rivets':
        for t in [0.02,0.23,0.27,0.48,0.52,0.73,0.77,0.98]:
            x,y=mpt(t); r=5*SS; dl.ellipse((x-r,y-r,x+r,y+r),outline=inkc,width=2*SS); dl.line([(x-3*SS,y),(x+3*SS,y)],fill=inkc,width=2*SS)
    elif deco=='studs':
        n=int(P/(60*SS))
        for i in range(n):
            x,y=mpt(i/n); r=6*SS
            dl.polygon([(x+(r if k%2==0 else r*.42)*math.cos(k*math.pi/4-math.pi/2),y+(r if k%2==0 else r*.42)*math.sin(k*math.pi/4-math.pi/2)) for k in range(8)],fill=inkc)
    elif deco=='ticks':
        n=int(P/(14*SS))
        for i in range(n):
            x,y,nx,ny,_=rr_point(i/n); dd=mid-m; L_=(5 if i%5 else 9)*SS
            dl.line([(x-nx*(dd-L_/2),y-ny*(dd-L_/2)),(x-nx*(dd+L_/2),y-ny*(dd+L_/2))],fill=inkc,width=2*SS)
    la=np.array(lay); holes=(noise(rng,(h,w),12)>0.74)|(rng.random((h,w))>0.93); la[...,3]=np.where(holes,(la[...,3]*0.25).astype(np.uint8),la[...,3])
    img.alpha_composite(Image.fromarray(la))
    a=np.array(img); a[...,3]=(a[...,3]*M).astype(np.uint8); img=Image.fromarray(a)
    sh=Image.new('RGBA',(w,h),(0,0,0,0)); sa=np.zeros((h,w,4),np.uint8); sa[...,3]=(M*120).astype(np.uint8)
    sh=Image.fromarray(sa).filter(ImageFilter.GaussianBlur(6*SS)); fin=Image.new('RGBA',(w,h),(0,0,0,0)); fin.alpha_composite(sh,(0,5*SS)); fin.alpha_composite(img)
    fin=fin.resize((W,H),Image.LANCZOS); fin.save(f'frames/{name}.png',optimize=False)
if __name__=='__main__':
    for spec in sys.argv[1:]:
        n,b,dc,e,sd=spec.split(':'); make(n,b,dc,e,int(sd))
    print('ok')
