import math
import numpy as np,pickle,re,json,os,sys
sys.argv=['x','.55']
src=open('prep.py').read().replace('agg=5','agg=9').replace("open('parts.pkl','wb')","open('leve.pkl','wb')")
exec(compile(src,'prep','exec'),{'__name__':'__main__','__file__':'prep.py'})
import pose as po,maq
d=pickle.load(open('leve.pkl','rb'));J=d['J'];roupa=pickle.load(open('roupa.pkl','rb'))
def nor(V,F):
    n=np.zeros_like(V,dtype=float);f=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]])
    for i in range(3):np.add.at(n,F[:,i],f)
    return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-9)
G=[('gluteo de fora',20),('pectoralis major',8),('clavicular part of (left|right) deltoid',9),('acromial part of (left|right) deltoid',11),('spinal part of (left|right) deltoid',12),('triceps brachii',10),('biceps brachii|brachialis',13),('carpi|brachioradialis|palmaris longus|digitorum superf|digitorum prof|pronator teres|^(left|right) extensor digitorum$',14),('latissimus',15),('(transverse|ascending) part of (left|right) trapezius|rhomboid',16),('descending part of (left|right) trapezius',17),('rectus abdominis',18),('(external|internal) oblique|abdominal oblique',19),('vastus|rectus femoris',2),('gluteus max',3),('gluteus m|tensor fa',4),('adductor (mag|lon|bre|min)|gracil|pectineus',5),('biceps femoris|semimem|semiten',6),('gastroc|soleus|calcaneal tendon',7)]
def grupo(p):
    if p['k']=='b':return 0
    for r,g in G:
        if re.search(r,p['n'],re.I) and 'sural' not in p['n']:return g
    return 1
buf=bytearray();meta={}
def put(a):
    while len(buf)%4:buf.append(0)
    o=len(buf);buf.extend(a.tobytes());return o
def pele_bin(nome,ps,gr=None):
    Vs,Ns,Ws,Fs,Gs=[],[],[],[],[];b=0
    for p in ps:
        V=p['V'].astype(float)
        for s in(1,-1):V=po.dedos(V,J,s)
        Vs.append(V);Ns.append(nor(V,p['F']));Ws.append(p['W']);Fs.append(p['F']+b);b+=len(V);Gs.append(np.full(len(V),grupo(p) if gr is None else gr))
    V=np.concatenate(Vs);N=np.concatenate(Ns);W=np.concatenate(Ws);F=np.concatenate(Fs).astype(np.uint32)
    i=np.argsort(-W,axis=1)[:,:4];w=np.take_along_axis(W,i,1);w/=w.sum(1,keepdims=True);print(nome,len(V),len(F),'peso perdido',float((1-np.take_along_axis(W,i,1).sum(1)).max()))
    meta[nome]=dict(n=len(V),t=len(F),p=put((V*16).round().astype(np.int16)),no=put(np.c_[(N*127).round(),0*N[:,0]].astype(np.int8)),bi=put(i.astype(np.uint8)),bw=put((w*255).round().astype(np.uint8)),g=put(np.concatenate(Gs).astype(np.uint8)),f=put(F))
iti=[p for p in d['parts'] if not re.search('iliotibial',p['n'])]
# grande dorsal, reto do abdomen: faltam no atlas; tirados da superficie do corpo, um pouco para dentro
import trimesh
h2=pickle.load(open('humano2.pkl','rb'));nb_=13380;vb=h2['V'][:nb_];T2=np.asarray(h2['T']);T2=T2[(T2<nb_).all(1)];wb_=h2['W'][:nb_]
ctr=vb[T2].mean(1);T2=T2[(ctr[:,2]>640)&(ctr[:,2]<1330)&(abs(ctr[:,0])<240)]
v2,f2=vb.copy(),T2
for _ in range(3):v2,f2=trimesh.remesh.subdivide(v2,f2)
us=np.unique(f2);mp=np.zeros(len(v2),int);mp[us]=np.arange(len(us));v2=v2[us];f2=mp[f2];m2=trimesh.Trimesh(v2,f2,process=True);v2,f2=np.array(m2.vertices),np.array(m2.faces)
from scipy.spatial import cKDTree as KD2
dd,ii=KD2(vb).query(v2,k=4);aa=1/(dd+.5)**2;w2=(wb_[ii]*(aa/aa.sum(1,keepdims=True))[...,None]).sum(1);bra=w2[:,6:9].sum(1)+w2[:,12:15].sum(1);nn=m2.vertex_normals
ax_=abs(v2[:,0]);zz=v2[:,2];yy=v2[:,1]
def faixa(nome,quer,fundo):
    k=quer[f2].all(1);u_=np.unique(f2[k]);q=np.zeros(len(v2),int);q[u_]=np.arange(len(u_));V=(v2-nn*fundo)[u_];W=w2[u_].copy();F=q[f2[k]]
    # borda lisa: cada ponto da beirada vai para a media dos vizinhos da beirada
    eb=np.sort(np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]],1);ub,nb2=np.unique(eb,axis=0,return_counts=True);ub=ub[nb2==1];gv=np.zeros(len(V));np.add.at(gv,ub.ravel(),1);ib=gv>0
    for _ in range(40 if 'gluteo' in nome else 0):
        sm_=np.zeros_like(V);np.add.at(sm_,ub[:,0],V[ub[:,1]]);np.add.at(sm_,ub[:,1],V[ub[:,0]]);V=V.copy();V[ib]=.5*V[ib]+.5*sm_[ib]/gv[ib][:,None]
    import fast_simplification as fs_
    if len(F)>1600:
        V1,F=fs_.simplify(V.astype(np.float32),F.astype(np.int32),target_count=1600,agg=3);W=W[KD2(V).query(V1)[1]];V=V1.astype(float)
    if 'dorsi' in nome:
        for b_ in(6,7,8,12,13,14):x_=W[:,b_]*.75;W[:,b_]-=x_;W[:,1]+=x_
    iti.append(dict(k='m',n=nome,V=V,F=np.asarray(F),W=W));print(nome,len(V),len(F),V.min(0).round(),V.max(0).round())
