# Quadrature with a conditionally Gaussian model on each workspace row

This is a data-independent circuit of attention, gated products, sines and ReLUs; it does not learn a table of posteriors. The 960 workspace rows are integration points. I split *each* of the 60 frequency bins into two equal panels and mapped the 8-point Gauss-Legendre rule into each panel. A row carries angular frequency, quadrature weight (up to a common constant), and a tag for the enclosing bin. The prior density for this integration is constant. The two output banks both use the `mass` convention.

## Routing and features

Stage 0 packs the observations into up to 32 slots. A one-hot absolute slot coordinate and the observation flag make a ReLU selector, which gates the time, reading and occupancy of the slot. There is also a query selector. The position of the query gives 1/n (defined as zero for n=0); the sum of observation flags gives n. The pooling head has uniform weights on the first 64 rows (all the observation and query rows lie here, and other rows contribute zero). The score gap 1024 underflows the other softmax weights. Multiplication by 64 undoes the averaging. Thus the packed arrays and the separate query time are copied to each workspace. Positions are addresses only; statistical reductions in slots are symmetric. No slot is deduplicated.

At a row with frequency ν, put θ_i = 2πν(t_i − mean(t)) and define θ_* similarly. Centering the time origin is only a rotation of the two coefficients under an isotropic Gaussian prior. The row builds x_i=(cos θ_i,sin θ_i) using a sine layer with phase biases, suppressing absent slots by their occupancy. It builds doubled-angle vectors v_i=(cos 2θ_i,sin 2θ_i), the query vector x_*, and sin(θ_*−θ_i) as well.

## Posterior at a fixed frequency

Write λ=0.15², P=λ I+Σ_i x_i x_iᵀ, u=Σ_i x_i y_i and D=det P. Completing the square gives the Gaussian posterior coefficient mean β=P⁻¹u and covariance λP⁻¹. For numerical conditioning the circuit does not form the determinant as a difference of large products. By the 2-D Gram determinant identity,

    D = λ² + nλ + Σ_{i<j} sin²(θ_i−θ_j)
      = λ² + nλ + (n/4) Σ_i ||v_i − mean(v)||² .

The second expression uses squared chord distances of the doubled-angle vectors. Stage 1 computes their mean, subtracts it in *occupied* slots, and forms their scatter. For x_i^perp=(-sin θ_i,cos θ_i), the adjugate of P is λI+Σ_i x_i^perp (x_i^perp)ᵀ. Registers `cross` hold (x_i^perp)ᵀu; `nbx,nby` hold adj(P)u. Another register holds H=x_*ᵀadj(P)x_*=λ+Σ_i sin²(θ_*−θ_i). Thus β=(nbx,nby)/D. The reading at the query has conditional mean μ=x_*ᵀβ and variance V=λ+λH/D, including the fresh noise.

Up to frequency-independent factors, the marginal likelihood is exp(ell)/√D, with

    ell = −||β||²/2 − Σ_i (y_i−x_iᵀβ)²/(2λ).

This exponent is evaluated from the ridge solution and its residuals rather than by subtracting two large log-likelihood terms. It never uses a query feature.

## Scalar functions and binning

For inverse square roots of D and V, ReLU layers give piecewise-linear interpolation of x⁻¹ᐟ² on knots 2^(k/32). The intervals cover [2⁻¹¹,2⁹] for D and [2⁻⁶,2¹] for V: λ²≤D≤(λ+n/2)² and λ≤V≤λ+1. The representation uses a constant at the rightmost knot plus nonnegative multiples of backward hinges (knot−x)_+, avoiding cancellation of large opposite slopes. The seed is refined twice by s ← s+s(1−xs²)/2 with gated identity layers, restoring temporary registers to zero each repetition. For this knot ratio the seed relative error is below 5e−5 by the second-derivative interpolation bound, and Newton corrections square the error. The square of the refined inverse root of D serves as 1/D in the solve.

For the 81 finite response edges e, compute z=(e−μ)/√V and p=clip(z/(2L),−1/2,1/2), L=9. A sine residual realizes the integral of the periodized unit normal density, centered to omit the constant 1/2:

    F − 1/2 ≈ p + Σ_{k=1}^{28} exp[−(πk/L)²/2] sin(2πkp)/(πk).

These coefficients are the normal characteristic function at the Fourier harmonics, integrated termwise. The wrap and tail-clamp errors are on the scale of the normal probability beyond 9 standard deviations; the Fourier tail is exponentially small. Consecutive differences give the 80 finite-bin masses, with the first CDF and last survival probability giving the tails. A ReLU on the differences and tails removes negative roundoff. Boundaries match the specified edges (the continuous distributions have no endpoint atoms).

## Mixing and limitations

At workspace j, `scale` is the quadrature weight divided by √D. The value payload contains `scale` times a one-hot frequency bin and `scale` times the conditional response histogram. The final constant-query head has key ell on the workspaces. Non-workspace rows have zero value payload and their scores also have a −1024 penalty; their default calculation frequency is that of the first integration point. The query starts with zero payload so its final residual contains the softmax-weighted sum only. Independent mass normalizations cancel the common softmax denominator and normalize both approximations with the integrated evidence. The frequency calculation is independent of the query; both calculations are invariant to observation permutations up to arithmetic roundoff. With no observations β=0, D=λ² and V=1+λ. With one observation D=λ(1+λ) and the evidence is constant across frequency.

The main non-roundoff approximation is numerical integration of the continuous frequency prior, not a midpoint model for the bins. Fixed quadrature may underresolve extremely narrow likelihoods or rapid changes in the conditional predictive distribution, especially for atypically large signals. The routing table supports n through 32, and the trigonometric calculation uses the numerical query time directly (including extrapolation). As with finite-precision linear algebra this is not intended for readings of arbitrary floating-point magnitude. All tensors come from routing identities, the specified prior and noise, and deterministic analytical approximations.
