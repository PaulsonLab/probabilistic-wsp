import numpy as np


def build():
    # Feature Gram filter. h_i lives in a joint latent-and-noise Euclidean
    # space. The query has no original noise coordinate.
    d, m = 271, 129
    H = np.arange(m)
    P = m + H
    j = np.arange(65)
    u64 = np.arange(64)
    N = 65 + u64
    B, S, PB, D, T, U, R, G, E, ID, ID2, QF, V = range(258, 271)
    ell = 0.1
    delta = 1/32
    nodes = (j-16)*delta
    lam = (delta/ell)*np.sqrt(2/np.pi)
    noise_component = np.sqrt(0.01/lam)

    W = {}
    def mat(name, rows, cols):
        w = np.zeros((rows, cols))
        W[name] = w
        return w
    def vec(name, size):
        w = np.zeros(size)
        W[name] = w
        return w
    def ff(p, f, gated=True):
        a, b = mat(p+'in.W', d, f), vec(p+'in.b', f)
        g, z = None, None
        if gated:
            g, z = mat(p+'gate.W', d, f), vec(p+'gate.b', f)
        return a, b, g, z, mat(p+'out.W', f, d), vec(p+'out.b', d)

    iw = mat('input.W', 5, d)
    iw[0, j] = 1
    iw[1, B], iw[3, QF] = 1, 1
    ib = vec('input.b', d)
    ib[j], ib[V] = -nodes, 1
    pos = mat('position', 65, d)
    pos[u64, N] = noise_component
    pos[:, ID], pos[:, ID2] = j, j*j
    o = mat('out.W', d, 2)
    o[B, 0], o[V, 1] = -1, 1
    vec('out.b', 2)

    # psi_j(x)=exp(-((x-t_j)/ell)^2). Product of two such bumps factors
    # into the desired kernel times a Gaussian in the center t_j.
    # Trapezoid constant lam is left outside all inner products, so independent
    # noise coordinates have squared length 0.01/lam in these units.
    pj = P[:65]
    a, b, g, z, o, ob = ff('s0.l0.', 194)
    a[j, j], g[j, j], o[j, pj] = 10, 10, -1
    a[j, j+65], z[j+65], o[j+65, j] = 1, 1, -1
    a[N, u64+130], g[QF, u64+130], o[u64+130, N] = 1, 1, -1

    # s=psi/(1+psi). Recover psi=s/(1-s) to better than double
    # truncation error with the secant inverse seed 1+2s, 0<s<=1/2.
    a, b, g, z, o, ob = ff('s1.l0.', 130)
    a[pj, j], z[j], o[j, j] = 1, 1, 1
    b[j+65], g[pj, j+65], o[j+65, pj] = 1024, 1, -1
    a, b, g, z, o, ob = ff('s1.l1.', 130)
    a[j, j], g[j, j], o[j, j] = 1, 2, 1
    a[j, j+65], g[j, j+65], z[j+65], o[j+65, pj] = 1, 2, -1, 1
    for stage in (2, 3):
        a, b, g, z, o, ob = ff(f's{stage}.l0.', 130)
        a[j, j], g[pj, j], o[j, j] = 1, 1, 1
        a[pj, j+65] = 1
        if stage == 2:
            g[pj, j+65], z[j+65], o[j+65, pj] = 1, -1, 1
        else:
            z[j+65], o[j+65, pj] = 1, -1

    # Norm of each observation includes its private noise basis vector.
    a, b, g, z, o, ob = ff('s3.l1.', m)
    a[H, H], g[H, H], o[H, S] = 1, 1, 1

    # Recurrent modified Gram-Schmidt: project the remaining data and
    # the query off the residualized pivot, update innovations likewise.
    p = 's4.l0.'
    vec(p+'att.b', d)
    hp = p+'h0.'
    mat(hp+'q.W', d, 4)[T, 0] = 4096
    vec(hp+'q.b', 4)[1] = -2048
    k = mat(hp+'k.W', d, 4)
    k[ID, 0], k[ID2, 1] = 1, 1
    vec(hp+'k.b', 4)
    v = mat(hp+'v.W', d, m+2)
    v[H, H], v[B, m], v[S, m+1] = 1, 1, 1
    vec(hp+'v.b', m+2)
    o = mat(hp+'o.W', m+2, d)
    o[H, P], o[m, PB], o[m+1, D] = 1, 1, 1

    a, b, g, z, o, ob = ff(p, m)
    a[H, H], g[P, H], o[H, U] = 1, 1, 1

    # D in [0.01/lam, (1+0.01)/lam] to precision of quadrature.
    # Unused (past, possibly zero-norm) rows are never pivots again.
    # Interpolate inverse from the right to avoid cancellation.
    knots = 2.0**(-5+np.arange(33)/4)
    slopes = 1/(knots[:-1]*knots[1:])
    coef = slopes.copy()
    coef[:-1] -= slopes[1:]
    a, b, g, z, o, ob = ff('s4.l1.', 32, False)
    a[D, :], b[:], o[:, R] = -1, knots[1:], coef
    ob[R] = 1/knots[-1]

    a, b, g, z, o, ob = ff('s4.l2.', 2)
    a[U, 0], g[R, 0], o[0, G] = 1, 1, 1
    a[D, 1], g[R, 1], o[1, E], ob[E] = 1, 1, -1, 1
    for l in range(3, 6):
        a, b, g, z, o, ob = ff(f's4.l{l}.', 2)
        a[G, 0], g[E, 0], o[0, G] = 1, 1, 1
        a[E, 1], g[E, 1], z[1], o[1, E] = 1, 1, -1, 1

    a, b, g, z, o, ob = ff('s4.l6.', 267)
    state = np.concatenate((H, [B]))
    pivot = np.concatenate((P, [PB]))
    ii = np.arange(m+1)
    a[pivot, ii], g[G, ii], o[ii, state] = 1, 1, -1
    a[pivot, ii+130], z[ii+130], o[ii+130, pivot] = 1, 1, -1
    regs = [S, D, U, R, G, E, V]
    a[regs, 260+np.arange(7)], z[260:], o[260+np.arange(7), regs] = 1, 1, -1
    ob[T] = 1

    # Gram diagonal as a sum of squares. V=1 when the loop was never
    # entered. Otherwise V is the physical variance, S the basis norm.
    a, b, g, z, o, ob = ff('s4.l7.', m)
    a[H, H], g[H, H], o[H, S], o[H, V] = 1, 1, 1, lam
    return W
