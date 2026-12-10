# Author workbench

Use workbench(action,payload). The payload is a string encoding a JSON object. Calls run serially. Requests, returned values, source edits, checkpoints and rejections are retained. Include a reason describing your question or diagnosis for every numerical call and submission.

| Action | Payload | Result |
|---|---|---|
| status | Empty object | Time, remaining meters, public-table identifiers, dimensions, disk headroom and successful checkpoints. |
| read | name, optional start and lines | Read a 1-based line window of AUTHOR.md, CONTRACT.md, HARNESS.md, network.py, worker.py, or your own text files. |
| write | name, text | Replace build.py, architecture.json, explanation.md or notes.md. Every version is preserved. |
| dev | mode="analyze", table, reason, source | Run your function analyze(X,y) in a fresh sealed numerical process on one named public table, before or after a build. Return a finite scalar, vector or matrix of at most 256 values. Up to 32 calls. |
| build | reason | Execute build() in a fresh sealed worker using the current architecture. Save and return the checkpoint identifier, tensor inventory and charged costs for every size, including any 64-row limit. |
| tensor | checkpoint, reason, name, optional offset and count | Read up to 256 entries of a named tensor in row-major order. |
| dev | mode="score", checkpoint, reason, optional table | Score the network on a fixed nested context and four fixed query rows from distinct held-out groups for each public table requested. Omit table for all eight. Returns mean valid proper loss in raw response units and in context response standard deviations, invalid count and full query denominator per size. Up to 20 calls. |
| probe | checkpoint, reason, X, y, queries, optional stage, step, rows and channels | Supply 16, 32 or 64 hand-designed rows and 1–4 independent queries of the same width. Get the nine network predictions. With one query also inspect up to 16 token rows and 32 channels after a specified stage and repetition. Embedding is stage −1, step 0. Up to 64 calls. |
| component | checkpoint, reason, stage, layer, states, optional rows and channels | Apply one frozen layer to 1 through 65+w caller-supplied token states of width D. Read up to 8 rows and 16 channels. Up to 128 calls. |
| submit | checkpoint, reason | Rebuild the chosen artifact in a new worker, verify identical weights, freeze it with your current explanation and close the session. |

For example, an untrained public data inspection can use `def analyze(X, y): return np.array([X.shape[0], X.shape[1], y[0]])`. Results carry the returned shape and values. The function receives the full anonymous public table X and y in original units. It cannot read the filesystem, other tables, a checkpoint, processes or the network. Each analysis allows 32 KiB source, 30 wall seconds, 25 soft CPU seconds and 1 GiB sampled memory. The numerical operations and builtins in worker.py apply to both workers. Analysis additionally allows quantile, percentile, corrcoef, cov, histogram, histogram2d, bincount, lexsort, searchsorted, lstsq, ptp and average. A constructor gets preloaded np and math, its own numerical source, and no examples. Constructor print output is capped at 2,048 characters.

Declared development calls spend their slot before the computation, including rejections. A dev payload that cannot be parsed or assigned to analysis spends one checkpoint-score slot. All calls share the elapsed deadline. Code and output must support the provenance review described in the assignment. For a continuation in the same session, end with exactly CONTINUE. An explicit selection is required for scientific scoring. The collector preserves unfinished checkpoints as incomplete.
