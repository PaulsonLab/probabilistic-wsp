/* Interactive evidence tables for the technical supplement. */
(function () {
  "use strict";
  const DATA = window.WSP_DATA;
  if (!DATA) return;
  function initSupplementExhibits() {
    const supBlk = document.getElementById("sup-wt-block-select");
    if (supBlk && DATA.writtenTab) {
      const wt = DATA.writtenTab;
      wt.blocks.forEach(b => {
        const opt = document.createElement("option");
        opt.value = String(b.block);
        opt.textContent = `Feature layout ${b.block}` + (b.block === 0 ? " (prespecified)" : "");
        supBlk.appendChild(opt);
      });
      const renderSupBlock = () => {
        const b = wt.blocks[+supBlk.value] || wt.blocks[0];
        const tbody = document.getElementById("sup-wt-block-tbody");
        if (!tbody) return;
        tbody.innerHTML = wt.family_names.map((nm, i) => `
          <tr>
            <td><strong>${nm}</strong></td>
            <td>${(100 * b.linear_weights[i]).toFixed(3)}%</td>
            <td>${(100 * b.noise_weights[i]).toFixed(3)}%</td>
            <td>${(100 * b.fixed_weights[i]).toFixed(3)}%</td>
          </tr>
        `).join("");
        const regOut = document.getElementById("sup-wt-block-regimes");
        if (regOut) {
          regOut.textContent = `Layout ${b.block} · Linear-vs-noise score TV = ${b.tv_linear_vs_noise.toFixed(4)} · Linear loss reduction vs. fixed: ${b.regimes.linear.reduction_pct >= 0 ? "+" : ""}${b.regimes.linear.reduction_pct.toFixed(2)}%.`;
        }
      };
      supBlk.addEventListener("change", renderSupBlock);
      renderSupBlock();
    }

    /* D3/D4 Prior Switch in supplement (uses archived `cross_D3` trial key) */
    const supSwap = document.getElementById("sup-prior-switch");
    if (supSwap && DATA.minesweeper && DATA.minesweeper.prior_switch) {
      const ps = DATA.minesweeper.prior_switch;
      let mode = "B_orig";
      const renderSwap = () => {
        supSwap.querySelectorAll("[data-sup-swap]").forEach(btn => {
          btn.setAttribute("aria-pressed", String(btn.dataset.supSwap === mode));
        });
        const [pKey, kind] = mode.split("_");
        const arm = ps[pKey];
        const d3 = arm.actions.find(a => a.coord === "D3");
        const d4 = arm.actions.find(a => a.coord === "D4");
        const tr = arm.trials.cross_D3;
        const sD3 = kind === "swap" ? tr.score_D3 : d3.neural_score;
        const sD4 = kind === "swap" ? tr.score_D4 : d4.neural_score;
        const choice = kind === "swap" ? tr.choice_coord : arm.chosen_coord;
        const out = document.getElementById("sup-swap-readout");
        if (out) {
          out.innerHTML = `
            <div class="stat-box"><span class="lbl">Selected move (Prior ${pKey})</span><span class="val">${choice}</span><span class="sub">Immediate mine risk: 1/4 on both D3 &amp; D4</span></div>
            <div class="stat-box"><span class="lbl">D3 neighborhood signal J</span><span class="val">${(kind === "swap" ? tr.after_J : tr.before_J).toFixed(6)}</span><span class="sub">Action score: ${sD3.toFixed(6)} (exact win ${d3.exact_win})</span></div>
            <div class="stat-box"><span class="lbl">D4 action score</span><span class="val">${sD4.toFixed(6)}</span><span class="sub">Exact optimal win: ${d4.exact_win}</span></div>
          `;
        }
      };
      supSwap.querySelectorAll("[data-sup-swap]").forEach(btn => {
        btn.addEventListener("click", () => { mode = btn.dataset.supSwap; renderSwap(); });
      });
      renderSwap();
    }
  }

  initSupplementExhibits();
  const fallback = document.getElementById("chart-fallback");
  if (fallback) fallback.hidden = true;
})();
