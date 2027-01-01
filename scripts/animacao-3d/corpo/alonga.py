# braco do tamanho do corpo do app: braco 2,2 cm mais longo; punho 3,2 cm mais perto da palma (le /tmp/tr/p, escreve /tmp/tr/t)
import json,numpy as np
m=json.load(open('/tmp/tr/p/corpo.json'));B=bytearray(open('/tmp/tr/p/corpo.bin','rb').read());J={int(k):np.array(v) for k,v in m['J'].items()};P={int(k):np.array(v) for k,v in m['pega'].items()}
u=lambda v:v/np.linalg.norm(v)
MA,MP=22.,32.
info={}
for s,o in((1,6),(-1,12)):
    d=u(J[o+1]-J[o]);h=u(P[s]-J[o+2]);info[o]=(J[o].copy(),J[o+1].copy(),J[o+2].copy(),d,h)
def mexe(p,bi,bw):
    V=np.frombuffer(B,np.int16,p[1]*3,p[0]).reshape(-1,3).astype(float)/16
    for o,(a,c,w,d,h) in info.items():
        f=lambda b:((bi==b)*bw).sum(1)
        wa,wf,wh=f(o),f(o+1),f(o+2);t=np.clip(((V-a)@d)/np.linalg.norm(c-a),0,1);V=V+((wa*t+wf+wh)*MA)[:,None]*d
    return V
def grava(off,V):
    b=(V*16).round().astype(np.int16).tobytes();B[off:off+len(b)]=b
for d in[m['musculos'],m['ossos'],*m['gente'].values()]:
    n=d['n'];bi=np.frombuffer(B,np.uint8,n*4,d['bi']).reshape(-1,4).copy();bw=np.frombuffer(B,np.uint8,n*4,d['bw']).reshape(-1,4).astype(float)/255
    if d is m['gente']['pele']:
        Va=mexe((m['aberta'],n),bi,bw);grava(m['aberta'],Va)
    V=mexe((d['p'],n),bi,bw);grava(d['p'],V)
    for o,(a,c,w,dd,h) in info.items():
        w2=w+MA*dd;s=(V-w2)@h;k=np.clip((s-MP+16)/36,0,1);k=k*k*(3-2*k)
        # troca mao por antebraco antes do punho novo
        for q in range(4):
            e=(bi[:,q]==o+2);
            if not e.any():continue
            tira=bw[:,q]*(1-k)*e
            jl=(bi==o+1).argmax(1);tem=(bi==o+1).any(1);i=np.arange(n)
            bw[i,jl]+=tira*tem;bw[:,q]-=tira*tem
            livre=~tem&e&(tira>0);f4=bw.argmin(1);g=livre&(f4!=q);bi[i[g],f4[g]]=o+1;bw[i[g],f4[g]]=tira[g];bw[g,q]-=tira[g]
    bw/=bw.sum(1,keepdims=True);B[d['bi']:d['bi']+n*4]=bi.astype(np.uint8).tobytes();B[d['bw']:d['bw']+n*4]=(bw*255).round().astype(np.uint8).tobytes()
for s,o in((1,6),(-1,12)):
    a,c,w,d,h=info[o];J[o+1]=c+MA*d;J[o+2]=w+MA*d+MP*h;P[s]=P[s]+MA*d
    print(o,'braco',np.linalg.norm(J[o+1]-J[o]).round(),'antebraco',np.linalg.norm(J[o+2]-J[o+1]).round(),'mao',np.linalg.norm(P[s]-J[o+2]).round())
m['J']={k:[round(float(x),2) for x in v] for k,v in J.items()};m['pega']={str(k):[*map(float,v)] for k,v in P.items()}
json.dump(m,open('/tmp/tr/t/corpo.json','w'));open('/tmp/tr/t/corpo.bin','wb').write(B)
