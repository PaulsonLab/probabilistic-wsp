# Numerical transformer and submission format · Minesweeper

The same architecture and tensor archive process every supported board. The network reads a partially observed board and produces two rectangular arrays, one mine probability and one reveal-action output per cell. The environment decides which actions are legal.

## Observable input

A board is a JSON object with integer `rows`, `cols`, `mines`, a rectangular integer `cells` array and an optional `factors` list. Each dimension is 1–30 and the product is at most 480. `mines` gives the total mine count, from zero through the number of cells. Covered cells contain −1. Visible cells contain their clue from 0 through 8. Coordinates are zero-based and start at the upper left.

The default factor list is empty. Each of up to eight entries has the form `{"a":[ra,ca],"b":[rb,cb],"table":[[w00,w01],[w10,w11]]}`. Endpoints refer to board coordinates. Row index 0/1 of the table describes the safe/mine status at endpoint A and column index 0/1 the safe/mine status at B. All four entries must be finite and strictly positive. The adapter preserves order, orientation and numeric values.

The token sequence contains the board token, all cells in row-major order, all supplied factor tokens in input order, then the declared workspace tokens. The unscaled numeric feature vector has 19 columns.

| Zero-based column | Meaning |
| --- | --- |
| 0–3 | One-hot type in the order board, cell, factor, workspace |
| 4–5 | Cell row and column on cell tokens |
| 6–7 | Visibility indicator and numeric clue on cell tokens. A covered cell has (0,0) and a visible zero has (1,0). |
| 8–10 | Rows, columns and total mines, repeated on every token |
| 11–14 | A row, A column, B row, B column on factor tokens |
| 15–18 | Factor values in order w00, w01, w10, w11 on factor tokens |

Inapplicable columns contain zero. Each forward pass starts from this sequence alone. There is no padding on a single board. The evaluator stores legal-action information outside the network and considers only covered cells when selecting a reveal.

## Architecture

`architecture.json` contains exactly these fields. Integer quantities are JSON integers.

| Field | Value |
| --- | --- |
| `version` | 1 |
| `width` | Positive residual width D |
| `workspace` | Nonnegative number W of persistent tokens within one forward pass |
| `positions` | `"none"` or `"absolute"` |
| `mine_output` | `"probability"` or `"sigmoid"` |
| `action_output` | `"score"`, `"probability"` or `"sigmoid"` |
| `stages` | Ordered list of stage objects. An empty list gives an embedding and readout only. |

Each stage has exactly `repeat` and `layers`. `repeat` is a three-entry array for inference budgets 1, 2 and 4 respectively. The primary budget is **2**. Each entry is an integer K for K traversals or `[a,b,c,d]` giving a + bN + cN² + d·bit_length(N) traversals for N board cells. All coefficients are nonnegative integers, componentwise nondecreasing across budgets when K is expanded to `[K,0,0,0]`. At least one coefficient must be positive at budget 4. A zero traversal count omits that stage at the selected budget. `[1,1,1]` traverses a stage once at each budget, while `[1,2,4]` traverses it one, two or four times. The hidden state carries through every layer, traversal and stage. Every traversal of a stage uses that stage's same tensors. Distinct layer and stage indices own distinct tensor names.

Each stage's `layers` is a nonempty ordered list. Each layer has exactly the following fields.

| Field | Value |
| --- | --- |
| `heads` | List of `[key_width,value_width]` or `[key_width,value_width,mask]`. Widths are positive integers. |
| `ff` | Nonnegative feedforward width F. Zero omits the feedforward sublayer. |
| `activation` | `"identity"`, `"relu"`, `"tanh"`, `"sigmoid"`, `"silu"`, `"gelu"` (tanh approximation) or `"sin"` |
| `gated` | Boolean. Gating requires F > 0. |
| `norm` | `"none"` or `"pre"` |

Each layer must contain at least one attention head or a feedforward sublayer. A head's default `"all"` mask admits all tokens. With `"causal"`, query token i admits keys with sequence index j ≤ i, including itself. Each mask uses only token ordering.

The initial state is the raw feature matrix times `input.W`, plus `input.b`. Workspace rows also receive their own vectors in `workspace`. Absolute positions add successive rows from `position` across the entire sequence. All learned or constructed values belong in the submitted archive.

A layer applies attention, then feedforward, each as an additive residual. For `"pre"`, the input to each active sublayer is normalized independently per token with population variance, denominator √(variance + 10⁻⁵), then scaled and shifted by its gain and bias. For each head Q, K and V are affine projections of this input. Masked row-wise softmax of QKᵀ/√key_width weights the values. Each head's result is multiplied by its output matrix. The head contributions and one layer attention bias are added to the incoming state. The feedforward sublayer applies the activation to its input affine map, optionally multiplies elementwise by a separate affine gate, and applies an output affine map. The result is added to the incoming state.

## Submission and reconstruction

Supply `architecture.json` and deterministic numerical construction source `build.py`. The workbench calls `build()` with no arguments. Its return value must be a dictionary with every tensor named by `shapes(spec)` and the exact corresponding shapes. A fresh build must reproduce all finite float64 values. The trusted build service serializes the returned arrays into `weights.npz`. Scoring loads the frozen JSON and archive directly. The interpreter has no build-source execution path.

| Tensor | Shape |
| --- | --- |
| `input.W`, `input.b` | (19,D), (D,) |
| `out.W`, `out.b` | (D,2), (2,) |
| `workspace` when W > 0 | (W,D) |
| `position` for absolute positions | (489+W,D) |