for s_,nm in((1,'Left'),(-1,'Right')):
    l_=v2[:,0]*s_>0
    faixa(nm+' latissimus dorsi',l_&(ax_>7)&(yy>-95+.0*zz)&(bra<.5)&(nn[:,1]>-.15)&(zz>np.maximum(925,925+(ax_-55)*1.75))&(zz<1185+ax_*.35),9)
    gomo=np.min([abs(zz-c-.06*ax_) for c in(958,1020,1080)],0)
    faixa(nm+' rectus abdominis',l_&(ax_>5)&(ax_<np.clip(40+(zz-850)*.13,40,66))&(nn[:,1]<-.3)&(yy<-120)&(zz>862)&(zz<1135-ax_*.25)&(gomo>3.2),5)
# gluteo maximo aceso por fora da roupa: uma peca lisa por lado, da superficie do corpo
for s_,nm in((1,'Left'),(-1,'Right')):
    zb_=755+np.clip(ax_-60,0,200)*.35;zt_=945-np.clip(ax_-20,0,200)*.28-np.clip(60-ax_,0,60)*.25
    faixa(nm+' gluteo de fora',(v2[:,0]*s_>0)&(ax_>9)&(ax_<158)&(nn[:,1]>.02)&(bra<.1)&(zz>zb_)&(zz<zt_),2)
# peitoral: o tronco segura quase tudo; so a ponta presa no umero acompanha o braco
for p in iti:
    if 'pectoralis major' in p['n']:
        x=p['V'][:,0].mean()>0;t=np.clip((abs(p['V'][:,0])-118)/72,0,1);t=t*t*(3-2*t)*.9;W=np.zeros_like(p['W']);W[:,1]=1-t;W[:,6 if x else 12]=t;p['W']=W
# ombro e gluteo: passagem larga e lisa entre os dois ossos, para o musculo aceso nao virar cacos
for p in iti:
    if 'deltoid' in p['n'] or 'gluteus max' in p['n']:
        V=p['V'];x=V[:,0].mean()>0;om='deltoid' in p['n'];t=np.clip((abs(V[:,0])-95)/95,0,1) if om else np.clip((860-V[:,2])/170,0,1);t=t*t*(3-2*t);W=np.zeros_like(p['W'])
        W[:,1 if om else 0]=1-t;W[:,(6 if x else 12) if om else (3 if x else 9)]=t;p['W']=W
# fecha os dedos dos ossos e dos tendoes em volta da alca, como os da pessoa
def Rx(a):
    a=math.radians(a);c,q=math.cos(a),math.sin(a);return np.array([[1,0,0],[0,c,-q],[0,q,c]])
def topo(V,alto=1):
    z=V[:,2]*alto;return V[z>=z.max()-3].mean(0)
