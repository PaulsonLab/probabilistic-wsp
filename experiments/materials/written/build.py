# Deterministic compiler for scalar affine, ridge-regression and CDF circuits.
def build():
    d = 1064
    w = 119
    K = 8
    L = 2*K
    T = {}
    # Expressions are (source, coefficient) lists; source -1 is the constant.
    def X(ch, a=1.): return [(ch,a)]
    def C(c): return [(-1,c)]
    one = C(1.)
    ops = []
    postbias = []
    sizes = []
    def U(x, gate, dst, scale=1.):
        ops.append((x, gate, dst, scale))
    def col(W,b,j,e):
        for ch,a in e:
            if ch == -1: b[j] += a
            else: W[ch,j] += a
    def ff(s,l,gated):
        p = f's{s}.l{l}.'
        f = len(ops)
        sizes.append(f)
        I = T[p+'in.W'] = np.zeros((d,f))
        B = T[p+'in.b'] = np.zeros(f)
        O = T[p+'out.W'] = np.zeros((f,d))
        A = T[p+'out.b'] = np.zeros(d)
        if gated:
            G = T[p+'gate.W'] = np.zeros((d,f))
            H = T[p+'gate.b'] = np.zeros(f)
        for j,(e,g,v,a) in enumerate(ops):
            col(I,B,j,e)
            if gated: col(G,H,j,g)
            else: assert g is None
            O[j,v] += a
        for v,a in postbias: A[v] += a
        ops[:] = []
        postbias[:] = []
    # All heads have scalar keys and constant query 1.
    def head(s,l,h,key,values,outputs):
        p = f's{s}.l{l}.'
        if h == 0: T[p+'att.b'] = np.zeros(d)
        p = p+f'h{h}.'
        T[p+'q.W'] = np.zeros((d,1))
        T[p+'q.b'] = np.ones(1)
        E = T[p+'k.W'] = np.zeros((d,1))
        b = T[p+'k.b'] = np.zeros(1)
        col(E,b,0,key)
        m = len(values)
        V = T[p+'v.W'] = np.zeros((d,m))
        a = T[p+'v.b'] = np.zeros(m)
        O = T[p+'o.W'] = np.zeros((m,d))
        assert m == len(outputs)
        for j,(e,(dst,scale)) in enumerate(zip(values,outputs)):
            col(V,a,j,e)
            O[j,dst] = scale

    # Raw term bank, roles, absolute index. The only used index is the query's.
    obs,qr,ws,pos = 40,41,42,43
    inp = T['input.W'] = np.zeros((10,d))
    T['input.b'] = np.zeros(d)
    for j in range(6):
        inp[j,j] = math.sqrt(3)
        inp[7,6+j] = inp[8,6+j] = -math.sqrt(45)/6
    inp[6,39] = inp[7,obs] = inp[8,qr] = inp[9,ws] = 1.
    position = T['position'] = np.zeros((65+w,d))
    position[:,pos] = np.arange(65+w)
    # g[p][q] is one cell of the symmetric Gram of the 39 terms and y.
    g = [[0]*40 for j in range(40)]
    t = 44
    for i in range(40):
        for j in range(i,40):
            g[i][j] = g[j][i] = t
            t += 1
    assert t == 864
    maskI,maskJ,valid,prior,event = 864,903,908,916,924
    nreg,cv,A,uy,fa = 988,989,1028,1029,1030
    B,vy,cross,fb,yy = 1031,1039,1047,1055,1063
    support = [(i%6,) for i in range(24)] + [(i,j) for i in range(6) for j in range(i+1,6)]
    tab = T['workspace'] = np.zeros((w,d))
    row = 0
    for i in range(39):
        for block in range(i//K,5):
            tab[row,maskI+i] = tab[row,maskJ+block] = 1.
            for k in range(K):
                j = min(8*block+k,38)
                ok = i <= 8*block+k < 39
                tab[row,valid+k] = float(ok)
                tab[row,prior+k] = (math.log(19.) if i==j else 0.) if ok else -1024.
                for a in range(6): tab[row,event+8*k+a] = float(a in support[i] or a in support[j])
                tab[row,event+8*k+6] = float(i>=24 or j>=24)
                tab[row,event+8*k+7] = float(i!=j)
            row += 1
    assert row == w

    for j in range(6): U(X(j,math.pi/math.sqrt(3)),None,12+j,math.sqrt(2))
    ff(0,0,False)
    for j in range(6): U(X(j,2.**80),None,18+j)
    ff(0,1,False)
    for j in range(6): U(X(j),X(j),6+j,math.sqrt(45)/6)
    t = 24
    for i in range(6):
        for j in range(i+1,6):
            U(X(i),X(j),t)
            t += 1
    ff(0,2,True)
    for i in range(40):
        for j in range(i,40): U(X(i),X(j),g[i][j])
    ff(0,3,True)

    # Every workspace contributes zero to the first head; query excluded.
    # In a workspace this leaves the sum of observation products / (n+w).
    head(1,0,0,X(qr,-1024.),[X(j) for j in range(44,864)],[(j,1.) for j in range(44,864)])
    head(1,0,1,X(qr,1024.),[X(j) for j in range(39)]+[X(pos)],[(j,1.) for j in range(39)]+[(nreg,1.)])
    for i in range(39):
        m = X(maskI+i)
        for j in range(39): U(X(g[i][j]),m,cv+j)
        U(X(g[i][i]),m,A)
        U(X(g[i][39]),m,uy)
        U(X(i),m,fa)
    ff(1,0,True)
    for b in range(5):
        m = X(maskJ+b)
        for k in range(K):
            j = min(8*b+k,38)
            U(X(g[j][j]),m,B+k)
            U(X(g[j][39]),m,vy+k)
            U(X(cv+j),m,cross+k)
            U(X(j),m,fb+k)
    ff(1,1,True)
    for j in [A,uy]+[base+k for base in (B,vy,cross) for k in range(K)]:
        U(X(j),X(nreg)+C(w-1),j)
    U(X(g[39][39]),X(nreg)+C(w),yy)
    # Recycle the triangular Gram array for subsequent scalar registers.
    for j in range(44,864): U(X(j),one,j,-1.)
    ff(1,2,True)
    ptr = [44]
    def reg(count=1):
        start = ptr[0]
        ptr[0] += count
        assert ptr[0] <= 864
        return start

    # Use 2 columns in every Bayesian regression. Equal columns yield the
    # single-term prior exactly (the two coefficients' variances sum to 1).
    d0,p0,q0,f0,h0 = [reg(K) for j in range(5)]
    for k in range(K):
        U(X(A),X(B+k),d0+k); U(X(cross+k),X(cross+k),d0+k,-1.)
        U(X(B+k),X(uy),p0+k); U(X(cross+k),X(vy+k),p0+k,-1.)
        U(X(A),X(vy+k),q0+k); U(X(cross+k),X(uy),q0+k,-1.)
        U(X(B+k),X(fa),f0+k); U(X(cross+k),X(fb+k),f0+k,-1.)
        U(X(A),X(fb+k),h0+k); U(X(cross+k),X(fa),h0+k,-1.)
    ff(2,0,True)
    det,det2,det3,fit,pm,pv = [reg(L) for j in range(6)]
    noise = [0.15,0.45]
    for a in range(L):
        k,h = divmod(a,2)
        lam = 2.*noise[h]**2
        de = X(d0+k)+X(A,lam)+X(B+k,lam)+C(lam**2)
        U(de,one,det+a); U(de,de,det2+a)
        p = X(p0+k)+X(uy,lam); q = X(q0+k)+X(vy+k,lam)
        pf = X(f0+k)+X(fa,lam); qf = X(h0+k)+X(fb+k,lam)
        U(X(uy),p,fit+a); U(X(vy+k),q,fit+a)
        U(X(fa),p,pm+a); U(X(fb+k),q,pm+a)
        U(X(fa),pf,pv+a); U(X(fb+k),qf,pv+a)
    ff(2,1,True)
    for a in range(L): U(X(det+a),X(det2+a),det3+a)
    ff(2,2,True)

    # Geometric-knot quartic interpolant. A left-facing ReLU times a cubic
    # adds the difference of the two polynomials that meet at that knot.
    def fun(kind,x):
        if kind == 'log': return math.log(x)
        if kind == 'inv': return 1./x
        return 1./math.sqrt(x)
    cache = {}
    def spline(kind,lo,hi,m,x,x2,x3,dst):
        r = 2.**(1./m)
        if (kind,m) not in cache:
            z = [math.cos(j*math.pi/4) for j in range(5)]
            center,half = (1.+1./r)/2.,(1.-1./r)/2.
            mat = np.array([[v**j for j in range(5)] for v in z])
            coef = np.linalg.solve(mat,np.array([fun(kind,center+half*v) for v in z]))
            cache[(kind,m)] = [sum(coef[j]*math.comb(j,t)*(-center)**(j-t)/half**j for j in range(t,5)) for t in range(5)]
        P = cache[(kind,m)]
        for s in range(lo*m,hi*m+1):
            knot = 2.**(s/m)
            scale = 1. if kind=='log' else fun(kind,knot)
            scaleR = 1. if kind=='log' else fun(kind,knot*r)
            diff = [((scale if s>lo*m else 0.)-(scaleR*r**(-t) if s<hi*m else 0.))*P[t] for t in range(5)]
            q = [-sum(diff[t+1:]) for t in range(4)]
            expr = C(q[0])+X(x,q[1]/knot)+X(x2,q[2]/knot**2)+X(x3,q[3]/knot**3)
            U(C(1.)+X(x,-1./knot),expr,dst)
        postbias.append((dst,fun(kind,2.**hi)))
    ld,ri,err = [reg(L) for j in range(3)]
    for a in range(L):
        spline('log',-9,19,3,det+a,det2+a,det3+a,ld+a)
        spline('inv',-9,19,3,det+a,det2+a,det3+a,ri+a)
    ff(2,3,True)
    # Shared two-step Newton stage.
    for a in range(L):
        U(X(det+a),X(ri+a),err+a,-1.); postbias.append((err+a,1.))
    ff(3,0,True)
    for a in range(L):
        U(X(ri+a),X(err+a),ri+a); U(X(err+a),one,err+a,-1.)
    ff(3,1,True)

    score,mu,var,var2,var3,prec,prec2,errv = [reg(L) for j in range(8)]
    for a in range(L):
        k,h = divmod(a,2)
        sig = noise[h]
        s2 = sig**2
        U(X(prior+k)+X(ld+a,-0.5)+X(nreg,-math.log(sig))+X(yy,-.5/s2)+C(math.log(2.*s2)),one,score+a)
        U(X(fit+a),X(ri+a),score+a,.5/s2)
        U(X(pm+a),X(ri+a),mu+a)
        U(X(pv+a),X(ri+a),var+a,s2); postbias.append((var+a,s2))
    ff(4,0,True)
    for a in range(L): U(X(var+a),X(var+a),var2+a)
    ff(4,1,True)
    for a in range(L): U(X(var+a),X(var2+a),var3+a)
    ff(4,2,True)
    for a in range(L): spline('rsqrt',-6,4,4,var+a,var2+a,var3+a,prec+a)
    ff(4,3,True)
    for a in range(L): U(X(prec+a),X(prec+a),prec2+a)
    ff(4,4,True)
    for a in range(L):
        U(X(var+a),X(prec2+a),errv+a,-.5); postbias.append((errv+a,.5))
    ff(4,5,True)
    for a in range(L): U(X(prec+a),X(errv+a),prec+a)
    ff(4,6,True)
    # Represent each pairwise maximum by its left child plus a correction.
    level = [X(score+a) for a in range(L)]
    for j in range(4):
        nxt = []
        for k in range(0,len(level),2):
            z = reg()
            U(level[k+1]+[(i,-a) for i,a in level[k]],None,z)
            nxt.append(level[k]+X(z))
        ff(4,7+j,False)
        level = nxt
    mx = level[0]
    shift = reg()
    head(5,0,0,[(i,16.*a) for i,a in mx]+X(obs,-1.e25)+X(qr,-1.e25),[mx],[(shift,1.)])
    wt = reg(L)
    for a in range(L): U(X(score+a)+X(shift,-1.)+C(-36.),X(valid+a//2,math.exp(36.)),wt+a)
    ff(5,0,True)
    zbase,tot,ev = reg(L),reg(),reg(9)
    for a in range(L): U(C(-6.)+X(mu+a,-1.),X(prec+a),zbase+a)
    U([(wt+a,1.) for a in range(L)],one,tot)
    U([(wt+k*2+1,1.) for k in range(K)],one,ev+8)
    for k in range(K):
        for j in range(8): U(X(wt+2*k)+X(wt+2*k+1),X(event+8*k+j),ev+j)
    ff(5,1,True)

    # The CDF of a normal is the integrated periodic Gaussian Fourier series
    # on [-9,9], up to the negligible images. Sweep 7 edges at a time.
    limit = 9.
    xc = reg(L*7)
    cdf = reg(49)
    for a in range(L):
        for h in range(7):
            t = xc+7*a+h
            e = X(zbase+a,1./limit)+X(prec+a,.25*h/limit)
            U(e+C(1.),None,t); U(e+C(-1.),None,t,-1.)
            postbias.append((t,-1.))
    ff(6,0,False)
    for j in range(49): U((X(cdf+j+7) if j<42 else [])+X(cdf+j,-1.),one,cdf+j)
    for a in range(L):
        for h in range(7): U(C(.5)+X(xc+7*a+h,.5),X(wt+a),cdf+42+h)
        U(X(prec+a,1.75),one,zbase+a)
    ff(6,1,True)
    for a in range(L):
        for h in range(7):
            t = xc+7*a+h
            for k in range(1,27):
                amp = math.exp(-.5*(k*math.pi/limit)**2)/(k*math.pi)
                U(X(t,k*math.pi),X(wt+a),cdf+42+h,amp)
            U(C(math.pi/2),X(t),t,-1.)
    ff(6,2,True)

    # Reduce workspace sums. Clip negative roundoff in adjacent differences.
    gc,gt,ge = reg(49),reg(),reg(9)
    src = list(range(cdf,cdf+49))+[tot]+list(range(ev,ev+9))
    dst = list(range(gc,gc+49))+[gt]+list(range(ge,ge+9))
    head(7,0,0,X(ws,1024.),[X(j) for j in src],[(j,float(w)) for j in dst])
    mass = reg(50)
    U(X(gc),None,mass)
    for j in range(1,49): U(X(gc+j)+X(gc+j-1,-1.),None,mass+j)
    U(X(gt)+X(gc+48,-1.),None,mass+49)
    ff(7,0,False)
    gt2,gt3,rgt,eg = [reg() for j in range(4)]
    U(X(gt),X(gt),gt2); ff(7,1,True)
    U(X(gt),X(gt2),gt3); ff(7,2,True)
    spline('inv',-1,12,4,gt,gt2,gt3,rgt); ff(7,3,True)
    U(X(gt),X(rgt),eg,-1.); postbias.append((eg,1.)); ff(7,4,True)
    U(X(rgt),X(eg),rgt); ff(7,5,True)
    marg,clipped = reg(9),reg(9)
    for j in range(9): U(X(ge+j),X(rgt),marg+j)
    ff(7,6,True)
    for j in range(9):
        U(X(marg+j),None,clipped+j); U(X(marg+j)+C(-1.),None,clipped+j,-1.)
    ff(7,7,False)
    out = T['out.W'] = np.zeros((d,59))
    bias = T['out.b'] = np.zeros(59)
    for j in range(50):
        out[mass+j,j] = 1.; out[gt,j] = 1.e-15; bias[j] = 1.e-20
    for j in range(9):
        out[clipped+j,50+j] = 1.-2.e-12; bias[50+j] = 1.e-12
    print('hidden widths:',sizes)
    print('registers D,logD,recip,score,mu,var,prec,shift,wt,cdf,gt,mass,end:',det,ld,ri,score,mu,var,prec,shift,wt,cdf,gt,mass,ptr[0])
    return T