For stage i and layer j, write P = `s{i}.l{j}.`. For its attention head k, H = P + `h{k}.`. The indices begin at zero.

| Suffix after prefix | Shape |
| --- | --- |
| H + `q.W`, `k.W`; H + `q.b`, `k.b` | (D,key_width) and (key_width,) respectively |
| H + `v.W`, `v.b`, `o.W` | (D,value_width), (value_width,), (value_width,D) |
| P + `att.b` when heads are present | (D,) |
| P + `in.W`, `in.b`, `out.W`, `out.b` when F > 0 | (D,F), (F,), (F,D), (D,) |
| P + `gate.W`, `gate.b` when gated | (D,F), (F,) |
| P + `att.gain`, `att.bias` for normalized attention | (D,), (D,) |
| P + `ff.gain`, `ff.bias` for normalized feedforward | (D,), (D,) |

Archive entries use exactly one `name.npy` per required tensor in an uncompressed ZIP, C-contiguous little-endian float64 NPY v1. The loader rejects duplicate or extra entries, missing arrays, wrong shapes, unsupported encodings and nonfinite stored weights. JSON duplicate keys and nonstandard numeric constants are rejected.

## Outputs and controls

The final readout is `H_cells @ out.W + out.b`, with mine in column zero and action in column one. A probability readout requires each raw value to be finite and within [0,1]. A sigmoid readout applies the logistic function to each finite raw value. Mine outputs represent the probability of a mine. An action output declared `"probability"` or `"sigmoid"` represents the claimed eventual-win probability conditional on revealing that cell. An action `"score"` accepts any finite real and ranks actions by descending value. Each invalid scalar is returned as NaN in its own output cell and head. There is no clipping, cross-cell normalization or fall-through to a different action rule. The host controls ties and evaluator handling of invalid values.

`shapes(spec)` returns the exact tensor dictionary schema. `load(folder)` returns the validated specification and weights. `stats(spec,weights)` reports dense parameters and bytes, nonzeros, sparse matrix names and index bytes. `cost(spec,rows,cols,n_factors=0,budget=2,weights=None)` reports the dispatch estimate before a call. Passing the loaded weights includes the actual sparse indices in that estimate.

`predict(spec,weights,state,budget=2)` returns `{"mine": array, "action": array}`, each of shape (rows,cols), including revealed cells. The trusted diagnostic option `observe(event,hidden,outputs)` receives read-only numeric snapshots after embedding and after each completed attention or feedforward residual. Events contain `stage`, `repetition`, `layer` and `component`. Stage and layer start at zero and repetition starts at one. The embedding event has indices −1,0,−1 and component `"input"`. Later components are `"attention"` and `"ff"`. The same call accepts `ablate`, a sequence of selectors `("stage",i)`, `("layer",i,j)`, `("attention",i,j)`, `("head",i,j,k)` or `("ff",i,j)`. Each selector skips the specified contribution across all its traversals. Skipping a single head retains the shared attention bias.

`component(spec,weights,stage,layer,states)` directly applies one full layer to a supplied finite matrix of shape (tokens,D) and returns its numerical output matrix. `with_precision(weights,"float32")` creates independently indexable float32 weights for a sensitivity check. Submitted and scored tensors are float64.

## Resource accounting

The loader validates the architecture, tensor storage and archive integrity. Each prediction independently checks the requested dimensions, factor count and inference budget using the actual sparse indices. Ordinary beginner gameplay uses 9×9 boards, zero factors and budget 2. A construction can exceed the beginner limit and still receive evaluation on eligible 4×4 positions. Standard intermediate 16×16 and expert 16×30 each receive their own check. A direct layer call checks the supplied sequence length and layer cost.

The architecture file limit is 1 MiB and total dense tensor storage is limited to 512 MiB (67,108,864 float64 entries before container overhead). A fixed matrix with at least 4,096 entries and at most 1/8 nonzero is evaluated with a deterministic compressed sparse row index of its transpose. The dense archive, full parameter count, nonzero count and extra index memory are recorded separately. The runner counts two operations per multiply-add. A dense projection charges its full dimensions and a sparse projection charges the larger of its true nonzero count and output width per token. Token mixing matrices are dense. A separate element-work estimate covers row normalization, activations, softmax and related writes. Both estimates are expressed in scalar-operation units. These estimates describe nominal work on one board.

The ceilings per call are 32,000,000,000 total operation units, 65,536 estimated kernel dispatches, 512 MiB estimated temporary working memory and five seconds of wall time. The scratch estimate uses conservative float64 array sizes for the largest sublayer. It excludes resident tensor storage, sparse indices and interpreter overhead. Wall time is checked between layers and at return. The scorer's independent ten-second watchdog handles a call blocked in native numerical code. An entire game has a separate charged wall clock. It allows 90 seconds on 9 × 9 (both mine densities and all compute settings), 150 seconds on 16 × 16 and 270 seconds on 16 × 30. It includes board preparation, communication with the inference process, computation, choosing the legal maximum and applying the click on each attempt after the compulsory opening. Trace writes are outside that clock. The independent ten-second decision watchdog or the time remaining for the game, whichever is shorter, bounds each attempt. Timing out forfeits the game. The development timing summaries use the same accounting. Numerical thread counts are fixed to one for reference profiling.
