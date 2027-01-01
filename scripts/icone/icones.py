# Gera os ícones do app a partir da pessoa em 3D (quadro de 1400 px, fundo transparente).
from PIL import Image, ImageDraw
import numpy as np, sys
U=2.8
a=np.array(Image.open(sys.argv[2]).convert('RGBA'))
# sem os postes: a barra segue reta até a beirada
a[:, :int(66*U)]=0; a[:, int(434*U):]=0
y0,y1=int(112*U),int(146*U)
for x in range(0,int(100*U)): a[y0:y1,x]=a[y0:y1,int(102*U)]
for x in range(int(402*U),1400): a[y0:y1,x]=a[y0:y1,int(400*U)]
a[:y0,:int(100*U)]=0; a[:y0,int(400*U):]=0
p=Image.fromarray(a)
def luz(n):
    y,x=np.mgrid[0:n,0:n]/n; d=np.clip(np.hypot(x-.5,y-.46)/.66,0,1)[...,None]
    c=np.array([0x35,0x90,0x79])*(1-d)+np.array([0x0B,0x2F,0x2A])*d
    return Image.fromarray(np.dstack([c,np.full((n,n),255)]).astype('uint8'),'RGBA')
def icone(lado,cx,cy,l,raio):
    n=1024; f=luz(n); b=p.crop((int((cx-l/2)*U),int((cy-l/2)*U),int((cx+l/2)*U),int((cy+l/2)*U))).resize((n,n),Image.LANCZOS); f.alpha_composite(b)
    if raio:
        m=Image.new('L',(n,n),0); ImageDraw.Draw(m).rounded_rectangle((0,0,n-1,n-1),raio*n/512,fill=255); f.putalpha(m)
    return f.resize((lado,lado),Image.LANCZOS)
D=sys.argv[1]
icone(192,250,232,368,112).save(D+'/icon-192.png',optimize=True); icone(512,250,232,368,112).save(D+'/icon-512.png',optimize=True)
icone(64,250,205,330,112).save(D+'/icon-64.png',optimize=True)
icone(512,250,235,450,0).convert('RGB').save(D+'/icon-maskable-512.png',optimize=True); icone(180,250,232,368,0).convert('RGB').save(D+'/apple-touch-icon.png',optimize=True)
