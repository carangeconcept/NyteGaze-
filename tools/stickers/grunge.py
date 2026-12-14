import numpy as np, cv2, math
from PIL import Image, ImageDraw, ImageFilter
import sticker as st
N,C,R=st.N,st.C,st.R
def noise(seed,scale,shape=(N,N)):
    rng=np.random.default_rng(seed); s=max(2,int(shape[0]/scale))
    n=rng.random((s,s)).astype(np.float32); return cv2.resize(n,shape[::-1],interpolation=cv2.INTER_CUBIC)
POP=False
def pop(art,hue):
    hsv=cv2.cvtColor(art,cv2.COLOR_BGR2HSV).astype(np.float32)
    h,s_,v=hsv[...,0],hsv[...,1],hsv[...,2]
    bg=(s_>40)&(v<150)            # tinted background areas
    h[bg]=hue; s_[bg]=np.clip(s_[bg]*1.35+30,0,235); v[bg]=np.clip(v[bg]*1.45+12,0,170)
    return cv2.cvtColor(hsv.astype(np.uint8),cv2.COLOR_HSV2BGR)
def make(crop,hue,seed,shape,deco,border):
    rng=np.random.default_rng(seed+7)
    bc=np.array(st.hexrgb(border),np.float32)
    # knock colour back toward ink: slight desat + warm
    g=bc.mean(); bc=bc*0.82+g*0.12+np.array([12,6,-4]); bc=np.clip(bc,0,255)
    ink=(34,22,40)
    # wobbly hand-cut outline
    wob=[rng.normal(0,1) for _ in range(9)]
    def rfn(a): return st.SHAPES[shape](a)+N*0.004*sum(w*math.sin((k+3)*a+k) for k,w in enumerate(wob))/3
    pts=st.ring_pts(rfn,900)
    mask=Image.new('L',(N,N),0); ImageDraw.Draw(mask).polygon(pts,fill=255); m=np.array(mask).astype(np.float32)/255
    # fine edge chew
    chew=noise(seed+1,N/6)*0.6+noise(seed+2,N/40)*0.4
    edge=cv2.GaussianBlur(m,(0,0),N*0.004); m=((edge-0.5+ (chew-0.5)*0.35)>0).astype(np.float32)
    rin=N*0.385; rdeco=(R+rin)/2
    yy,xx=np.mgrid[:N,:N].astype(np.float32); rr=np.hypot(xx-C,yy-C)
    # base colour with ink grain + halftone shading
    col=np.ones((N,N,3),np.float32)*bc
    grain=(noise(seed+3,N/3)*0.5+rng.random((N,N)).astype(np.float32)*0.5)
    col*= (0.88+0.16*grain)[...,None]
    shade=np.clip(((xx-C)+(yy-C))/(2*R)*0.9+0.35,0,1)  # darker to bottom-right
    cell=N*0.016; gx=(xx%cell)-cell/2; gy=(yy%cell)-cell/2
    dots=(np.hypot(gx,gy)<cell*0.5*np.sqrt(shade)*0.9).astype(np.float32)
    col=col*(1-0.28*dots[...,None])
    paper=np.array([236,226,203],np.float32)
    # worn patches & scratches reveal paper
    wear=noise(seed+4,N/10)*0.7+noise(seed+5,N/50)*0.3
    worn=(wear>0.80).astype(np.float32)
    scr=np.zeros((N,N),np.uint8)
    for _ in range(14):
        a=rng.uniform(0,2*math.pi); r0=rng.uniform(rin,R); L=rng.uniform(N*0.02,N*0.09); t=a+rng.uniform(-1,1)
        x0,y0=C+r0*math.cos(a),C+r0*math.sin(a)
        cv2.line(scr,(int(x0),int(y0)),(int(x0+L*math.cos(t)),int(y0+L*math.sin(t))),255,max(1,int(N*rng.uniform(0.002,0.005))))
    worn=np.maximum(worn,scr/255.0)
    worn=cv2.GaussianBlur(worn,(0,0),1.2)
    col=col*(1-worn[...,None]*0.85)+paper*worn[...,None]*0.85
    img=np.dstack([col,m*255]).clip(0,255).astype(np.uint8)
    base=Image.fromarray(img,'RGBA')
    # decoration drawn in ink, hand-wobbly, misregistered a few px
    lay=Image.new('RGBA',(N,N),(0,0,0,0)); d=ImageDraw.Draw(lay)
    inkc=ink+(230,); off=(rng.integers(-6,7),rng.integers(-6,7))
    def P(r,a): return (C+off[0]+r*math.cos(a)+rng.normal(0,N*0.0012), C+off[1]+r*math.sin(a)+rng.normal(0,N*0.0012))
    w=int(N*0.009)
    if deco=='stitch':
        for i in range(40):
            a0=i*2*math.pi/40; d.line([P(rdeco,a0),P(rdeco,a0+2*math.pi/40*0.55)],fill=inkc,width=w)
    elif deco=='studs':
        for i in range(12):
            a=i*2*math.pi/12; x,y=P(rdeco,a); r=N*0.019
            d.polygon([(x+(r if k%2==0 else r*0.42)*math.cos(k*math.pi/4-math.pi/2+a),y+(r if k%2==0 else r*0.42)*math.sin(k*math.pi/4-math.pi/2+a)) for k in range(8)],fill=inkc)
    elif deco=='dots':
        for i in range(30):
            a=i*2*math.pi/30; x,y=P(rdeco,a); r=N*rng.uniform(0.007,0.011); d.ellipse((x-r,y-r,x+r,y+r),fill=inkc)
    elif deco=='rivets':
        for i in range(8):
            a=i*2*math.pi/8+math.pi/8; x,y=P(rdeco,a); r=N*0.015
            d.ellipse((x-r,y-r,x+r,y+r),outline=inkc,width=w); d.line([(x-r*0.6,y),(x+r*0.6,y)],fill=inkc,width=int(w*0.8))
    elif deco=='double':
        for r0 in (R-N*0.022, rin+N*0.014):
            d.line([P(r0,i*2*math.pi/300) for i in range(301)],fill=inkc,width=int(w*0.8))
    elif deco=='ticks':
        for i in range(60):
            a=i*2*math.pi/60; l=N*(0.022 if i%5==0 else 0.011); d.line([P(rdeco-l,a),P(rdeco+l,a)],fill=inkc,width=int(w*0.7))
    elif deco=='notch':
        for i in range(20):
            a=i*2*math.pi/20+math.pi/20; d.line([P(rdeco-N*0.012,a),P(rdeco+N*0.012,a)],fill=inkc,width=w)
    # ink texture: knock holes in the decoration too
    la=np.array(lay); holes=(noise(seed+6,N/30)>0.74)|(rng.random((N,N))>0.93)
    la[...,3]=np.where(holes,(la[...,3]*0.25).astype(np.uint8),la[...,3]); la[...,3]=(la[...,3]*m).astype(np.uint8)
    base.alpha_composite(Image.fromarray(la))
    if deco=='notch':
        b=np.array(base)
        for i in range(10):
            a=i*2*math.pi/10; x,y=C+R*math.cos(a),C+R*math.sin(a); b[((xx-x)**2+(yy-y)**2)<(N*0.024)**2]=0
        base=Image.fromarray(b)
    # inner rim (rough) + art
    rimw=N*0.012
    rim=Image.new('RGBA',(N,N),(0,0,0,0)); ImageDraw.Draw(rim).ellipse((C-rin-rimw,C-rin-rimw,C+rin+rimw,C+rin+rimw),fill=ink+(255,))
    base.alpha_composite(rim)
    art=st.flat_art(crop,hue,seed)
    if POP: art=pop(art,hue)
    ai=Image.fromarray(cv2.cvtColor(art,cv2.COLOR_BGR2RGB)).resize((int(rin*2),int(rin*2)),Image.LANCZOS)
    am=Image.new('L',ai.size,0); ImageDraw.Draw(am).ellipse((0,0,ai.size[0]-1,ai.size[1]-1),fill=255); ai.putalpha(am)
    base.alpha_composite(ai,(int(C-rin),int(C-rin)))
    # flat soft shadow (no gloss)
    out=Image.new('RGBA',(N,N),(0,0,0,0))
    sa=np.array(base)[...,3]; sh=np.zeros((N,N,4),np.uint8); sh[...,3]=(sa*0.45).astype(np.uint8)
    shi=Image.fromarray(sh).filter(ImageFilter.GaussianBlur(N*0.008))
    out.alpha_composite(shi,(int(N*0.008),int(N*0.014))); out.alpha_composite(base)
    return out.resize((st.S,st.S),Image.LANCZOS)
