# Numerical transformer and submission format

## Raw data and output units

The context is a finite float64 array X of shape (n,d) and a response vector y of length n. The independent query has d finite raw features. The supported n values are 16, 32 and 64, and d ranges from 1 to 32. The adapter calculates each feature's mean and population standard deviation from the n context rows. It does the same for the response. It subtracts each context mean and divides by the corresponding context standard deviation. A zero standard deviation uses 1. The query uses the context feature statistics. All values remain unclipped. The interpreter computes the mean and spread in power-of-two units for numerical stability.

Each stream contains n observation tokens, the query token at index n, and w optional workspace tokens. Each token has 68 channels. Channels 0–31 contain standardized feature values with zero padding. Channels 32–63 are one for a present feature and zero for padding, on observations and query. Channel 64 holds the standardized observed response, with zero on the query. Channels 65, 66 and 67 are one-hot observation, query and workspace flags. A workspace token has zeros in its other 65 channels. Each stream contains one query. Separate streams share no states.

The final query state passes through one affine map with nine outputs. These numbers are standardized quantiles in the order given in AUTHOR.md. Each is multiplied by the context response standard deviation and shifted by the context response mean, using the same zero-spread convention. A crossing, nonfinite or unrepresentable row is invalid at either readout stage. There is no sorting or clipping. Diagnostics display an invalid row as nine nulls.

## Architecture and tensors

The JSON object has exactly `version` (integer 1), `width` (positive integer D), `workspace` (nonnegative integer w), `positions` (`none` or `absolute`) and a nonempty `stages` list. Matrix products act on row vectors. Embed each token through `input.W[68,D]` and `input.b[D]`. Add the corresponding row of `workspace[w,D]` to each workspace embedding when w>0. Absolute positions add `position[65+w,D]` at matching sequence indices, starting at zero. Omit tensors for unused options.

Each stage has exactly `repeat` and `layers`. Its four nonnegative integer repeat coefficients [a,b,c,e] give a+b·n+c·n²+e·ceil(log₂(n+1)) repetitions. At least one coefficient is positive. The nonempty layer list executes in order each time. All repetitions of a stage reuse that stage's weights. Distinct stage and layer indices have independent tensor names.

Each layer has exactly `heads` (a list of [dk,dv] positive integer pairs), `ff` (nonnegative hidden width f), `activation` (identity, relu, tanh, sigmoid, silu, gelu or sin), `gated` (boolean) and `norm` (none or pre). At least one sublayer is enabled. Gating needs f>0.

1. Attention uses affine Q, K and V from the same states. For each head take row-wise stabilized softmax of QKᵀ/√dk, multiply by V and apply the output matrix. Add the sum of all head outputs and one shared bias to the residual. Each token can attend to every token in its own stream.
2. Feedforward applies the chosen activation to an affine map of the updated states. Gating multiplies this result elementwise by a separate affine map of the same input. Apply the output affine map and add to the residual. GELU uses the tanh approximation with coefficient 0.044715. SiLU is x·sigmoid(x). Sine uses radians.
3. Pre-normalization operates across the D channels of each token separately before each enabled sublayer. It uses population variance, epsilon 0.00001, a gain vector and a bias vector. The residual retains its original scale.

Prefix each layer tensor by `s{i}.l{j}.` using zero-based indices. Head k requires `h{k}.q.W[D,dk]`, `h{k}.k.W[D,dk]`, `h{k}.v.W[D,dv]`, their matching output-width biases with suffix `.b`, and `h{k}.o.W[dv,D]`. All heads share one `att.b[D]`. Feedforward requires `in.W[D,f]`, `in.b[f]`, `out.W[f,D]`, `out.b[D]`. Gating adds `gate.W[D,f]` and `gate.b[f]`. Pre-normalization allocates `att.gain[D]`, `att.bias[D]`, `ff.gain[D]` and `ff.bias[D]` for enabled sublayers only. Unprefixed `out.W[D,9]` and `out.b[9]` read the final query state. The functions shapes, block, cost and predict in network.py give the exact contract.

## Resource limits

The architecture file has a 1 MiB ceiling. The full shapes of all float64 tensors, including padding, zeros and unused positions, have a combined 512 MiB ceiling. A fixed matrix with at least 4,096 entries and at most one eighth nonzero is compiled into transposed CSR. The linear maps charge two units per dense entry or stored sparse coefficient per token, with at least two units per output channel for sparse maps. Attention between states charges dense products. Each query has ceilings of 25 billion matrix-operation units and 2 GiB estimated temporary arrays. Build admission checks the primary size of 32 with the actual weights. A network that exceeds a ceiling at 64 can still be evaluated at the smaller sizes. Its 64-row predictions count as unassessed. The interpreter splits independent streams into batches according to the working-array estimate. Wall time also limits what can be executed.

Each constructor gets 300 wall seconds, 270 soft CPU seconds and a 3 GiB sampled memory ceiling. Its build() returns a dictionary of all named tensors. The sealed worker writes contiguous little-endian float64 arrays in an uncompressed NPZ. The workspace has 8 GiB with deduplication and a final rebuild reserve. The evaluator reads architecture.json and weights.npz with a numeric-only reader. Each eligible final selection has a freshly rebuilt matching tensor archive.
