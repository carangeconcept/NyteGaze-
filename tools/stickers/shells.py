import numpy as np, cv2, grunge, sticker as st
from PIL import Image
grunge.POP=False
st.flat_art=lambda crop,hue,seed: crop   # centers are drawn directly here
def center(seed,hue):
    rng=np.random.default_rng(seed); s=420
    hsv=np.zeros((s,s,3),np.uint8); hsv[...,0]=hue; hsv[...,1]=190; hsv[...,2]=62
    im=cv2.cvtColor(hsv,cv2.COLOR_HSV2BGR)
    ray=tuple(int(x) for x in cv2.cvtColor(np.uint8([[[hue,170,105]]]),cv2.COLOR_HSV2BGR)[0,0])
    for k in range(24):
        a=k*np.pi/12+rng.uniform(-.04,.04); cv2.line(im,(s//2,s//2),(int(s/2+s*np.cos(a)),int(s/2+s*np.sin(a))),ray,2,cv2.LINE_AA)
    g=(rng.random((s,s))*30-15).astype(np.int16); im=np.clip(im.astype(np.int16)+g[...,None],0,255).astype(np.uint8)
    for _ in range(36): cv2.circle(im,(int(rng.uniform(0,s)),int(rng.uniform(0,s))),int(rng.uniform(1,3)),(200,190,220),-1)
    R=int(s/2/1.06*0.985)
    cv2.circle(im,(s//2,s//2),R,(30,20,25),26,cv2.LINE_AA); cv2.circle(im,(s//2,s//2),R,(70,175,235),14,cv2.LINE_AA)
    for _ in range(260):
        a=rng.uniform(0,2*np.pi); rr=R+rng.uniform(-7,7); cv2.circle(im,(int(s/2+rr*np.cos(a)),int(s/2+rr*np.sin(a))),int(rng.uniform(1,3)),(20,40,70),-1)
    return im
if __name__=="__main__":
    spec=["0:120:circle:dots:#9aa6ff","1:84:wavy:stitch:#5cf2d6","2:48:scallop:ticks:#c3ff57","3:26:gear:rivets:#ffcc4d","4:14:burst:dots:#ff9550",
          "5:176:octa:stitch:#ff5f7a","6:160:wavy:studs:#ff79d9","7:140:scallop:double:#bc8cff","8:104:gear:ticks:#55bfff","9:66:burst:rivets:#7dff8c","10:30:octa:studs:#ffd94a"]
    tiles=[]
    for i,sp in enumerate(spec):
        n,h,shape,deco,b=sp.split(':')
        p=grunge.make(center(200+i,int(h)),int(h),200+i,shape,deco,b); p.resize((160,160),Image.LANCZOS).save(f'stick/lv-{n}.webp',quality=86); tiles.append(p)
    S=st.S//2; g=Image.new('RGB',(S*6+70,S*2+30),(10,9,32))
    for i,p in enumerate(tiles): t=p.resize((S,S)); g.paste(t,(10+(i%6)*(S+10),10+(i//6)*(S+10)),t)
    g.save('lv-preview.png'); print('ok')
