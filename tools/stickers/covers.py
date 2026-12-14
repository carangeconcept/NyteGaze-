import cv2, proc, grunge
from PIL import Image
grunge.POP=True
im=cv2.imread('sheet3.png'); cs=proc.find(im); x,y,r=cs[2]; Rr=int(r*1.06); crop=im[y-Rr:y+Rr,x-Rr:x+Rr].copy()
spec=[(150,"wavy","stitch","#ff6fd0"),(100,"burst","dots","#56c2ff"),(128,"scallop","studs","#a48bff"),(70,"gear","ticks","#6dffa0"),(14,"octa","rivets","#ff9b4a"),(30,"circle","double","#ffd84a")]
for i,(h,sh,dc,b) in enumerate(spec):
    grunge.make(crop,h,400+i,sh,dc,b).resize((200,200),Image.LANCZOS).save(f'stick/cover-{i}.webp',quality=86)
print('ok')