if __name__=='__main__':
    import sys, proc
    st.make=make
    sys.argv=['x','sheet1.png',"snap:95:circle:stitch:#ff6fb5,friend:0:burst:studs:#ffe14d,merch:140:scallop:dots:#7dffc9,crew:10:gear:rivets:#8fb8ff,shout:165:wavy:ticks:#b6ff5c,double:55:circle:notch:#ff9a3c,road:108:octa:rivets:#ffd27a,listener:78:scallop:double:#c9a6ff,wall:25:burst:dots:#6ff3ff"]
    im=cv2.imread('sheet1.png'); cs=proc.find(im); tiles=[]
    spec=[x.split(':') for x in sys.argv[2].split(',')]
    for i,(c,(name,hue,shape,deco,border)) in enumerate(zip(cs,spec)):
        x,y,r=c; Rr=int(r*1.06); crop=im[max(0,y-Rr):y+Rr, max(0,x-Rr):x+Rr].copy()
        p=make(crop,int(hue),i,shape,deco,border); p.save(f'stick/{name}.webp',quality=88); tiles.append(p)
    S=st.S; g=Image.new('RGBA',(S*3+40,S*3+40),(10,9,32,255))
    for i,p in enumerate(tiles): g.alpha_composite(p,(10+(i%3)*(S+10),10+(i//3)*(S+10)))
    g.convert('RGB').save('stickers-grunge.png',quality=90)