for lado in('left','right'):
    o=8 if lado=='left' else 14;seg=[]
    for f in('index','middle','ring','little'):
        oss=[next(p['V'] for p in d['parts'] if p['n']==f'{t} phalanx of {lado} {f} finger') for t in('Proximal','Middle','Distal')]
        js=[topo(v) for v in oss]+[topo(oss[2],-1)];M=np.eye(4);seg.append((js[0]+(js[0]-js[1])*1.3,js[0],np.eye(4)))
        for i_,a in enumerate((-42,-58,-30)):
            A=np.eye(4);A[:3,:3]=Rx(a);A[:3,3]=js[i_]-Rx(a)@js[i_];M=M@A;seg.append((js[i_],js[i_+1],M.copy()))
    # leva os nos dos dedos para onde estao os da pessoa, que e quem define a alca
    pg,_=pickle.load(open('humano.pkl','rb'))['pega'][1 if lado=='left' else -1];nos=np.mean([seg[q][1] for q in(0,4,8,12)],0);alvo_=pg+[0,22,0];desl=alvo_-nos;print('mao',lado,desl.round(1));pun=J[o]
    a_=np.array([x[0] for x in seg]);b_=np.array([x[1] for x in seg]);Ms=np.array([x[2] for x in seg])
    for p in iti:
        k_=p['W'][:,o]>.5
        if not k_.any() :continue
        V=p['V'].copy();v=V[k_];ab=b_-a_;t=np.clip(((v[:,None]-a_)*ab).sum(2)/(ab**2).sum(1),0,1);D=np.linalg.norm(v[:,None]-(a_+t[...,None]*ab),axis=2)
        if p['k']=='m':w=np.exp(-((D-D.min(1,keepdims=True))/2.5)**2);perto=(D.min(1)<22)[:,None]*(not('ollicis' in p['n']))
        else:
            w=np.zeros_like(D);w[:,np.bincount(D.argmin(1),minlength=len(seg)).argmax()]=1;perto=0 if 'thumb' in p['n'] else 1
        w/=w.sum(1,keepdims=True)
        nv=(w[...,None]*(np.einsum('kij,nj->nki',Ms[:,:3,:3],v)+Ms[:,:3,3])).sum(1);V[k_]=v+(nv-v)*perto+desl*np.clip(np.linalg.norm(v-pun,axis=1)/85,0,1)[:,None];p['V']=V
pele_bin('musculos',[p for p in iti if p['k']=='m']);pele_bin('ossos',[p for p in iti if p['k']=='b'])
g=pickle.load(open('gente.pkl','rb'));meta['gente']={}
# ombro: pesos da camiseta e da pele espalhados, para a axila nao rasgar com o braco acima da cabeca
import scipy.sparse as sp_
def espalha(o,n,zmin):
    V,F,W=o['V'],o['F'],o['W'];k=len(V);e=np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]];A=sp_.coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(k,k)).tocsr();A.data[:]=1
    D=sp_.diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1));A=D@A;m=np.clip((V[:,2]-zmin)/60,0,1)*np.clip((250-abs(V[:,0]))/50,0,1)*np.clip((abs(V[:,0])-60)/50,0,1)*np.clip((1480-V[:,2])/40,0,1)
    for _ in range(n):W=W+(A@W-W)*(.7*m)[:,None]
    gola=np.clip((130-abs(V[:,0]))/35,0,1)*np.clip((V[:,2]-1330)/50,0,1)
    for b_ in(6,7,8,12,13,14):x_=W[:,b_]*gola;W[:,b_]-=x_;W[:,1]+=x_
    o['W']=W/W.sum(1,keepdims=True)
espalha(g['camiseta'],60,1080)
espalha(g['pele'],14,1080)
# pele coberta pela camiseta: um pouco para dentro, para nao furar o pano quando o ombro gira
def encolhe():
    import trimesh
    from scipy.spatial import cKDTree
    c,p=g['camiseta'],g['pele'];F=c['F'];e=np.sort(np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]],1);u,n=np.unique(e,axis=0,return_counts=True);bo=c['V'][np.unique(u[n==1])]
    N=np.array(trimesh.Trimesh(p['V'],p['F'],process=False).vertex_normals);V=p['V'];d,i=cKDTree(c['V']).query(V)
    db=cKDTree(bo).query(V)[0] if len(bo) else None
    print('bordas da camiseta',len(bo));dentro=((c['V'][i]-V)*N).sum(1)>-4
    sp,_=trimesh.sample.sample_surface(trimesh.Trimesh(c['V'],F,process=False),160000,seed=1)
    dd_,ii_=cKDTree(sp).query(V,k=24);v_=sp[ii_]-V[:,None];al=(v_*N[:,None]).sum(2);la=np.sqrt(np.maximum((v_**2).sum(2)-al**2,0))
    # coberta: ha pano logo acima da pele, na direcao da normal
    k=((la<4.5)&(al>-7)&(al<32)).any(1).astype(float);far=(d>32);k[far]=0
    d4,i4=cKDTree(c['V']).query(V,k=4);a4=1/(d4+1)**2;wc=(c['W'][i4]*(a4/a4.sum(1,keepdims=True))[...,None]).sum(1)
    br=lambda w:w[:,[6,7,8,12,13,14]].sum(1)
    k=k*np.clip((.45-abs(br(wc)-br(p['W'])))/.15,0,1)*(p['W'][:,[7,8,13,14]].sum(1)<.1)
    p['W']=p['W']+(wc-p['W'])*k[:,None]
    return -N*(k*8)[:,None]
