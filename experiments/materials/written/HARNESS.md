# Author workbench

Your only tool is `workbench(action,payload)`. The payload is a string containing a JSON object. Tool replies are text containing JSON. Calls, rejections, edits and numerical results are recorded outside the author workspace. Actions run serially. There is no shell, hidden-evaluation action or general file path.

| Action | Payload fields | Result |
|---|---|---|
| read | name; optional start, lines (1-based line window) | Text of AUTHOR.md, CONTRACT.md, HARNESS.md, runner.py, worker.py or one of your own text files. |
| write | name, text | Replace build.py, architecture.json, explanation.md or notes.md. Each version is retained. |
| build | reason | Execute the current constructor in a fresh mathematical worker. Save the architecture, source, tensors and explanation. Return checkpoint id, counts, constructor output and projected per-size costs, including any limits exceeded at 32 or 64. An explanation can be provisional. |
| tensor | checkpoint, reason, name and optional offset, count | Inspect up to 256 consecutive entries of a frozen tensor in C row-major order. Reads no examples. |
| dev | checkpoint, reason | Charge one of 20 calls before evaluation. Return mean predictive TV and marginal absolute error on valid streams, plus missing/invalid counts per size on one fixed panel. Inputs and rows on that panel stay with the evaluator. |
| probe | checkpoint, reason, context, queries; optional stage, step, rows, channels | Use 0–16 hand-designed rows of seven numbers and 1–4 six-coordinate queries, each coordinate in [−1,1]. Return reference and network outputs as arrays of shape (queries,59), in the assignment’s order. For one query, request one stage/repetition state, up to 16 rows and 32 channels. Embedding is stage −1, step 0. At most 64 calls. |
| component | checkpoint, reason, stage, layer, states; optional rows, channels | Apply one frozen layer to your finite, hand-designed token states. Supply 1 to 17+w rows of exactly d components; the returned slice defaults to 8 rows × 16 channels. At most 128 calls. |
| status | empty object | Check elapsed and remaining wall seconds, checkpoints, final selection, remaining calls and disk headroom. The remaining time includes prior technical attempts and the agreement expiry. A final-rebuild reserve is held back. |
| submit | checkpoint, reason | Freeze the specified successful checkpoint with your current explanation. Rebuild it in a fresh worker to verify numerical identity. Concludes author actions. |

Every future-response bin has positive mathematical probability. A very small exact target may display as zero when converted to ordinary float64 in a probe. The evaluator retains the reference in log space and treats every emitted zero as a support failure.

For dev, probe and component, an optional dtype field selects float64 (default) or float32. Both precisions share the same development counters.

The constructor returns a dictionary from `build()`. NumPy (`np`) and `math` are preloaded. Ordinary mathematical Python includes imports of allowed numeric functions, for and while loops, functions and lambdas, indexing, comprehensions, assertions and arithmetic. Use `print` to inspect deterministic calculations inside a build. The worker returns up to 2,048 characters on success and the final part of its error output on failure, with a source line when available. The allowed numerical names, builtins and syntax appear in `worker.py`. Arrays, analytic coefficient construction and linear algebra on known mathematical objects are allowed. The broker supplies no filesystem, subprocesses, network, random generators, evaluation inputs or network execution to the constructor. Use the typed calls for all empirical testing.

Status and replies use logical checkpoint IDs. Logging is automatic; include your hypothesis or diagnosis in the reason string. You may inspect or replace your own text through read/write. For nonfinite diagnostic values the display uses JSON null. A call that attempts numerical evaluation spends a slot even if malformed or unsuccessful. Time starts at dispatch and includes tools. If you need a neutral continuation in the same session, end a turn with exactly CONTINUE. Any other final message closes the session. If the session ends before explicit submission, all accepted checkpoints remain available as incomplete exploratory artifacts. There is no hidden selection among those artifacts.
