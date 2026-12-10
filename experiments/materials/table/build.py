# Compiler for a frozen circuit on observation rows. There is no data argument.
def build():
    D=1320;blocks=[];live=[False]*D
    def stage(rule=(1,0,0,0)):blocks.append((rule,[]))
    def layer(act='identity',g=True):blocks[-1][1].append([act,g,[],{},np.zeros(D)])
    def L():return blocks[-1][1][-1]
    def x(i,a=1.):return [(i,a)]
    def b(a):return x(-1,a)
    def sc(e,a):return [(i,c*a) for i,c in e]
    def bias(v,out):
        for i,a in out:L()[4][i]+=a*v;live[i]=True
    def unit(e,out,gate=None):
        if gate is None:gate=b(1.)
        k=(tuple(e),tuple(gate));u=L()[3]
        if k not in u:u[k]=[]
        u[k].extend(out)
        for i,a in out:live[i]=True
    def lin(e,out):
        if L()[0]=='identity':unit(e,out)
        elif L()[1] and L()[0]=='relu':unit(b(1.),out,e)
        elif L()[0]=='relu':unit(e,out);unit(sc(e,-1.),sc(out,-1.))
        elif L()[1] and L()[0]=='sigmoid':unit(b(0.),out,sc(e,2.))
        else:raise ValueError('linear scratch in nonlinear layer')
    def clear(seq):
        for i in seq:
            if live[i]:lin(x(i),x(i,-1.));live[i]=False
    def head(q,k,v,o):
        L()[2].append((q,k,v,o))
        for z in o:
            for i,a in z:live[i]=True
    def sel(flag,v,o):head([b(1.)],[x(flag,256.)],v,o)
    def pivot(v,o):head([x(4,2.),b(1.)],[x(2,96.),x(3,-96.)],v,o)
    def vec(seq):return [x(i) for i in seq]
    def grid(lo,hi,s):return [2.**(i/s) for i in range(lo*s,hi*s+1)]
    # Continuous piecewise linear or midpoint-quadratic interpolation. Argument
    # reversal prevents tiny-knot inverse-power hinges interfering at large inputs.
    def piece(e,kn,fn,out,rev=False,quad=False):
        sg=-1 if rev else 1;ks=[-k for k in reversed(kn)] if rev else kn;ez=sc(e,sg);sl=0.;cv=0.
        bias(fn(sg*ks[0]),out)
        for j,k in enumerate(ks):
            if j+1<len(ks):
                h=ks[j+1]-k;f0=fn(sg*k);f1=fn(sg*ks[j+1]);c=2*(f1+f0-2*fn(sg*(k+.5*h)))/(h*h) if quad else 0.;a=(f1-f0)/h-c*h
            else:h=0.;a=0.;c=0.
            s=ez+b(-k);da=a-sl;dc=c-cv
            if quad:unit(s,out,b(da)+sc(s,dc))
            else:unit(s,sc(out,da))
            sl=a+2*c*h;cv=c
    def recip(u):return 1/u
    def irt(u):return 1/math.sqrt(u)
    def rg(st,ln):return list(range(st,st+ln))
    def flat(mat):return [i for v in mat for i in v]
    O,Q,POS,PSQ,CLK,N,NI,HEAT,FD,DIM,YON,Y,LOW,HIGH,TP,TM,MP,MM,AJ,DL=range(20)
    pos=rg(20,65);local=89;avloc=90;cut=91;hot=rg(92,3);frep=95;sizes=[16,32,64]
    z=rg(96,32);ct=rg(128,33);tmp=rg(161,33);rank=rg(194,33);ux=rg(227,32);sq=rg(259,32)
    stat=rg(291,128);avg=rg(419,128);yy=547;srel=rg(548,32);wt=rg(580,32);iwt=612;w=rg(613,32)
    vf,mass,sj,cj,s2,e1,e2,e3,va,de,rat,rprod=[rg(259+32*i,32) for i in range(12)]
    hf=rg(161,32);hms=1301;ihr=1302;hnorm=1303
    phi=rg(259,256);psi=rg(645,256);zw=rg(901,32);uw=rg(933,32);nnl,nnu,sw=965,966,967
    bh=rg(516,65);bl=rg(968,65);bu=rg(1033,65);ba=rg(1098,65);pr=rg(1163,65);ps=rg(1228,65)
    pq=1293;selfs=rg(1294,5)+[1304];ipr=1299;ips=1300;pqh=1305;rerr=rg(1306,2)
    C=[rg(96+65*m,65) for m in range(8)];B=[rg(616+65*m,65) for m in range(8)]
    res=[rg(1136+3*m,3) for m in range(8)];pivres=[rg(1160+3*m,3) for m in range(8)]
    dg,pdg,col,iv,gn,err,dt,esq=[rg(1184+8*i,8) for i in range(8)]
    ker=[0,0,0,1,1,1,2,2];noise=[2.**-14,.125,2.,2.**-9,.125,1.5,1/32,2/3];dex=[max(0,math.ceil(-math.log2(a))) for a in noise]
    stage();layer('relu',False)
    sel(Q,vec([POS,85,86,87,88]),vec([N,NI,HEAT,AJ,DL]))
    for sg,anchor in [(1,LOW),(-1,HIGH)]:head([b(1.)],[x(Y,-256.*sg)+x(Q,-4096.)],[x(Y,sg)],[x(anchor,1.25)])
    for h in z:unit(x(h,-1)+b(-12.),x(h));unit(x(h)+b(-12.),x(h,-1))
    unit(b(32.)+x(N,-1.),x(hot[0],1/16)+x(hot[1],-1/16));unit(x(N)+b(-32.),x(hot[2],1/32)+x(hot[1],-1/32));bias(1.,x(hot[1]));lin(x(N,-7/8),x(cut))
    # Empirical ranks and counts of approximately equal measurements.
    stage((0,1,0,0));layer('relu');pivot(vec(z+[Y]),vec(tmp))
    for j,(h,p,c) in enumerate(zip(z+[Y],tmp,ct)):
        a=x(h,32768.)+x(p,-32768.)
        if j<32:unit(a+b(1.),x(c));unit(a+b(-1.),x(c,-1.));bias(-1.,x(c))
        else:
            for sg in [-1.,1.]:
                v=sc(a,sg);out=x(c,sg)+x(local,-1.);unit(v,out);unit(v+b(-1.),sc(out,-1.))
            bias(1.,x(local))
    clear(tmp);bias(1.,x(CLK))
    # Integrated split features with cut masses based on a tempered RSS ratio.
    stage((15,0,0,0));layer('tanh')
    for j in range(32):
        e=x(ct[j],8.)+x(cut,-8.);unit(e,x(sj[j]));unit(e,x(cj[j]),x(Y))
    layer()
    for h,d in zip(sj,s2):unit(x(h),x(d),x(h))
    layer();sel(O,vec(sj+cj+s2),vec(e1+e2+e3))
    for j in range(32):
        out=x(va[j])+x(de[j]);lin(x(e3[j]),out);unit(x(e1[j]),sc(out,-1),x(e1[j]));unit(x(e2[j]),x(de[j],-1),x(e2[j]));lin(x(NI),x(de[j]))
    layer('relu');kn=grid(-6,1,2);slopes=[(recip(kn[i+1])-recip(kn[i]))/(kn[i+1]-kn[i]) for i in range(len(kn)-1)]
    for j in range(32):
        lin(x(va[j],1/kn[-1]),x(rat[j]));old=0.
        for t,k in reversed(list(enumerate(kn))):
            slope=-slopes[t-1] if t>0 else 0.;unit(b(k)+x(de[j],-1),x(rat[j],slope-old),x(va[j]));old=slope
    layer()
    for j in range(32):unit(x(rat[j]),x(mass[j]),x(rat[j]));unit(x(rat[j]),x(rprod[j]),x(sj[j]))
    layer()
    for j in range(32):unit(x(rprod[j]),x(vf[j]),x(rat[j]))
    clear(sj+cj+s2+e1+e2+e3+va+de+rat+rprod);lin(x(N,1/8),x(cut))
    stage();layer()
    for h in mass:unit(x(h),x(hms),x(h))
    layer('relu');piece(x(hms),grid(-16,38,2),irt,x(ihr),True,True)
    unit(x(local)+b(-1),x(avloc));unit(x(local)+b(-2),x(avloc,-1))
    layer()
    for h,v in zip(hf,vf):unit(x(v),x(h,math.sqrt(3)),x(ihr))
    clear(vf+mass)
    for h,c in zip(rank,ct):unit(x(c),x(h,math.sqrt(3.)),x(NI))
    for j in range(32):unit(x(z[j]),x(stat[j]),x(z[j]));unit(x(z[j]),x(stat[32+j]),x(Y))
    unit(x(Y),x(yy),x(Y))
    layer('relu')
    for j in range(32):
        a=z[j];r=rank[j];u=ux[j];lin(x(a,.5)+x(r,.5),x(u));unit(x(a)+b(-3),x(u,-.5));unit(x(a,-1)+b(-3),x(u,.5))
        bias(-1.,x(sq[j]));unit(x(r)+b(2.),x(sq[j]),x(r));lin(x(r,-2.),x(sq[j]))
    for sg,anchor,t in [(1,LOW,TP),(-1,HIGH,TM)]:piece(x(Y,sg)+x(anchor,-1),grid(-6,5,4),math.log,x(t),True,True)
    layer()
    for j in range(32):unit(x(rank[j]),x(stat[64+j]),x(rank[-1]));unit(x(sq[j]),x(stat[96+j]),x(rank[-1]))
    layer();sel(O,vec(stat+[yy,TP,TM,avloc]),vec(avg+[YON,MP,MM,frep]));clear([local,avloc])
    for j in range(32):
        for k,c in [(1,.5),(2,.5),(3,.4)]:unit(x(avg[32*k+j]),x(srel[j],c),x(avg[32*k+j]))
    layer('relu',False);piece([(h,1.) for h in avg[:32]],list(range(1,33)),lambda u:.5/u,x(FD),True)
    layer('relu')
    for j in range(32):unit(x(avg[j]),x(wt[j]),x(FD));unit(x(srel[j])+x(NI,-1.5),x(wt[j],2.))
    layer('relu');piece([(h,1.) for h in wt],grid(-9,7,6),recip,x(iwt),True,True)
    layer()
    for j in range(32):unit(x(wt[j]),x(w[j]),x(iwt));unit(x(avg[j]),x(zw[j]),x(z[j]))
    clear(phi)
    layer('sin',False)
    for k in range(4):
        for c in range(2):
            for j in range(32):unit(x(ux[j],.75*(k+1))+b(c*math.pi/2),x(phi[(2*k+c)*32+j]))
    layer();fco=[math.exp(-.5*(.85*.75*k)**2) for k in range(1,5)]
    for i in range(256):unit(x(phi[i]),x(psi[i],fco[i//64]/sum(fco)),x(w[i%32]))
    for j in range(32):unit(x(zw[j]),x(zw[j]),x(w[j],.5)+x(FD)+b(-1));unit(x(ux[j]),x(uw[j]),x(w[j]));lin(x(w[j]),x(sw))
    layer();clear(bh)
    for j in range(32):unit(x(zw[j]),x(nnl),x(z[j]));unit(x(uw[j]),x(nnu),x(ux[j]));unit(x(hf[j]),x(hnorm),x(hf[j]))
    # Central differences give centered inner products (fourth order for the
    # least regularized system). Restore each row shift via its self inner product.
    layer()
    for h,(qv,kv,dest) in enumerate([(zw,z,bl),(uw,ux,bu),(psi,phi,ba),(hf,hf,bh)]):
        for eps,c in ([(2.**-15,-1/3),(2.**-16,4/3)] if h==0 else [(2.**-19,1.)]):
            for s in [1,-1]:head([x(g,s*eps) for g in qv],vec(kv),vec(pos),[x(g,c*s*.5/eps) for g in dest])
    for r,qv,kv,nrm,dest,atq in [(1.125,uw,ux,nnu,pr,pq),(.75,hf,hf,hnorm,ps,pqh)]:head([x(h,1/(r*r)) for h in qv]+[b(-.5/(r*r))],vec(kv)+[x(nrm)],vec(pos+[Q]),vec(dest+[atq]))
    for a,di in zip([bl,bu,ba,pr,ps,bh],selfs):
        for j in range(65):unit(x(pos[j]),x(di),x(a[j]))
    layer('relu')
    for a,di,nrm in [(bl,selfs[0],nnl),(bu,selfs[1],nnu),(ba,selfs[2],sw),(bh,selfs[5],hnorm)]:
        for j in range(65):unit(x(N)+b(1.),x(a[j]),x(a[j])+x(di,-1.));lin(x(nrm)+x(a[j],-1),x(a[j]))
    for di,out in zip(selfs[3:5],[ipr,ips]):piece(x(di),grid(-7,0,5),recip,x(out),True,True)
    layer()
    for di,v,e in zip(selfs[3:5],[ipr,ips],rerr):bias(1.,x(e));unit(x(di),x(e,-1),x(v))
    layer()
    for v,e in zip([ipr,ips],rerr):unit(x(v),x(v),x(e));unit(x(e),x(e),x(e)+b(-1))
    layer()
    for v,e in zip([ipr,ips],rerr):unit(x(v),x(v),x(e))
    clear(rerr)
    sm=rg(259,65);ro=rg(324,65)
    layer();clear(sm+ro)
    for j in range(65):
        lin(x(bl[j],.60)+x(ba[j],.40),x(sm[j]));unit(x(bu[j]),x(sm[j],.12),x(bu[j]));unit(x(pr[j]),x(sm[j],.60)+x(ro[j],.12),x(ipr))
        lin(x(bh[j],.50),x(ro[j]));unit(x(ps[j]),x(ro[j],.75),x(ips))
    unit(x(pq),x(local),x(ipr));unit(x(pqh),x(cut),x(ips));lin(x(cut),x(cut,-1))
    # Shifted sweep tableau, with the true diagonal carried separately.
    layer();clear(flat(C)+flat(B)+flat(res)+flat(pivres)+dg+pdg+col+iv+gn+err+dt+esq+[CLK]);unit(x(local),x(local),x(cut)+b(-1.))
    for m,k in enumerate(ker):
        bias(1.,x(dt[m]))
        for j in range(65):
            d=x(C[m][j]);lin(x([bl,sm,ro][k][j])+b(4.),d);lin(x(pos[j]),sc(d,noise[m]-1));unit(x(pos[j]),d,x(Q))
        for s,e in enumerate([x(Y),x(TP)+x(MP,-1),x(TM)+x(MM,-1)]):unit(x(O),x(res[m][s]),e)
    layer();sel(O,[x(local)],[x(avloc)])
    for m in range(8):
        lin(x(O),x(dg[m]))
        for h,p in zip(C[m],pos):unit(x(p),x(dg[m]),x(h))
    stage((0,1,0,0));layer('relu');pivot(vec(flat(C)+flat(res)+dg),vec(flat(B)+flat(pivres)+pdg))
    for m in range(8):
        for h,p in zip(B[m],pos):unit(x(p),x(col[m]),x(h))
        piece(x(pdg[m]),grid(-16,9,2),recip,x(iv[m]),True,True)
        c=2.**dex[m];unit(x(pdg[m])+b(-noise[m]),x(dt[m],c),x(dt[m]));lin(x(dt[m],c*noise[m]-1),x(dt[m]))
    layer()
    for m in range(8):bias(1.,x(err[m]));unit(x(pdg[m]),x(err[m],-1),x(iv[m]));unit(x(col[m]),x(gn[m]),x(iv[m]))
    layer()
    for m in range(8):unit(x(gn[m]),x(gn[m]),x(err[m]));unit(x(err[m]),x(esq[m]),x(err[m]))
    layer()
    for m in range(8):unit(x(gn[m]),x(gn[m]),x(esq[m]))
    layer()
    for m in range(8):
        for h,p in zip(C[m]+res[m]+[dg[m]],B[m]+pivres[m]+[col[m]]):unit(x(gn[m]),x(h,-1),x(p))
    clear(flat(B)+flat(pivres)+pdg+iv+gn+err+col+esq);bias(1.,x(CLK))
    # Leave-one-out and query conditionals. Number 8 is the analytic intercept-only model.
    rq=rg(616,24);vq=rg(640,8);prec=rg(96,9);vroot=rg(105,9);iroot=rg(114,9);bet=rg(1306,8)
    draws=rg(132,27);zz=rg(159,27);cv=rg(186,27);forms=rg(213,27);energy=rg(240,27);decoded=rg(267,27);cabs=rg(294,27)
    me=rg(666,27);mae=rg(693,27);logcrit=rg(321,27);logits=rg(348,27);probs=rg(375,27);means=[[],x(MP),x(MM)];tobs=[x(Y),x(TP),x(TM)]
    vi=rg(648,8);zi=rg(656,8);vim=rg(720,8);zim=rg(728,8);vd=rg(1102,8);ed=rg(1110,8);miss=rg(1118,8);dsum=1126;dvar=1127;ev=1128
    stage();layer();sel(Q,vec(flat(res)+dg),vec(rq+vq));clear(prec)
    for m in range(8):
        unit(x(O),x(prec[m]),b(2.)+x(dg[m],-1));lin(x(Q),x(prec[m]));
        for nn,h in zip(sizes,hot):unit(x(h),x(bet[m]),x(C[m][nn]))
    lin(b(1)+x(AJ,-1),x(prec[8]))
    layer('relu');clear(vroot+iroot)
    for m in range(9):
        piece(x(prec[m]),grid(-10,16,2),irt,x(iroot[m]),True,True);ve=x(vq[m]) if m<8 else b(1.)+x(AJ);piece(ve,grid(-15,12,1),math.sqrt,x(vroot[m]),True,True)
    layer();clear(zz+energy+vi)
    for i in range(27):
        m,s=divmod(i,3);t=tobs[s]+sc(means[s],-1);a=x(res[m][s]) if m<8 else t;unit(a,x(zz[i]),x(iroot[m]));unit(a,x(energy[i]),t)
        if m<8 and s==0:unit(x(iroot[m]),x(vi[m]),x(iroot[m]))
    layer();clear(cv+forms+zi)
    for i in range(27):
        m,s=divmod(i,3);unit(x(zz[i]),x(cv[i],-1),x(iroot[m]));lin(tobs[s],x(cv[i]));unit(x(zz[i]),x(forms[i]),x(vroot[m]));lin(means[s]+(x(rq[i],-1) if m<8 else b(0.)),x(forms[i]))
        if m<8 and s==0:unit(x(zz[i]),x(zi[m]),x(zz[i]))
    # exp by scaling, a fifth-degree Taylor polynomial and repeated squaring.
    ta,ta2,ta4,ep=[rg(440+36*j,36) for j in range(4)];links=[]
    layer('relu',False);clear(ta+draws+decoded)
    for src,dst in [(cv,decoded),(forms,draws)]:
        for i,(h,d) in enumerate(zip(src,dst)):
            s=i%3
            if s==0:lin(x(h),x(d))
            else:
                a=ta[len(links)];sg=1 if s==1 else -1;links.append((d,sg));lin(x([Y,LOW,HIGH][s],sg),x(d));bias(-1.,x(a));unit(x(h)+b(16.),x(a,1/16));unit(x(h)+b(-2.75),x(a,-1/16))
    layer();clear(ta2)
    for a,d in zip(ta,ta2):unit(x(a),x(d),x(a))
    layer();clear(ta4)
    for a,d in zip(ta2,ta4):unit(x(a),x(d),x(a))
    layer();clear(ep)
    for a,a2,a4,d in zip(ta,ta2,ta4,ep):lin(b(1.)+x(a),x(d));unit(x(a2),x(d),b(.5)+x(a,1/6));unit(x(a4),x(d),b(1/24)+x(a,1/120))
    stage((4,0,0,0));layer()
    for d in ep:unit(x(d),x(d),x(d)+b(-1.))
    stage();layer('relu',False);clear(cabs);decode_term={}
    for h,(d,sg) in zip(ep,links):
        if d in decoded:decode_term[d]=x(h,sg)
        else:lin(x(h,sg),x(d))
    for h,d in zip(decoded,cabs):
        e=x(h)+decode_term.get(h,[])+x(Y,-1);unit(e,x(d));unit(sc(e,-1),x(d))
    # Take log after multiplying the pivots, avoiding a sum of order-dependent
    # interpolation errors. Share range reduction with energy, loss and leverage.
    va0,va1,ts,bit,acc=[rg(744+62*j,62)+extra for j,extra in enumerate([rg(1160,16),rg(1176,8)+rg(1192,8),rg(1200,16),rg(1216,16),rg(1232,16)])]
    pw=rg(1054,10);li=1064;coef=rg(1065,16)
    layer('relu',False);sel(O,vec(energy+cabs+vi+zi),vec(me+mae+vim+zim));clear(va0+va1+ts+bit+acc+pw+[li]+vd+ed)
    for m in range(8):
        lin(x(dt[m]),x(va0[m]));unit(x(me[3*m])+x(zim[m],-1),x(ed[m]));unit(x(vq[m])+x(vim[m],-2),x(vd[m]))
        for v,j,c in [(vq[m],62+m,2.**16),(vim[m],70+m,2.**17)]:bias(1.,x(va0[j]));unit(x(v,c)+b(-1.),x(va0[j]))
    clear(dt)
    for i in range(27):
        for ptr,src,shift in [(8,me,22),(35,mae,28)]:bias(1.,x(va0[ptr+i]));unit(x(src[i],2.**shift)+b(-1.),x(va0[ptr+i]))
    for i,d in enumerate(pw):bias(2.**(-2**(9-i)),x(d))
    bias(512*math.log(2),x(li))
    stage((5,0,0,0))
    for src,dst in [(va0,va1),(va1,va0)]:
        layer()
        for a,t in zip(src,ts):bias(-1.,x(t));unit(x(a),x(t),x(pw[0]))
        layer('tanh',False)
        for t,h in zip(ts,bit):bias(.5,x(h));unit(x(t,2.**61)+b(64.),x(h,.5))
        layer()
        for a,t,h,d,l in zip(src,ts,bit,dst,acc):unit(x(a),x(d),b(1.)+x(h,-1));unit(x(h),x(d),x(t)+b(1.));unit(x(h),x(l),x(li))
        clear(src+ts+bit);lin(x(li,-.5),x(li))
        for a,d in zip(pw[1:],pw[:-1]):lin(x(a)+x(d,-1),x(d))
    stage();layer();clear(coef)
    for a,d in zip(va0,va1):lin(x(a,2/3)+b(-1.),x(d))
    clear(va0)
    for k,d in zip(range(16,0,-1),coef):bias((-1.)**(k+1)/k,x(d))
    stage((16,0,0,0));layer()
    for t,d in zip(ts,va1):unit(x(t),x(t),x(d)+b(-1.));lin(x(coef[0]),x(t))
    for a,d in zip(coef[1:],coef[:-1]):lin(x(a)+x(d,-1),x(d))
    stage();layer()
    for a,t,d,l in zip(va0,ts,va1,acc):unit(x(t),x(a),x(d));lin(x(l)+b(math.log(1.5)),x(a))
    layer();clear(logcrit+miss)
    for i in range(27):
        m,s=divmod(i,3);e=x(va0[8+i],.25)+x(va0[35+i],.5)+b(-(.25*22+.5*28)*math.log(2))+sc(means[s],.5)
        if m<8:e=e+b(-.25*dex[m]*math.log(2));unit(x(va0[m]),x(logcrit[i],.25),x(NI))
        else:e=e+x(DL,.25)
        lin(e+(x(NI,.5*math.log(15)) if m in [6,7] else []),x(logcrit[i]))
    for m in range(8):unit(x(ed[m]),x(miss[m]),x(vd[m]))
    layer();clear(logits)
    for i in range(27):unit(x(logcrit[i]),x(logits[i],-1),x(HEAT));bias(0. if i%3==0 else -math.log(4.),x(logits[i]))
    # In a linear average of transported labels a low-weight but extraordinarily
    # diffuse extrapolator could otherwise dominate. Discount excess variance
    # compared with this expert's own typical held-out variance.
    layer('relu',False)
    for m in range(8):unit(x(va0[62+m])+x(va0[70+m],-1),[(d,-1.) for d in logits[3*m:3*m+3]])
    src=logits;base=402
    while len(src)>1:
        layer('relu',False);nxt=[]
        for k in range(0,len(src),2):
            if k+1==len(src):nxt.append(src[k])
            else:
                d=base;base+=1;clear([d]);lin(x(src[k]),x(d));unit(x(src[k+1])+x(src[k],-1),x(d));nxt.append(d)
        src=nxt
    layer('relu',False);clear(probs)
    for i in range(27):piece(x(logits[i])+x(src[0],-1),[-40.,-20.,-14.,-10.,-8.,-6.]+[j*.375 for j in range(-14,1)],math.exp,x(probs[i]))
    dyn,isz,ilocal,samp,ws,wsavg,bdyn,bg,bavg,bcent,bgrp,vpos,vavg,iws,ivs,alpha,yt2=rg(428,17)
    psum=1133;ee=rg(1134,2)
    layer('relu');clear([dyn,bdyn,isz,ilocal,dsum,psum])
    for i,(h,p) in enumerate(zip(draws,probs)):
        unit(x(p),x(dyn),x(h));unit(x(p),x(bdyn),x(bet[i//3] if i//3<8 else NI))
        if i%3==0 and i//3<8:unit(x(p),x(dsum),x(miss[i//3]))
    epv=[(h,1.) for h in probs];lin(epv,x(psum));piece(epv,grid(-1,5,6),recip,x(isz),True,True);piece(x(avloc)+x(NI,3),grid(-6,1,6),recip,x(ilocal),True,True)
    layer();clear(ee)
    for e,v,u in zip(ee,[isz,ilocal],[x(psum),x(avloc)+x(NI,3)]):bias(1.,x(e));unit(x(v),x(e,-1),u)
    layer()
    for e,v in zip(ee,[isz,ilocal]):unit(x(e),x(v),x(v))
    clear(ee)
    layer();clear([samp,ws,bg,wsavg,bavg,dvar]);unit(x(dsum),x(dvar),x(isz));unit(x(dyn),x(samp),x(isz));unit(x(bdyn),x(bg),x(isz));bias(1.,x(ws));unit(x(local),x(ws),x(ilocal))
    # Conditional atoms: pool signed influences within tied-response groups
    # before taking the positive part and normalizing.
    layer();sel(O,vec([ws,bg]),vec([wsavg,bavg]));clear([bcent,bgrp,alpha,yt2]);bias(1.,x(bcent));unit(x(N)+b(-1.),x(bcent),x(bg)+x(bavg,-1));unit(x(frep),x(alpha),x(frep));unit(x(Y),x(yt2),x(Y))
    layer('relu');head([x(Y,2e8),b(-1e8),b(1.)],[x(Y),x(yt2),x(Q,-1e12)],[x(bcent)],[x(bgrp)]);clear([vpos,vavg,ev]);unit(x(bgrp),x(vpos));unit(b(1.)+x(alpha,-1),x(ev),x(dvar))
    layer('relu');sel(O,[x(vpos)],[x(vavg)]);clear([iws,ivs]);piece(x(wsavg),grid(-1,2,8),recip,x(iws),True,True);piece(x(vavg),grid(-1,12,8),recip,x(ivs),True,True)
    scale=rg(445,2);ww=rg(447,2);half=rg(449,2);scaled=rg(451,2);mr=rg(453,2);vals=[samp,Y]
    layer();clear(scale);unit(b(1.)+x(alpha,-1),x(scale[0]),x(iws));unit(x(alpha),x(scale[1]),x(ivs))
    for e,v,u in zip(ee,[iws,ivs],[wsavg,vavg]):bias(1.,x(e));unit(x(v),x(e,-1),x(u))
    layer()
    for v,e in zip(scale,ee):unit(x(v),x(v),x(e))
    scatter=[rg(96+65*j,65) for j in range(4)];gather=[rg(744+65*j,65) for j in range(4)]
    om=[rg(1004+27*j,27) for j in range(2)];sx=[rg(1058+3*s,3) for s in range(2)];con=rg(1064,9);oq=rg(1073,9);gaps=rg(1082,8);mid=1090;fm=1091;fg=rg(1092,8)
    tot=rg(584,9);norm=rg(593,9);invn=rg(602,9);oqn=rg(1140,9);nr=rg(1150,9);basew=1130;w2=1131;rootw=1132
    # Erase the comparator scratch in a separate update, before writing tiny key differences.
    layer();clear(ww+flat(scatter)+flat(gather)+flat(sx)+scaled+half+mr+tot+norm+flat(om)+con+oq);unit(x(ws),x(ww[0]),x(scale[0]));unit(x(vpos),x(ww[1]),x(scale[1]))
    layer()
    for s in range(2):
        key=x(vals[s])+x(POS,2.**-28)+b(s*2.**-29);unit(x(NI),x(scaled[s]),key);unit(x(NI),x(half[s],.5),x(ww[s]))
        for j,p in enumerate(pos):unit(x(p),x(scatter[2*s][j]),key);unit(x(p),x(scatter[2*s+1][j]),x(ww[s]))
        for nn,h,d in zip(sizes,hot,sx[s]):unit(x(h),x(d),x(vals[s],nn))
    layer('sigmoid');sel(O,vec(flat(scatter)),vec(flat(gather)))
    for s in range(2):
        for t in range(2):
            for h,g in zip(gather[2*t],gather[2*t+1]):unit(x(scaled[s],2.**40)+x(h,-2.**40),x(mr[s]),x(g))
    # Integrate resampled order-statistic densities over the weighted CDF bins.
    # Only the comparison keys, not output values, get the tiny tie breaker.
    layer('relu',False);levels=[.05,.10,.20,.35,.50,.65,.80,.90,.95];G=128
    for k,nn in enumerate(sizes):
        m=3*nn
        for j,p in enumerate(levels):
            aim=(m+1)*((nn+1)*p-.5)/nn;t=int(aim);u=aim-t;old=0.;sl=[];cc=0.
            for l in range(1,G+1):
                v=l/G;pp=sum(math.comb(m,h)*v**h*(1-v)**(m-h) for h in range(t,m+1))-u*math.comb(m,t)*v**t*(1-v)**(m-t);sl.append(G*(pp-cc));cc=pp
            for l,slope in enumerate(sl+[0.]):
                for s in range(2):
                    for sg in [1.,-1.]:unit(x(mr[s])+x(half[s],sg)+b(-l/G),x(om[s][9*k+j],sg*(slope-old)))
                old=slope
    layer()
    for j,d in enumerate(con):
        for s in range(2):
            for k,nn in enumerate(sizes):unit(x(sx[s][k]),x(d),x(om[s][9*k+j]));unit(x(hot[k]),x(tot[j],nn),x(om[s][9*k+j]))
    layer('relu');sel(O,vec(con+tot),vec(oq+norm));clear(invn)
    for v,h in zip(norm,invn):piece(x(v),[.0625,.125,.25,.5,.75,1.,1.5,2.,4.,8.,16.],recip,x(h),True,True)
    layer();clear(oqn+nr)
    for v,qh,a,d,e in zip(norm,oq,invn,oqn,nr):unit(x(qh),x(d),x(a));bias(1.,x(e));unit(x(v),x(e,-1),x(a))
    layer()
    for d,e in zip(oqn,nr):unit(x(d),x(d),x(e))
    layer('relu');clear(gaps+[mid,basew]);gnq=[-1.644854,-1.281552,-.841621,-.385320,0.,.385320,.841621,1.281552,1.644854]
    for j,d in enumerate(gaps):unit(x(oqn[j+1])+x(oqn[j],-1),x(d));bias(1e-11,x(d))
    lin(x(oqn[4]),x(mid));unit(x(oqn[6])+x(oqn[2],-1),x(basew,.5/.841621))
    layer();clear([w2]);unit(x(basew),x(w2),x(basew));lin(x(ev),x(w2))
    layer('relu');clear([rootw]);piece(x(w2),grid(-42,16,1),math.sqrt,x(rootw),True,True)
    layer('relu');clear([fm]+fg);unit(x(YON),x(fm),x(mid))
    for j,(h,d) in enumerate(zip(gaps,fg)):unit(x(h),x(d),x(YON));unit(x(rootw)+x(basew,-1),x(d,gnq[j+1]-gnq[j]),x(YON))
    # Materialize the ordinary dense tensor schema (the circuit wiring is sparse).
    short=[];total=(68+65+9)*D+D+9
    for rule,ll in blocks:
        part=[]
        for act,g,heads,u,ob in ll:
            hs=[(len(q),len(v)) for q,k,v,o in heads];f=len(u);part.append(str(f)+act[:2]+str(int(g))+(':'+','.join(str(a)+'x'+str(c) for a,c in hs) if hs else ''))
            total+=sum((2*D+2)*dk+(2*D+1)*dv for dk,dv in hs)+(D if hs else 0)+(D*f*(2+int(g))+f*(1+int(g))+D if f else 0)
        short.append(' '.join(part))
    print(' / '.join(short),'MiB',total*8/(1024**2))
    if total*8>512*1024**2:raise ValueError('dense storage')
    weights={'input.W':np.zeros((68,D)),'input.b':np.zeros(D),'position':np.zeros((65,D)),'out.W':np.zeros((D,9)),'out.b':np.zeros(9)}
    for j,h in enumerate(z):weights['input.W'][j,h]=1.;weights['input.W'][32+j,DIM]=1.
    for j,h in [(64,Y),(65,O),(66,Q)]:weights['input.W'][j,h]=1.
    weights['input.b'][LOW]=-.04;weights['input.b'][HIGH]=-.04
    for j in range(65):
        a=weights['position'][j];a[POS]=j;a[PSQ]=j*j;a[pos[j]]=1.;n=max(1,j);a[85]=1/n;a[86]=2*math.sqrt(n);a[87]=4/(1+4*n);a[88]=math.log(1+4*n)/n
    for j in range(9):
        weights['out.W'][fm,j]=1.
        for t in range(j,4):weights['out.W'][fg[t],j]=-1.
        for t in range(4,j):weights['out.W'][fg[t],j]=1.
    def aff(key,ee,factor=1.):
        a=np.zeros((D,len(ee)));bb=np.zeros(len(ee))
        for j,e in enumerate(ee):
            for i,c in e:
                if i==-1:bb[j]+=c*factor
                else:a[i,j]+=c*factor
        weights[key+'.W']=a;weights[key+'.b']=bb
    def project(key,oo):
        a=np.zeros((len(oo),D))
        for j,e in enumerate(oo):
            for i,c in e:a[j,i]+=c
        weights[key+'.W']=a
    for i,(rule,ll) in enumerate(blocks):
        for j,(act,g,heads,u,ob) in enumerate(ll):
            p='s'+str(i)+'.l'+str(j)+'.'
            for k,(q,key,val,o) in enumerate(heads):
                h=p+'h'+str(k)+'.';aff(h+'q',q);aff(h+'k',key,math.sqrt(len(q)));aff(h+'v',val);project(h+'o',o)
            if heads:weights[p+'att.b']=np.zeros(D)
            if u:
                aff(p+'in',[k[0] for k in u]);project(p+'out',list(u.values()));weights[p+'out.b']=ob
                if g:aff(p+'gate',[k[1] for k in u])
    return weights
