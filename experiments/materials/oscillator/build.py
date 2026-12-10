# Sparse register circuit compiled into ordinary affine transformer sublayers.
def build():
    W = {}
    d, w, slots = 720, 960, 32
    lam = 0.15**2
    tag0 = 2.0**-12
    cursor = [0]
    def regs(n):
        j = cursor[0]
        cursor[0] += n
        return list(range(j, j+n))
    def reg():
        return regs(1)[0]
    def arr(name, shape):
        a = np.zeros(shape)
        W[name] = a
        return a
    def L(j, a=1.):
        return [(j,a)]

    # Every group here consists of residual-stream coordinates. Most are write-once.
    x,y,obs,query,work = regs(5)
    slot = regs(slots)
    first64, posInv = regs(2)
    omega, quad = regs(2)
    freq = regs(60)
    lt, ly, lm = regs(slots), regs(slots), regs(slots)
    lq, li = regs(2)
    T, Y, M = regs(slots), regs(slots), regs(slots)
    Tq, Ni, N = regs(3)
    origin = reg()
    phase = regs(slots)
    pq = reg()
    c, s, c2, s2, sd = regs(slots),regs(slots),regs(slots),regs(slots),regs(slots)
    cq, sq = regs(2)
    ux, uy, cbar, sbar, H = regs(5)
    cross = regs(slots)
    nbx, nby, scatter, D, irootD, tmpP, tmpE, iD, scale = regs(9)
    bx, by, var, mu, ell, irootV, offset = regs(7)
    edge = regs(81)
    response = regs(82)
    assert cursor[0] <= d

    # Input flags, absolute slot identifiers, and frequency-domain workspaces.
    iw = arr('input.W', (5,d))
    ib = arr('input.b', (d,))
    for i in range(5):
        iw[i,i] = 1.
    P = arr('position',(33+w,d))
    P[:64,first64] = 1.
    for i in range(slots):
        P[i,slot[i]] = 1.
        P[i+1,posInv] = 1./(i+1)
    S = arr('workspace',(w,d))
    # Split each requested frequency bin in two, then GL8 on each panel.
    z, a = np.polynomial.legendre.leggauss(8)
    for b in range(60):
        for panel in range(2):
            for k in range(8):
                j = 16*b + 8*panel + k
                nu = 0.5 + (b + (panel + (z[k]+1)*0.5)*0.5)*0.05
                angular = 2*np.pi*nu
                if j == 0:
                    ib[omega] = angular
                S[j,omega] = angular - ib[omega]
                S[j,quad] = a[k]
                S[j,freq[b]] = tag0

    # Return a unit emitter, an output bias vector and a width assertion.
    # A unit adds k*activation(left+ibias)*(right+gbias) to dest; an absent
    # right expression is the constant one. Inputs are lists of (register,coef).
    def ff(si,lj,f,gated):
        p = f's{si}.l{lj}.'
        A = arr(p+'in.W',(d,f))
        B = arr(p+'in.b',(f,))
        O = arr(p+'out.W',(f,d))
        OB = arr(p+'out.b',(d,))
        if gated:
            G = arr(p+'gate.W',(d,f))
            GB = arr(p+'gate.b',(f,))
        count = [0]
        def unit(dest,left,right=None,ibias=0.,gbias=0.,k=1.):
            h = count[0]
            count[0] += 1
            for v,t in left:
                A[v,h] += t
            B[h] = ibias
            if gated:
                if right is None:
                    GB[h] = 1. + gbias
                else:
                    for v,t in right:
                        G[v,h] += t
                    GB[h] = gbias
            O[h,dest] = k
        def done():
            assert count[0] == f
        return unit,OB,done
    # Constant unit query, one scalar key, value payload dv.
    def head(si,lj,dv):
        p = f's{si}.l{lj}.'
        h = p+'h0.'
        arr(h+'q.W',(d,1))
        b = arr(h+'q.b',(1,))
        b[0] = 1.
        K = arr(h+'k.W',(d,1))
        arr(h+'k.b',(1,))
        V = arr(h+'v.W',(d,dv))
        arr(h+'v.b',(dv,))
        O = arr(h+'o.W',(dv,d))
        arr(p+'att.b',(d,))
        return K,V,O

    # Local packing, then a uniform sum on exactly the first 64 rows.
    unit,b,done = ff(0,0,98,True)
    for i in range(slots):
        select = [(slot[i],1.),(obs,1.)]
        unit(lt[i],select,L(x),ibias=-1.)
        unit(ly[i],select,L(y),ibias=-1.)
        unit(lm[i],select,ibias=-1.)
    unit(lq,L(query),L(x))
    unit(li,L(query),L(posInv))
    done()
    K,V,O = head(0,1,99)
    K[first64,0] = 1024.
    local = lt+ly+lm+[lq,li,obs]
    glob = T+Y+M+[Tq,Ni,N]
    for k,(src,dst) in enumerate(zip(local,glob)):
        V[src,k] = 64.
        O[k,dst] = 1.
    unit,b,done = ff(0,1,1,True)
    unit(origin,[(v,1.) for v in T],L(Ni))
    done()
    unit,b,done = ff(0,2,33,True)
    for src,dst in zip(T+[Tq],phase+[pq]):
        unit(dst,[(src,1.),(origin,-1.)],L(omega))
    done()

    # Features of the centered two-dimensional linear model.
    unit,b,done = ff(1,0,162,True)
    for i,q in enumerate(phase):
        mask = L(M[i])
        unit(c[i],L(q),mask,ibias=np.pi/2)
        unit(s[i],L(q),mask)
        unit(c2[i],L(q,2.),mask,ibias=np.pi/2)
        unit(s2[i],L(q,2.),mask)
        unit(sd[i],[(pq,1.),(q,-1.)],mask)
    unit(cq,L(pq),ibias=np.pi/2)
    unit(sq,L(pq))
    done()
    unit,b,done = ff(1,1,98,True)
    for i in range(slots):
        unit(ux,L(c[i]),L(Y[i]))
        unit(uy,L(s[i]),L(Y[i]))
        unit(H,L(sd[i]),L(sd[i]))
    b[H] = lam
    unit(cbar,[(v,1.) for v in c2],L(Ni))
    unit(sbar,[(v,1.) for v in s2],L(Ni))
    done()
    unit,b,done = ff(1,2,128,True)
    for i in range(slots):
        unit(cross[i],L(c[i]),L(uy))
        unit(cross[i],L(s[i]),L(ux),k=-1.)
        unit(c2[i],L(M[i]),L(cbar),k=-1.)
        unit(s2[i],L(M[i]),L(sbar),k=-1.)
    done()
    unit,b,done = ff(1,3,130,True)
    unit(nbx,L(ux),k=lam)
    unit(nby,L(uy),k=lam)
    for i in range(slots):
        unit(nbx,L(s[i]),L(cross[i]),k=-1.)
        unit(nby,L(c[i]),L(cross[i]))
        unit(scatter,L(c2[i]),L(c2[i]))
        unit(scatter,L(s2[i]),L(s2[i]))
    done()
    unit,b,done = ff(1,4,2,True)
    unit(D,L(N),L(scatter),k=0.25)
    unit(D,L(N),k=lam)
    b[D] = lam**2
    done()

    # Piecewise affine interpolation of x^(-1/2) on a logarithmic mesh,
    # as a sum of nonnegative backward hinges (no subtractive cancellation).
    def inverse_seed(si,lj,arg,target,lo,hi):
        intervals = (hi-lo)*32
        knots = np.exp2(lo + np.arange(intervals+1)/32.)
        values = 1./np.sqrt(knots)
        slopes = np.diff(values)/np.diff(knots)
        unit,b,done = ff(si,lj,intervals,False)
        b[target] = values[-1]
        for i in range(1,intervals+1):
            nextslope = slopes[i] if i < intervals else 0.
            unit(target,L(arg,-1.),ibias=knots[i],k=nextslope-slopes[i-1])
        done()
    # Each repetition refines s += s*(1-x*s*s)/2. The two temporary
    # registers are restored to zero so repetitions use identical weights.
    def newton(si,arg,target):
        unit,b,done = ff(si,0,1,True)
        unit(tmpP,L(target),L(target))
        done()
        unit,b,done = ff(si,1,2,True)
        unit(tmpE,L(arg),L(tmpP),k=-1.)
        b[tmpE] = 1.
        unit(tmpP,L(tmpP),k=-1.)
        done()
        unit,b,done = ff(si,2,2,True)
        unit(target,L(target),L(tmpE),k=0.5)
        unit(tmpE,L(tmpE),k=-1.)
        done()
    inverse_seed(2,0,D,irootD,-11,9)
    newton(3,D,irootD)

    # Coefficients, query variance, then use the regularized residual energy
    # for the exponent (not a subtraction of two large data energies).
    unit,b,done = ff(4,0,2,True)
    unit(iD,L(irootD),L(irootD))
    unit(scale,L(irootD),L(quad))
    done()
    unit,b,done = ff(4,1,3,True)
    unit(bx,L(nbx),L(iD))
    unit(by,L(nby),L(iD))
    unit(var,L(H),L(iD),k=lam)
    b[var] = lam
    done()
    unit,b,done = ff(4,2,66,True)
    for i in range(slots):
        unit(Y[i],L(c[i]),L(bx),k=-1.)
        unit(Y[i],L(s[i]),L(by),k=-1.)
    unit(mu,L(cq),L(bx))
    unit(mu,L(sq),L(by))
    done()
    unit,b,done = ff(4,3,34,True)
    for v in Y:
        unit(ell,L(v),L(v),k=-0.5/lam)
    for v in [bx,by]:
        unit(ell,L(v),L(v),k=-0.5)
    done()
    inverse_seed(4,4,var,irootV,-6,1)
    newton(5,var,irootV)

    # Periodized unit normal CDF evaluated at each standardized finite edge.
    unit,b,done = ff(6,0,1,True)
    unit(offset,L(mu),L(irootV),k=-1.)
    done()
    length = 9.
    unit,b,done = ff(6,1,162,False)
    for i,v in enumerate(edge):
        e = (i-40)/10.
        z = [(offset,0.5/length),(irootV,0.5*e/length)]
        b[v] = -0.5
        unit(v,z,ibias=0.5)
        unit(v,z,ibias=-0.5,k=-1.)
    done()
    unit,b,done = ff(6,2,2268,False)
    for v in edge:
        for k in range(1,29):
            coef = math.exp(-0.5*(k*np.pi/length)**2)/(k*np.pi)
            unit(v,L(v,2*np.pi*k),k=coef)
    done()
    unit,b,done = ff(6,3,142,True)
    for v in freq:
        unit(v,L(v,1./tag0),L(scale),gbias=-tag0)
    unit(response[0],L(edge[0]),L(scale),ibias=0.5)
    for i in range(1,81):
        unit(response[i],[(edge[i],1.),(edge[i-1],-1.)],L(scale))
    unit(response[81],L(edge[80],-1.),L(scale),ibias=0.5)
    done()

    # Both banks are mixed by the very same evidence attention probabilities.
    K,V,O = head(7,0,142)
    K[ell,0] = 1.
    K[obs,0] = -1024.
    K[query,0] = -1024.
    ow = arr('out.W',(d,142))
    arr('out.b',(142,))
    for k,v in enumerate(freq+response):
        V[v,k] = 1.
        O[k,v] = 1.
        ow[v,k] = 1.
    print('width used',cursor[0], 'omega',omega,'globals T Y M q invn n',T[0],Y[0],M[0],Tq,Ni,N,'origin',origin,'trig c s',c[0],s[0],'u, H, cross',ux,uy,H,cross[0])
    print('numerators, scatter, D, sD, iD, scale:',nbx,nby,scatter,D,irootD,iD,scale,'beta,var,mu,ell,sV:',bx,by,var,mu,ell,irootV,'edges,response:',edge[0],response[0])
    return W