ENC=encolhe();g['pele']['V']=g['pele']['V']+ENC
def junta(nome,ks):
    V=np.concatenate([g[k]['V'] for k in ks]);b=0;F=[]
    for k in ks:F.append(g[k]['F']+b);b+=len(g[k]['V'])
    N=np.concatenate([nor(g[k]['V'],g[k]['F']) for k in ks]);W=np.concatenate([g[k]['W'] for k in ks]);F=np.concatenate(F).astype(np.uint32);c=np.concatenate([g[k]['cor'] for k in ks]);a=np.concatenate([g[k]['act'] for k in ks]);kp=np.concatenate([g[k]['keep'] for k in ks])
    i=np.argsort(-W,axis=1)[:,:4];w=np.take_along_axis(W,i,1);w/=w.sum(1,keepdims=True);print(nome,len(V),len(F))
    meta['gente'][nome]=dict(n=len(V),t=len(F),liso=g[ks[0]]['liso'],p=put((V*16).round().astype(np.int16)),no=put(np.c_[(N*127).round(),0*N[:,0]].astype(np.int8)),bi=put(i.astype(np.uint8)),bw=put((w*255).round().astype(np.uint8)),g=put((a*255).round().astype(np.uint8)),c=put(np.c_[(c*255).round(),(kp*255).round()].astype(np.uint8)),f=put(F))
ab=pickle.load(open('/tmp/tr/w2/gente.pkl','rb'))['pele']['V'];assert ab.shape==g['pele']['V'].shape;meta['aberta']=put(((ab+ENC)*16).round().astype(np.int16))
for nome,ks in(('pele',['pele']),('camiseta',['camiseta']),('short',['short']),('meia',['meiaE','meiaD']),('tenis',['tenisE','tenisD']),('cabelo',['cabelo']),('olhos',['olhos'])):junta(nome,ks)
P=po.pose(J,po.KE);H=J[0];b=po.skin(roupa['shorts']['V'],roupa['shorts']['W'],P);c=po.skin(roupa['pele']['V'],roupa['pele']['W'],P)
AZ=b[(b[:,1]>H[1]-60)][:,2].min()+14;nb=po.qr(po.qa([1,0,0],-po.REC),np.array([0,1.,0]));tr=c[(c[:,2]>H[2]+200)&(abs(c[:,0])<150)];CD=max(((b-H)@nb).max(),((tr-H)@nb).max())-12
M=maq.monta(J,AZ,CD,pickle.load(open('humano.pkl','rb'))['pega']);mats=sorted({p['m'] for p in M});mq=[]
for g in('fixo','carro','pilha'):
    for m in mats:
        ps=[p for p in M if 'V' in p and p['g']==g and p['m']==m]
        if not ps:continue
        b=0;V=[];N=[];F=[]
        for p in ps:V.append(p['V']);N.append(p['N']);F.append(p['F']+b);b+=len(p['V'])
        V=np.concatenate(V);N=np.concatenate(N);F=np.concatenate(F).astype(np.uint32);mq.append(dict(g=g,m=m,n=len(V),t=len(F),p=put((V*8).round().astype(np.int16)),no=put(np.c_[(N*127).round(),0*N[:,0]].astype(np.int8)),f=put(F)))
cb=[p for p in M if p['g']=='cabo'][0]
meta['maquina']=mq;meta['cabo']={k:float(cb[k]) for k in('x','y','z0','z1')};meta['chao']=float(M.chao);meta['J']={str(k):[round(float(x),2) for x in v] for k,v in J.items()}
meta['c']=dict(REC=po.REC,SUB=po.SUB,PL=po.PL,JX=po.JX,T=po.T,C=po.C,KE=po.KE,KF=po.KF)
os.makedirs('/tmp/tr/p',exist_ok=True);open('/tmp/tr/p/corpo.bin','wb').write(buf);meta['pega']={str(k):[*map(float,v[0])] for k,v in pickle.load(open('humano.pkl','rb'))['pega'].items()}
json.dump(meta,open('/tmp/tr/p/corpo.json','w'))
# gabarito p/ conferir o JS
json.dump({f'{kn}|{e}':{str(o):[*map(float,q),*map(float,b)] for o,(q,a,b) in po.pose(J,kn,erro=e or None,e=1).items()} for kn in(12,55,98) for e in('','quadril','joelho')},open('gab.json','w'))
print(len(buf)/1e6,'MB')
