# Written, not trained

**Can AI design the way neural networks learn?** Joel A. Paulson, Department of Chemical and Biological Engineering, University of Wisconsin–Madison.

[Read the interactive article](https://paulsonlab.github.io/probabilistic-wsp/) · [Experiment records and original assignments](experiments/index.html) · [Technical supplement](supplement/index.html) · [Citation](citation.bib) · [Licenses and third-party notices](NOTICE.html)

The Gaussian-process and oscillator demonstrations execute the original neural weights locally in your browser. The two Minesweeper games replay recorded observations, risk estimates and selected moves. The experiment records provide research briefs, constructors, explanations and architecture specifications where applicable. The supplement gives the methods, denominators and limits of the comparisons.

The included numerical excerpts support inspection of the published figures and selected calculations. Reproducing the complete evaluations requires the private scientific archive, including its evaluation banks and execution environments. The pinned evidence revision is `fb069f4a2ba44fe17e00623771a04abd18a98309`.

To run locally, place this directory under the name `probabilistic-wsp` and serve its parent with `python3 -m http.server 8780 --bind 127.0.0.1`. Open `http://127.0.0.1:8780/probabilistic-wsp/`.

Original software and weights use MIT. Original article and research materials use CC BY 4.0 within the scope of the author’s rights.
