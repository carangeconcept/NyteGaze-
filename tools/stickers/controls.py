import numpy as np, cv2, grunge, sticker as st, shells
from PIL import Image
grunge.POP=False
st.flat_art=lambda crop,hue,seed: crop
CREAM=(196,226,240)  # BGR cream ink
def ink(im,draw,seed):
    rng=np.random.default_rng(seed); m=np.zeros(im.shape[:2],np.uint8); draw(m)
    m=cv2.GaussianBlur(m,(0,0),1.5)
    n=cv2.resize(rng.random((60,60)).astype(np.float32),(m.shape[1],m.shape[0]))
    m=((m/255.0-(n-0.5)*0.25)>0.5).astype(np.float32)
    speck=(rng.random(m.shape)>0.92)&(m>0); m[speck]=0.55
    out=im.astype(np.float32)*(1-m[...,None])+np.array(CREAM,np.float32)*m[...,None]
    return out.astype(np.uint8)
s=420; c=s//2
def play(m): cv2.fillPoly(m,[np.array([[c-55,c-80],[c-55,c+80],[c+85,c]])],255)
def pause(m): cv2.rectangle(m,(c-70,c-80),(c-22,c+80),255,-1); cv2.rectangle(m,(c+22,c-80),(c+70,c+80),255,-1)
def nxt(m): cv2.fillPoly(m,[np.array([[c-80,c-75],[c-80,c+75],[c+40,c]])],255); cv2.rectangle(m,(c+45,c-75),(c+80,c+75),255,-1)
def prv(m): cv2.fillPoly(m,[np.array([[c+80,c-75],[c+80,c+75],[c-40,c]])],255); cv2.rectangle(m,(c-80,c-75),(c-45,c+75),255,-1)
spec=[("p-play",play,135,"circle","dots","#9c7bff"),("p-pause",pause,150,"circle","stitch","#ff7ae6"),
      ("p-next",nxt,96,"scallop","ticks","#5ce8ff"),("p-prev",prv,40,"scallop","ticks","#ffd25c")]
tiles=[]
for i,(n,fn,h,shape,deco,b) in enumerate(spec):
    art=ink(shells.center(300+i,h),fn,300+i)
    p=grunge.make(art,h,300+i,shape,deco,b); p.resize((160,160),Image.LANCZOS).save(f'stick/{n}.webp',quality=86); tiles.append(p)
S=st.S//2; g=Image.new('RGB',(S*4+50,S+20),(10,9,32))
for i,p in enumerate(tiles): t=p.resize((S,S)); g.paste(t,(10+i*(S+10),10),t)
g.save('ctrl-preview.png'); print('ok')
