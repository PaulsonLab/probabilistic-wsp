/* Sections II & III:
 * - Figure 2A: Concrete (MPa) & Airfoil (dB) 16 -> 32 -> 64 quantile intervals (exact archived readouts).
 * - Figure 2B: Prominent headline KPI strip (0.956 ensemble ratio & 20/20 scaling with 22.5% avg. loss
 *   reduction) + 20 concealed real-table source families & internal score-replacement audit.
 * - Figure 3A: Animated recorded Minesweeper gameplay replay (Beginner 9x9 & Intermediate 16x16 archived
 *   neural trajectories with play, pause, back, step, reset, and mine-risk overlay; stops cleanly at end).
 * - Figure 3B: Single-board Position 848 forced-A1 decision first, with expandable 5-world & posterior
 *   attention explanation.
 * Note: Numerical readouts strictly display archived measured values—never interpolated values. */
(() => {
  "use strict";
  if (typeof STUDIES === "undefined") return;
  const $ = id => document.getElementById(id);
  const NS = "http://www.w3.org/2000/svg";

  const RE = STUDIES.realExamples;
  const WT = STUDIES.writtenTab;
  const MS = STUDIES.minesweeper;
  const MSR = STUDIES.minesweeperReplays;
  const HAS_TABPFN = Boolean(WT.summary && WT.summary.vs_tabpfn);

  const COL = {
    written: "#0d7a6f",
    writtenSoft: "rgba(13,122,111,0.16)",
    trained: "#c0532a",
    trainedSoft: "rgba(192,83,42,0.12)",
    broad: "#6b5ca5",
    ink: "#132326",
    muted: "#5a6d71",
    rule: "#d8dcd5",
    grid: "#e8ebe5"
  };

  function el(parent, name, attrs = {}, text) {
    const n = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    if (text !== undefined) n.textContent = text;
    parent.appendChild(n);
    return n;
  }

  function boxWidth(node, fallback = 520) {
    const r = node.getBoundingClientRect();
    return Math.max(250, Math.round(r.width || node.parentElement?.getBoundingClientRect().width || fallback));
  }

  // ============================================================================================
  // FIGURE 2A: CONCRETE & AIRFOIL PHYSICAL MEASUREMENTS (16 -> 32 -> 64 ROWS)
  // ============================================================================================
  let wtSizeFocus = "all";
  let wtPlayTimers = [];

  function stopWtPlay() {
    wtPlayTimers.forEach(clearTimeout);
    wtPlayTimers = [];
    const btn = $("wt-size-play");
    if (btn) btn.textContent = "▶ Step 16 → 64";
  }

  function setWtSizeFocus(sz) {
    wtSizeFocus = sz;
    document.querySelectorAll("[data-wt-size]").forEach(b =>
      b.setAttribute("aria-pressed", String(b.dataset.wtSize === sz))
    );
    drawPhysicalExamples();
  }

  document.querySelectorAll("[data-wt-size]").forEach(btn => {
    btn.addEventListener("click", () => {
      stopWtPlay();
      setWtSizeFocus(btn.dataset.wtSize);
    });
  });

  $("wt-size-play")?.addEventListener("click", () => {
    if (wtPlayTimers.length) {
      stopWtPlay();
      return;
    }
    $("wt-size-play").textContent = "Stepping…";
    setWtSizeFocus("16");
    wtPlayTimers.push(setTimeout(() => setWtSizeFocus("32"), 900));
    wtPlayTimers.push(setTimeout(() => setWtSizeFocus("64"), 1800));
    wtPlayTimers.push(setTimeout(() => {
      setWtSizeFocus("all");
      stopWtPlay();
    }, 2900));
  });

  function drawSinglePhysicalSvg(svg, ex, domRange, ticks) {
    if (!svg || !ex) return;
    const W = boxWidth(svg, 490);
    const narrow = W < 360;
    const H = 224;
    svg.innerHTML = "";
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);

    const left = narrow ? 54 : 64;
    const right = W - 14;
    const top = 46;
    const rowH = 46;
    const axisY = top + 3 * rowH + 4;
    const [lo, hi] = domRange;
    const xs = v => left + ((v - lo) / (hi - lo)) * (right - left);

    el(svg, "text", { x: 4, y: 16, "font-size": 12.8, "font-weight": 700, fill: COL.ink }, `${ex.title} (${ex.unit})`);

    const ax = el(svg, "g", { class: "ax" });
    ticks.forEach(tv => {
      el(svg, "line", { x1: xs(tv), y1: top - 4, x2: xs(tv), y2: axisY, stroke: COL.grid });
      el(ax, "text", { x: xs(tv), y: axisY + 15, "text-anchor": "middle" }, String(tv));
    });
    el(ax, "line", { x1: left, y1: axisY, x2: right, y2: axisY });

    const obsX = xs(ex.observed);
    el(svg, "line", {
      x1: obsX, y1: top - 8, x2: obsX, y2: axisY,
      stroke: COL.ink, "stroke-width": 1.5, "stroke-dasharray": "3 3"
    });
    const obsAnchor = obsX > W / 2 ? "end" : "start";
    const obsDx = obsAnchor === "end" ? -6 : 6;
    el(svg, "text", {
      x: obsX + obsDx, y: 33, "text-anchor": obsAnchor,
      "font-size": 10.6, "font-weight": 700, fill: COL.ink
    }, `Observed ${ex.observed.toFixed(2)} ${ex.unit}`);

    ["16", "32", "64"].forEach((sz, idx) => {
      const y0 = top + idx * rowH;
      const active = wtSizeFocus === "all" || wtSizeFocus === sz;
      const opacity = active ? 1 : 0.24;
      if (idx > 0) {
        el(svg, "line", { x1: 4, y1: y0 - 2, x2: right, y2: y0 - 2, stroke: COL.rule, "stroke-dasharray": "2 3" });
      }
      const g = el(svg, "g", { opacity, style: "cursor:pointer" });
      el(g, "rect", { x: 0, y: y0 - 2, width: W, height: rowH - 2, fill: "transparent" });
      g.addEventListener("click", () => {
        stopWtPlay();
        setWtSizeFocus(wtSizeFocus === sz ? "all" : sz);
      });

      el(g, "text", {
        x: 4, y: y0 + 25,
        "font-size": 11.5, "font-weight": wtSizeFocus === sz ? 700 : 600,
        fill: wtSizeFocus === sz ? COL.written : COL.ink
      }, `${sz} rows`);

      const drawInterval = (q, y, color) => {
        el(g, "line", { x1: xs(q[0]), y1: y, x2: xs(q[8]), y2: y, stroke: color, "stroke-width": 1.6 });
        el(g, "line", { x1: xs(q[0]), y1: y - 3.5, x2: xs(q[0]), y2: y + 3.5, stroke: color, "stroke-width": 1.4 });
        el(g, "line", { x1: xs(q[8]), y1: y - 3.5, x2: xs(q[8]), y2: y + 3.5, stroke: color, "stroke-width": 1.4 });
        el(g, "line", { x1: xs(q[2]), y1: y, x2: xs(q[6]), y2: y, stroke: color, "stroke-width": 4.4, "stroke-linecap": "round" });
        el(g, "circle", { cx: xs(q[4]), cy: y, r: 4.2, fill: "#fff", stroke: color, "stroke-width": 2.1 });
      };

      drawInterval(ex.sizes[sz].written, y0 + 13, COL.written);
      drawInterval(ex.sizes[sz].ensemble, y0 + 30, COL.trained);
    });
  }

  function drawPhysicalExamples() {
    drawSinglePhysicalSvg($("svg-wt-concrete"), RE.concrete, [14, 66], [20, 30, 40, 50, 60]);
    drawSinglePhysicalSvg($("svg-wt-airfoil"), RE.airfoil, [100, 136], [105, 115, 125, 135]);

    const ro = $("wt-phys-readout");
    if (!ro) return;
    const sz = wtSizeFocus === "all" ? "64" : wtSizeFocus;
    const cw = RE.concrete.sizes[sz].written;
    const aw = RE.airfoil.sizes[sz].written;
    const prefix = wtSizeFocus === "all" ? "At 64 context rows" : `Selected (${sz} context rows)`;
    ro.innerHTML =
      `<span><b>${prefix} · Concrete (obs. 57.22 MPa):</b> WrittenTab median <code>${cw[4].toFixed(2)}</code>, 90% [${cw[0].toFixed(2)}, ${cw[8].toFixed(2)}] MPa</span>` +
      `<span><b>Airfoil (obs. 110.84 dB):</b> WrittenTab median <code>${aw[4].toFixed(2)}</code>, 90% [${aw[0].toFixed(2)}, ${aw[8].toFixed(2)}] dB</span>`;
  }

  // ============================================================================================
  // FIGURE 2B: 20 CONCEALED SOURCE FAMILIES (BENCHMARK, 16->64 SCALING, SCORE AUDIT)
  // ============================================================================================
  let wtTab = "benchmark";
  let selectedSourceKey = "modeldata/concrete";

  function getOrderedSources() {
    const copy = WT.sources.slice();
    if (wtTab === "scaling") copy.sort((a, b) => a.written_64_vs_16 - b.written_64_vs_16);
    else copy.sort((a, b) => a.written_vs_ensemble - b.written_vs_ensemble);
    return copy;
  }

  function populateSourceSelect() {
    const sel = $("wt-source-select");
    if (!sel) return;
    sel.innerHTML = "";
    getOrderedSources().forEach(s => {
      const opt = document.createElement("option");
      opt.value = s.key;
      const dropPct = ((1 - s.written_64_vs_16) * 100).toFixed(1);
      const metricStr = wtTab === "scaling"
        ? `−${dropPct}% (${s.written_64_vs_16.toFixed(3)})`
        : `32-row = ${s.written_vs_ensemble.toFixed(3)}`;
      opt.textContent = `${s.label} (${metricStr})`;
      if (s.key === selectedSourceKey) opt.selected = true;
      sel.appendChild(opt);
    });
  }

  function setWtTab(tabKey) {
    wtTab = tabKey;
    document.querySelectorAll("[data-wt-tab]").forEach(b =>
      b.setAttribute("aria-pressed", String(b.dataset.wtTab === tabKey))
    );
    document.querySelectorAll("[data-wt-jump]").forEach(b =>
      b.setAttribute("aria-pressed", String(b.dataset.wtJump === tabKey))
    );
    const isAudit = wtTab === "audit";
    $("wt-pane-sources").hidden = isAudit;
    $("wt-picker-wrap").hidden = isAudit;
    $("wt-pane-audit").hidden = !isAudit;
    if (!isAudit) populateSourceSelect();
    drawWrittenTabFigure();
  }

  $("wt-source-select")?.addEventListener("change", ev => {
    selectedSourceKey = ev.target.value;
    drawWrittenTabFigure();
  });
  document.querySelectorAll("[data-wt-tab]").forEach(btn => {
    btn.addEventListener("click", () => setWtTab(btn.dataset.wtTab));
  });
  document.querySelectorAll("[data-wt-jump]").forEach(btn => {
    btn.addEventListener("click", () => setWtTab(btn.dataset.wtJump));
  });

  function drawWtSourcesSvg() {
    const svg = $("svg-wt-sources");
    if (!svg) return;
    const W = boxWidth(svg, 920);
    const compact = W < 580;
    const rows = getOrderedSources();
    const rowH = compact ? 24 : 22;
    const top = 30;
    const axisY = top + rows.length * rowH + 6;
    const H = axisY + 38;
    svg.innerHTML = "";
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);

    const labelW = compact ? 132 : 226;
    const left = labelW + 10;
    const right = W - (compact ? 48 : 62);

    const isScaling = wtTab === "scaling";
    const values = rows.flatMap(s => isScaling ? [s.written_64_vs_16, s.ensemble_64_vs_16] :
      [s.written_vs_ensemble, s.tabpfn_vs_ensemble].filter(Number.isFinite));
    const lo = Math.min(isScaling ? 0.50 : 0.72, ...values);
    const hi = Math.max(isScaling ? 1.08 : 1.20, ...values);
    const xs = v => left + ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * (right - left);

    el(svg, "rect", {
      x: left, y: top - 6, width: xs(1.0) - left, height: axisY - (top - 6),
      fill: "rgba(13,122,111,0.055)"
    });
    el(svg, "line", {
      x1: xs(1.0), y1: top - 10, x2: xs(1.0), y2: axisY,
      stroke: COL.ink, "stroke-width": 1.3, "stroke-dasharray": "3 3"
    });

    el(svg, "text", {
      x: compact ? 4 : xs(1.0) - 6, y: 16, "text-anchor": compact ? "start" : "end",
      "font-size": compact ? 10.2 : 11.2, "font-weight": 700, fill: COL.written
    }, isScaling
      ? (compact ? "Lower loss at 64 rows" : "← Lower loss at 64 vs. 16 rows (all 20/20 improve · −22.5% average)")
      : (compact ? "← WrittenTab lower (14/20)" : "← WrittenTab lower loss than CV ensemble (14/20)"));
    if (!compact) {
      el(svg, "text", {
        x: xs(1.0) + 6, y: 16, "text-anchor": "start",
        "font-size": 11.2, "font-weight": 600, fill: COL.muted
      }, isScaling ? "Worse at 64 rows →" : "CV ensemble lower →");
    }

    const ticks = isScaling ? [0.55, 0.70, 0.85, 1.00] : [0.80, 0.90, 1.00, 1.10, 1.20];
    const ax = el(svg, "g", { class: "ax" });
    ticks.forEach(tv => {
      if (tv !== 1.0) {
        el(svg, "line", { x1: xs(tv), y1: top - 4, x2: xs(tv), y2: axisY, stroke: COL.grid });
      }
      el(ax, "text", { x: xs(tv), y: axisY + 15, "text-anchor": "middle" }, tv.toFixed(2));
    });
    el(ax, "line", { x1: left, y1: axisY, x2: right, y2: axisY });
    el(ax, "text", { x: (left + right) / 2, y: axisY + 33, "text-anchor": "middle" },
      compact ? (isScaling ? "Loss ratio · 64 / 16 rows" : "32-row loss / ensemble loss") : isScaling
        ? "Within-family quantile-loss ratio: 64 rows ÷ 16 rows (mean 0.775)"
        : "32-row quantile-loss ratio relative to cross-validated ensemble (mean 0.956)");

    const meanVal = isScaling
      ? WT.primary_endpoint.learning_64_vs_16.ratio
      : WT.primary_endpoint.blend_ratio;
    el(svg, "line", {
      x1: xs(meanVal), y1: top - 4, x2: xs(meanVal), y2: axisY,
      stroke: COL.written, "stroke-width": 1.2, "stroke-dasharray": "2 2", opacity: 0.65
    });

    rows.forEach((s, idx) => {
      const y = top + idx * rowH + rowH * 0.52;
      const isSel = s.key === selectedSourceKey;
      const rowG = el(svg, "g", { style: "cursor:pointer" });
      el(rowG, "rect", {
        x: 2, y: top + idx * rowH, width: W - 4, height: rowH,
        rx: 3, fill: isSel ? "rgba(13,122,111,0.11)" : "transparent"
      });
      const selectThis = () => {
        selectedSourceKey = s.key;
        const sel = $("wt-source-select");
        if (sel) sel.value = s.key;
        drawWtSourcesSvg();
        updateWtDomainReadout();
      };
      rowG.addEventListener("click", selectThis);
      rowG.addEventListener("pointerenter", ev => {
        if (ev.pointerType === "mouse" && selectedSourceKey !== s.key) selectThis();
      });

      const shortLbl = compact && s.label.length > 20 ? s.label.slice(0, 19) + "…" : s.label;
      el(rowG, "text", {
        x: labelW, y: y + 3.8, "text-anchor": "end",
        "font-size": compact ? 10.6 : 11.6,
        "font-weight": isSel ? 700 : 500,
        fill: isSel ? COL.ink : "#2f4347"
      }, shortLbl);

      el(rowG, "line", { x1: left, y1: y, x2: right, y2: y, stroke: isSel ? "#c6d2cf" : "#eef0ea" });

      if (isScaling) {
        const wR = s.written_64_vs_16;
        const eR = s.ensemble_64_vs_16;
        const dropPct = Math.round((1 - wR) * 100);
        el(rowG, "line", { x1: xs(wR), y1: y, x2: xs(1.0), y2: y, stroke: COL.written, "stroke-width": isSel ? 2.6 : 1.7, opacity: 0.72 });
        el(rowG, "circle", { cx: xs(eR), cy: y, r: 3.6, fill: "#fff", stroke: COL.trained, "stroke-width": 1.5 });
        el(rowG, "circle", { cx: xs(wR), cy: y, r: isSel ? 5.2 : 4.2, fill: COL.written });
        el(rowG, "text", {
          x: right + 5, y: y + 3.8, "font-size": 10.5,
          "font-weight": isSel ? 700 : 600, fill: COL.written
        }, `−${dropPct}%`);
      } else {
        const wR = s.written_vs_ensemble;
        if (HAS_TABPFN && typeof s.tabpfn_vs_ensemble === "number") {
          const tx = xs(s.tabpfn_vs_ensemble), d = 3.8;
          el(rowG, "polygon", {
            points: `${tx},${y - d} ${tx + d},${y} ${tx},${y + d} ${tx - d},${y}`,
            fill: COL.trained, opacity: 0.78
          });
        }
        el(rowG, "circle", {
          cx: xs(wR), cy: y, r: isSel ? 5.2 : 4.2,
          fill: wR < 1.0 ? COL.written : "#fff",
          stroke: wR < 1.0 ? COL.written : COL.trained,
          "stroke-width": 1.8
        });
        el(rowG, "text", {
          x: right + 5, y: y + 3.8, "font-size": 10.6,
          "font-weight": isSel ? 700 : 500,
          fill: wR < 1.0 ? COL.written : COL.trained
        }, wR.toFixed(2));
      }
    });

    const leg = $("wt-sources-legend");
    if (leg) {
      if (isScaling) {
        const ec = WT.primary_endpoint.empirical_ratio_curve.written;
        leg.innerHTML =
          `<div class="legend">` +
          `<span><i class="sw-dot" style="background:var(--written)"></i>WrittenTab 64 ÷ 16 loss ratio (20/20 &lt; 1.00 · −22.5% avg.)</span>` +
          `<span><i class="sw-dot" style="background:#fff;border:1.6px solid var(--trained)"></i>CV Ensemble 64 ÷ 16 ratio</span>` +
          `</div>` +
          `<span class="bin-readout">Ratio vs. same-size empirical quantiles: ${ec["16"].toFixed(3)} (16) → ${ec["32"].toFixed(3)} (32) → ${ec["64"].toFixed(3)} (64)</span>`;
      } else {
        leg.innerHTML =
          `<div class="legend">` +
          `<span><i class="sw-dot" style="background:var(--written)"></i>WrittenTab ÷ CV Ensemble (&lt; 1.00)</span>` +
          `<span><i class="sw-dot" style="background:#fff;border:1.6px solid var(--trained)"></i>WrittenTab ÷ CV Ensemble (&gt; 1.00)</span>` +
          (HAS_TABPFN ? `<span><i class="sw-diamond" style="background:var(--trained)"></i>TabPFN-v2 ÷ CV Ensemble</span>` : "") +
          `</div>` +
          `<span class="bin-readout">Mean 0.956 · 95% one-sided upper 0.995 · 90.8% empirical coverage</span>`;
      }
    }
  }

  function updateWtDomainReadout() {
    const ro = $("wt-domain-readout");
    if (!ro) return;
    const s = WT.sources.find(x => x.key === selectedSourceKey) || WT.sources[0];
    if (!s) return;
    if (wtTab === "scaling") {
      const dropPct = ((1 - s.written_64_vs_16) * 100).toFixed(1);
      ro.innerHTML =
        `<span><b>${s.label}:</b> WrittenTab loss <code>${s.sizes["16"].written_loss}</code> (16 rows) → <code>${s.sizes["32"].written_loss}</code> (32 rows) → <code>${s.sizes["64"].written_loss}</code> (64 rows)</span>` +
        `<span><b>16 → 64 change:</b> <code>−${dropPct}%</code> (ratio <code>${s.written_64_vs_16.toFixed(3)}</code>; CV ensemble <code>${s.ensemble_64_vs_16.toFixed(3)}</code>)</span>`;
    } else {
      const tabPart = HAS_TABPFN && typeof s.written_vs_tabpfn === "number"
        ? ` · <b>Written ÷ TabPFN-v2:</b> <code>${s.written_vs_tabpfn.toFixed(3)}</code>`
        : "";
      ro.innerHTML =
        `<span><b>${s.label} (32 rows):</b> Written ÷ CV Ensemble = <code>${s.written_vs_ensemble.toFixed(3)}</code> (loss ${s.written_loss} vs. ${s.ensemble_loss})${tabPart}</span>` +
        `<span><b>90% interval coverage:</b> WrittenTab <code>${(s.written_cov90 * 100).toFixed(1)}%</code> · Ensemble <code>${(s.ensemble_cov90 * 100).toFixed(1)}%</code></span>`;
    }
  }

  function drawWtAuditSvgs() {
    const svgP = $("svg-wt-prefs");
    if (svgP) {
      const W = boxWidth(svgP, 440);
      const H = 236;
      svgP.innerHTML = "";
      svgP.setAttribute("viewBox", `0 0 ${W} ${H}`);

      const b0 = WT.blocks[0];
      const fams = WT.family_names;
      const left = 76, right = W - 44, top = 34, groupH = 38;
      const axisY = top + fams.length * groupH + 2;
      const xs = p => left + p * (right - left);

      el(svgP, "text", { x: 4, y: 17, "font-size": 12.4, "font-weight": 700, fill: COL.ink },
        W < 400 ? "Candidate shares · layout 0" : "Prespecified layout: candidate score shares");

      const ax = el(svgP, "g", { class: "ax" });
      [0, 0.5, 1].forEach(v => {
        el(svgP, "line", { x1: xs(v), y1: top - 4, x2: xs(v), y2: axisY, stroke: COL.grid });
        el(ax, "text", { x: xs(v), y: axisY + 15, "text-anchor": "middle" }, `${Math.round(v * 100)}%`);
      });
      el(ax, "line", { x1: left, y1: axisY, x2: right, y2: axisY });

      fams.forEach((fname, idx) => {
        const y0 = top + idx * groupH;
        const linW = b0.linear_weights[idx];
        const noiW = b0.noise_weights[idx];
        el(svgP, "text", { x: left - 8, y: y0 + 21, "text-anchor": "end", "font-size": 11.5, "font-weight": idx === 3 ? 700 : 600, fill: COL.ink }, fname);

        el(svgP, "rect", { x: left, y: y0 + 6, width: Math.max(2, xs(linW) - left), height: 10, rx: 2, fill: COL.written });
        el(svgP, "text", { x: xs(linW) + 5, y: y0 + 14.5, "font-size": 10.2, fill: COL.written, "font-weight": 600 },
          linW < 0.001 ? `${(linW * 100).toFixed(3)}%` : `${(linW * 100).toFixed(1)}%`);

        el(svgP, "rect", { x: left, y: y0 + 19, width: Math.max(2, xs(noiW) - left), height: 10, rx: 2, fill: COL.trained });
        el(svgP, "text", { x: xs(noiW) + 5, y: y0 + 27.5, "font-size": 10.2, fill: COL.trained, "font-weight": idx === 3 ? 700 : 600 },
          `${(noiW * 100).toFixed(1)}%`);
      });

      el(svgP, "text", { x: 4, y: axisY + 36, "font-size": 10.6, fill: COL.muted },
        "Teal: linear labels · Rust: noise labels");
    }

    const svgR = $("svg-wt-regimes");
    if (svgR) {
      const W = boxWidth(svgR, 440);
      const H = 236;
      svgR.innerHTML = "";
      svgR.setAttribute("viewBox", `0 0 ${W} ${H}`);

      const ns = WT.native_summary;
      const regs = [
        ["linear", "Linear (primary)", ns.regime_reductions_vs_fixed_pct.linear, ns.linear_fieller_ci95_pct],
        ["smooth", "Smooth nonlinear", ns.regime_reductions_vs_fixed_pct.smooth, null],
        ["abrupt", "Abrupt step", ns.regime_reductions_vs_fixed_pct.abrupt, null],
        ["noise", "Independent noise", ns.regime_reductions_vs_fixed_pct.noise, null]
      ];
      const left = 112, right = W - 46, top = 34, groupH = 38;
      const axisY = top + regs.length * groupH + 2;
      const lo = -3.0, hi = 10.0;
      const xs = v => left + ((v - lo) / (hi - lo)) * (right - left);

      el(svgR, "text", { x: 4, y: 17, "font-size": 12.4, "font-weight": 700, fill: COL.ink },
        W < 400 ? "Loss reduction vs. fixed scores" : "Loss reduction vs. fixed dev scores (16 layouts)");

      el(svgR, "line", { x1: xs(0), y1: top - 4, x2: xs(0), y2: axisY, stroke: COL.ink, "stroke-width": 1.2, "stroke-dasharray": "3 3" });
      el(svgR, "line", { x1: xs(5), y1: top - 4, x2: xs(5), y2: axisY, stroke: COL.broad, "stroke-width": 1.2, "stroke-dasharray": "2 2" });
      el(svgR, "text", { x: xs(5), y: top - 7, "text-anchor": "middle", "font-size": 9.8, "font-weight": 700, fill: COL.broad }, "5% bar");

      const ax = el(svgR, "g", { class: "ax" });
      [-2, 0, 5, 10].forEach(v => {
        el(ax, "text", { x: xs(v), y: axisY + 15, "text-anchor": "middle" }, `${v > 0 ? "+" : ""}${v}%`);
      });
      el(ax, "line", { x1: left, y1: axisY, x2: right, y2: axisY });

      regs.forEach(([key, label, val, ci], idx) => {
        const y = top + idx * groupH + 18;
        el(svgR, "text", { x: left - 8, y: y + 4, "text-anchor": "end", "font-size": 11.3, "font-weight": key === "linear" ? 700 : 500, fill: COL.ink }, label);
        const col = val >= 0 ? COL.written : COL.trained;
        const x0 = Math.min(xs(0), xs(val));
        const wBar = Math.max(2, Math.abs(xs(val) - xs(0)));
        el(svgR, "rect", { x: x0, y: y - 6, width: wBar, height: 12, rx: 2, fill: col, opacity: 0.25 });
        if (ci) {
          el(svgR, "line", { x1: xs(ci[0]), y1: y, x2: xs(ci[1]), y2: y, stroke: col, "stroke-width": 2.2 });
        }
        el(svgR, "circle", { cx: xs(val), cy: y, r: 4.5, fill: col });
        const sign = val > 0 ? "+" : "−";
        el(svgR, "text", {
          x: val >= 0 ? xs(ci ? ci[1] : val) + 6 : xs(val) - 6,
          y: y + 3.8,
          "text-anchor": val >= 0 ? "start" : "end",
          "font-size": 10.6, "font-weight": 700, fill: col
        }, `${sign}${Math.abs(val).toFixed(2)}%`);
      });

      el(svgR, "text", { x: 4, y: axisY + 36, "font-size": 10.6, fill: COL.muted },
        "Mean vs. exchanged scores: −0.74%");
    }
  }

  function drawWrittenTabFigure() {
    if (wtTab === "audit") drawWtAuditSvgs();
    else {
      drawWtSourcesSvg();
      updateWtDomainReadout();
    }
  }

  // ============================================================================================
  // FIGURE 3A: RECORDED NEURAL MINESWEEPER GAMEPLAY REPLAY (BEGINNER #3 & INTERMEDIATE #54)
  // ============================================================================================
  let msGameKey = "beginner";
  let msStep = 0;
  let msPlaying = false;
  let msTimer = 0;
  let msShowRisk = true;

  function curGame() {
    return MSR ? MSR[msGameKey] : null;
  }

  function stopMsReplay() {
    if (msTimer) {
      clearTimeout(msTimer);
      msTimer = 0;
    }
    msPlaying = false;
    syncMsReplayButtons();
  }

  function syncMsReplayButtons() {
    const G = curGame();
    if (!G) return;
    const playBtn = $("ms-play-btn");
    if (playBtn) {
      if (msPlaying) playBtn.textContent = "⏸ Pause";
      else if (msStep >= G.turns) playBtn.textContent = "↻ Replay";
      else playBtn.textContent = "▶ Play";
    }
    const prevBtn = $("ms-prev-btn"), nextBtn = $("ms-next-btn");
    if (prevBtn) prevBtn.disabled = msStep <= 0;
    if (nextBtn) nextBtn.disabled = msStep >= G.turns;
    const riskBtn = $("ms-risk-toggle");
    if (riskBtn) {
      riskBtn.setAttribute("aria-pressed", String(msShowRisk));
      riskBtn.textContent = msShowRisk ? "Mine risks: On" : "Mine risks: Off";
    }
    document.querySelectorAll("[data-ms-game]").forEach(b =>
      b.setAttribute("aria-pressed", String(b.dataset.msGame === msGameKey))
    );
  }

  function scheduleMsNextTick() {
    const G = curGame();
    if (!G || !msPlaying) return;
    const delay = msGameKey === "beginner" ? 680 : 210;
    msTimer = setTimeout(() => {
      msTimer = 0;
      if (!msPlaying) return;
      if (msStep < G.turns) {
        msStep += 1;
        renderMsReplay();
        if (msStep >= G.turns) {
          stopMsReplay(); // Stop cleanly when playback finishes
          return;
        }
        scheduleMsNextTick();
      } else {
        stopMsReplay();
      }
    }, delay);
  }

  function riskPercent(r, digits = 2) {
    const pct = r * 100;
    const rounded = Number(pct.toFixed(digits));
    if (r > 0 && rounded === 0) return "<" + (10 ** -digits) + "%";
    if (r < 1 && rounded === 100) return ">" + (100 - 10 ** -digits) + "%";
    return pct.toFixed(digits) + "%";
  }

  function riskBg(r) {
    if (r === null || r === undefined) return "";
    if (r <= 0.002) return "rgba(13, 122, 111, 0.20)";
    if (r >= 0.98) return "rgba(192, 83, 42, 0.25)";
    const t = (r - 0.002) / (0.98 - 0.002);
    const alpha = 0.09 + 0.22 * t;
    return `rgba(218, 142, 52, ${alpha})`;
  }

  function coordLabel(idx, cols) {
    return "ABCDEFGHIJKLMNOP"[idx % cols] + String(Math.floor(idx / cols) + 1);
  }

  function renderMsReplay() {
    const G = curGame();
    const boardEl = $("ms-replay-board");
    if (!G || !boardEl) return;
    syncMsReplayButtons();

    const isDone = msStep >= G.turns;
    const st = isDone ? null : G.steps[msStep];
    const vis = isDone ? G.final_visible : st.visible;
    const prevVis = msStep > 0 ? G.steps[msStep - 1].visible : null;
    const isDense = G.cols > 10;

    boardEl.className = "ms-replay-board" + (isDense ? " dense" : "");
    boardEl.style.gridTemplateColumns = `repeat(${G.cols}, minmax(0, 1fr))`;
    boardEl.innerHTML = "";

    const hoverOut = $("ms-hover-readout");
    if (hoverOut) hoverOut.textContent = isDone ? "All safe squares are open." : "Point to a square, or focus the board and use the arrow keys to inspect it.";
    let inspected = st?.action ?? 0;
    boardEl.onkeydown = ev => {
      const jumps = {ArrowUp: -G.cols, ArrowDown: G.cols, ArrowLeft: -1, ArrowRight: 1};
      if (!(ev.key in jumps)) return;
      ev.preventDefault();
      inspected = Math.max(0, Math.min(vis.length - 1, inspected + jumps[ev.key]));
      hoverOut.textContent = boardEl.children[inspected].title;
    };

    for (let i = 0; i < G.rows * G.cols; i++) {
      const cell = document.createElement("div");
      const v = vis[i];
      const coord = coordLabel(i, G.cols);
      const justOpened = prevVis && prevVis[i] < 0 && v >= 0;

      if (v >= 0) {
        cell.className = `msr-cell open c${v}` + (justOpened ? " fresh" : "");
        cell.textContent = v === 0 ? "" : String(v);
        cell.title = `${coord} · revealed clue ${v}`;
      } else if (isDone) {
        cell.className = "msr-cell flagged-mine";
        cell.textContent = "⚑";
        cell.title = `${coord} · unrevealed mine`;
      } else {
        const r = st.risk[i];
        const isAction = i === st.action;
        let cls = "msr-cell hidden-cell";
        if (isAction) cls += " chosen-move";
        if (msShowRisk && r !== null) {
          if (r <= 0.002) cls += " risk-zero";
          else if (r >= 0.98) cls += " risk-mine";
          cell.style.background = riskBg(r);
        }
        cell.className = cls;

        if (isAction) {
          cell.textContent = isDense ? "●" : (msShowRisk ? riskPercent(r, 0) : "●");
        } else if (!isDense && msShowRisk && r !== null) {
          cell.textContent = riskPercent(r, 0);
        }

        const pctExact = r !== null ? riskPercent(r) : "—";
        cell.title = `${coord} · neural mine risk ${pctExact}`;
        const showCell = () => {
          if (hoverOut) {
            hoverOut.innerHTML =
              `Square <code>${coord}</code> · recorded neural mine probability: <strong>${pctExact}</strong>` +
              (isAction ? ` <em>(selected next by network)</em>` : "");
          }
        };
        cell.addEventListener("pointerenter", showCell);
        cell.addEventListener("click", showCell);
      }
      boardEl.appendChild(cell);
    }

    // Update turn card & progress bar (strictly archived numbers)
    const pct = G.turns ? (msStep / G.turns) * 100 : 100;
    const bar = $("ms-progress-bar");
    if (bar) bar.style.width = `${pct.toFixed(1)}%`;

    const turnLbl = $("ms-turn-label");
    const detail = $("ms-turn-detail");
    if (isDone) {
      if (turnLbl) turnLbl.textContent = `Board cleared · Won in ${G.turns} moves`;
      if (detail) {
        const safeTotal = G.rows * G.cols - G.mines;
        detail.innerHTML =
          `All <strong>${safeTotal}</strong> safe squares revealed and all <strong>${G.mines}</strong> mines remaining covered ` +
          `(${G.total_seconds.toFixed(2)} s charged decision time). Playback stopped at game end.`;
      }
    } else {
      if (turnLbl) turnLbl.textContent = `Move ${msStep + 1} of ${G.turns}`;
      if (detail) {
        const rPct = riskPercent(st.action_risk);
        const openNote = st.newly_opened === 1
          ? "reveals 1 square"
          : `triggers a ${st.newly_opened}-square cascade`;
        detail.innerHTML =
          `Network selects <code>${st.action_coord}</code> at recorded mine risk <strong>${rPct}</strong> ` +
          `and ${openNote}.`;
      }
    }
  }

  document.querySelectorAll("[data-ms-game]").forEach(btn => {
    btn.addEventListener("click", () => {
      stopMsReplay();
      msGameKey = btn.dataset.msGame;
      msStep = 0;
      const hoverOut = $("ms-hover-readout");
      if (hoverOut) hoverOut.textContent = "Hover or tap any covered square to inspect its recorded neural mine probability.";
      renderMsReplay();
    });
  });

  $("ms-play-btn")?.addEventListener("click", () => {
    const G = curGame();
    if (!G) return;
    if (msPlaying) {
      stopMsReplay();
      return;
    }
    if (msStep >= G.turns) msStep = 0;
    msPlaying = true;
    renderMsReplay();
    scheduleMsNextTick();
  });

  $("ms-prev-btn")?.addEventListener("click", () => {
    stopMsReplay();
    if (msStep > 0) {
      msStep -= 1;
      renderMsReplay();
    }
  });

  $("ms-next-btn")?.addEventListener("click", () => {
    const G = curGame();
    stopMsReplay();
    if (G && msStep < G.turns) {
      msStep += 1;
      renderMsReplay();
    }
  });

  $("ms-reset-btn")?.addEventListener("click", () => {
    stopMsReplay();
    msStep = 0;
    renderMsReplay();
  });

  $("ms-risk-toggle")?.addEventListener("click", () => {
    msShowRisk = !msShowRisk;
    renderMsReplay();
  });

  // ============================================================================================
  // FIGURE 3B: SINGLE-BOARD POSITION 848 FORCED-A1 DECISION + SUPPORTING FIVE WORLDS
  // ============================================================================================
  let msPolicy = "adaptive";
  const T848 = MS.task848;

  function setMsPolicy(key) {
    const focusCoord = document.activeElement?.dataset.sbCoord;
    const focusPolicy = document.activeElement?.dataset.policy;
    msPolicy = key;
    renderMsButtons();
    renderSingleBoard848();
    renderMsWorldsAndBars();
    renderMsBranchTable();
    if (focusCoord) document.querySelector(`[data-sb-coord="${focusCoord}"]`)?.focus({preventScroll:true});
    if (focusPolicy) document.querySelector(`[data-policy="${focusPolicy}"]`)?.focus({preventScroll:true});
  }

  function renderMsButtons() {
    const wrap = $("ms-policy-btns");
    if (!wrap) return;
    wrap.innerHTML = "";
    const opts = [
      ["adaptive", "Read A1’s clue first (5/9)"],
      ...T848.commit_actions.map(a => [a.coord, `Commit ${a.coord} (${a.exact_frac})`])
    ];
    opts.forEach(([key, label]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "seg-btn tiny" + (key === "adaptive" ? " accent" : "");
      b.dataset.policy = key;
      b.textContent = label;
      b.setAttribute("aria-pressed", String(msPolicy === key));
      b.addEventListener("click", () => setMsPolicy(key));
      wrap.appendChild(b);
    });
  }

  function renderSingleBoard848() {
    const board = $("ms-single-board");
    const explain = $("ms-branch-explain");
    if (!board || !explain) return;

    const commitMap = Object.fromEntries(T848.commit_actions.map(a => [a.coord, a]));
    let html = `<div class="sb-corner"></div>`;
    ["A", "B", "C", "D"].forEach(colL => { html += `<div class="sb-hdr">${colL}</div>`; });

    for (let r = 0; r < 4; r++) {
      html += `<div class="sb-hdr">${r + 1}</div>`;
      for (let c = 0; c < 4; c++) {
        const coord = "ABCD"[c] + String(r + 1);
        const ch = T848.grid_rows[r][c];
        if (ch !== "?") {
          html += `<div class="sb-cell revealed" title="${coord}: revealed clue ${ch}">${ch}</div>`;
        } else if (coord === "A1") {
          html += `<div class="sb-cell forced-a1" title="Forced first click A1 (reveals 1 or 2 if safe)"><b>A1</b><small>1 or 2?</small></div>`;
        } else if (coord === "B3" || coord === "C4") {
          html += `<div class="sb-cell proved-mine" title="${coord}: proved mine">×</div>`;
        } else {
          const isAdaptivePick = msPolicy === "adaptive" && (coord === "A2" || coord === "B1");
          const isCommitted = msPolicy === coord;
          let cls = "sb-cell candidate";
          let sub = commitMap[coord]?.exact_frac || "";
          if (isAdaptivePick) {
            cls += " adaptive-pick";
            sub = coord === "A2" ? "if 1 ★" : "if 2 ★";
          } else if (isCommitted) {
            cls += " committed-pick";
            sub = "chosen";
          }
          html += `<button type="button" class="${cls}" data-sb-coord="${coord}" title="Click to test committing early to ${coord}"><b>${coord}</b><small>${sub}</small></button>`;
        }
      }
    }
    board.innerHTML = html;

    board.querySelectorAll("[data-sb-coord]").forEach(btn => {
      btn.addEventListener("click", () => {
        const c = btn.dataset.sbCoord;
        setMsPolicy(msPolicy === c ? "adaptive" : c);
      });
    });

    if (msPolicy === "adaptive") {
      explain.innerHTML =
        `<div class="branch-pill win">` +
          `<strong>If A1 reveals “1” (probability 4/9)</strong>` +
          `<span>Pick <code>A2</code> → wins <strong>100%</strong> of these possible minefields (4/9).</span>` +
        `</div>` +
        `<div class="branch-pill win">` +
          `<strong>If A1 reveals “2” (probability 1/9)</strong>` +
          `<span><code>A2</code> is a mine! Switch to <code>B1</code> (or <code>A3, A4, B4</code>) to rescue <strong>+1/9</strong>.</span>` +
        `</div>`;
    } else {
      const a = commitMap[msPolicy];
      const c1Pct = Math.round(a.clue1_neural * 100);
      const c2Pct = Math.round(a.clue2_neural * 100);
      explain.innerHTML =
        `<div class="branch-pill ${c1Pct === 100 ? "win" : "warn"}">` +
          `<strong>If A1 reveals “1” (probability 4/9)</strong>` +
          `<span>Pre-committed <code>${msPolicy}</code> wins <strong>${c1Pct}%</strong> of this branch.</span>` +
        `</div>` +
        `<div class="branch-pill ${c2Pct === 100 ? "win" : "loss"}">` +
          `<strong>If A1 reveals “2” (probability 1/9)</strong>` +
          `<span>${c2Pct === 0 ? `Pre-committed <code>${msPolicy}</code> hits a <strong>mine (0%)</strong>!` : `Pre-committed <code>${msPolicy}</code> wins <strong>100%</strong> here, with a lower chance of winning after “1”.`}</span>` +
        `</div>`;
    }
  }

  function renderMsWorldsAndBars() {
    const worldsEl = $("ms-worlds");
    const barsEl = $("ms-bars");
    if (!barsEl) return;

    const commitObj = T848.commit_actions.find(a => a.coord === msPolicy) || null;
    if (worldsEl) {
      worldsEl.innerHTML = "";
      T848.worlds.forEach(w => {
        const isMineA1 = w.a1 === "mine";
        let secondCoord = null;
        let secondWins = false;
        if (!isMineA1) {
          if (msPolicy === "adaptive") {
            secondCoord = w.a1 === 1 ? "A2" : "B1";
            secondWins = true;
          } else {
            secondCoord = msPolicy;
            secondWins = !w.mines.includes(msPolicy);
          }
        }

        const statusClass = isMineA1 ? "world-loss-a1" : (secondWins ? "world-win" : "world-loss-second");
        const card = document.createElement("div");
        card.className = `ms-world-card ${statusClass}`;

        const badgeText = isMineA1
          ? "A1 hits mine"
          : (msPolicy === "adaptive"
            ? `A1 = ${w.a1} → ${w.a1 === 1 ? "A2 ★" : "B1 ★"}`
            : `A1 = ${w.a1} → ${secondCoord} ${secondWins ? "wins ★" : "mine ✕"}`);

        let cellsHtml = "";
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            const coord = "ABCD"[c] + String(r + 1);
            const ch = T848.grid_rows[r][c];
            const hasMine = w.mines.includes(coord);
            let cls = "ms-cell";
            let txt = "";
            if (ch !== "?") {
              cls += " revealed";
              txt = ch;
            } else if (coord === "A1") {
              cls += isMineA1 ? " probe-mine" : " probe-safe";
              txt = isMineA1 ? "×" : String(w.a1);
            } else if (coord === secondCoord) {
              cls += secondWins ? " pick-win" : " pick-mine";
              txt = secondWins ? "★" : "×";
            } else if (hasMine) {
              cls += (coord === "B3" || coord === "C4") ? " fixed-mine" : " hidden-mine";
              txt = "×";
            } else {
              cls += " covered";
              txt = coord;
            }
            cellsHtml += `<div class="${cls}" title="${coord}">${txt}</div>`;
          }
        }

        card.innerHTML =
          `<div class="ms-w-top">` +
            `<strong>Minefield ${w.index}</strong>` +
            `<span class="ms-w-mass">prior probability ${w.weight_frac}</span>` +
          `</div>` +
          `<div class="ms-board">${cellsHtml}</div>` +
          `<div class="ms-w-foot">${badgeText}</div>`;
        worldsEl.appendChild(card);
      });
    }

    const cmp = commitObj || T848.commit_actions[0];
    const cmpLabel = commitObj
      ? `Commit early to ${cmp.coord} before seeing A1`
      : `Best advance commitment (A2, A3, or A4)`;

    barsEl.innerHTML =
      `<div class="ms-bar-row">` +
        `<div class="ms-bar-label"><strong>Read A1’s clue, then choose</strong><span>Adapts between <code>A2</code> (on 1) and <code>B1/A3/A4/B4</code> (on 2)</span></div>` +
        `<div class="ms-bar-track"><div class="ms-bar-fill written" style="width:${(5 / 9 * 100).toFixed(2)}%"></div></div>` +
        `<div class="ms-bar-val written"><strong>5/9</strong><small>neural ${T848.neural_root.toFixed(8)}</small></div>` +
      `</div>` +
      `<div class="ms-bar-row">` +
        `<div class="ms-bar-label"><strong>${cmpLabel}</strong><span>${cmp.coord === "A2" ? "Wins when A1 = 1 (4/9) but hits the mine at A2 when A1 = 2" : "No single pre-chosen square wins both clue branches"}</span></div>` +
        `<div class="ms-bar-track"><div class="ms-bar-fill trained" style="width:${(cmp.exact_num * 100).toFixed(2)}%"></div></div>` +
        `<div class="ms-bar-val trained"><strong>${cmp.exact_frac}</strong><small>reconstructed ${cmp.neural_commit.toFixed(8)}</small></div>` +
      `</div>`;
  }

  function renderMsBranchTable() {
    const tbl = $("ms-branch-table");
    if (!tbl) return;
    const coords = ["A2", "A3", "A4", "B1", "B4", "B2"];
    const b1 = Object.fromEntries(T848.branches[0].actions.map(a => [a.coord, a]));
    const b2 = Object.fromEntries(T848.branches[1].actions.map(a => [a.coord, a]));

    tbl.innerHTML =
      `<thead><tr>` +
      `<th>Clue at A1</th><th>Mass</th>` +
      coords.map(c => `<th class="${msPolicy === c ? "col-active" : ""}">${c}</th>`).join("") +
      `</tr></thead><tbody>` +
      `<tr><td><strong>A1 = 1</strong></td><td>4/9</td>` +
      coords.map(c => {
        const a = b1[c];
        const cls = msPolicy === c ? "col-active" : "";
        const style = a.is_optimal ? "color:var(--written);font-weight:700" : "";
        return `<td class="${cls}" style="${style}">${a.neural_q.toFixed(2)}${a.is_optimal ? "★" : ""}</td>`;
      }).join("") +
      `</tr><tr><td><strong>A1 = 2</strong></td><td>1/9</td>` +
      coords.map(c => {
        const a = b2[c];
        const cls = msPolicy === c ? "col-active" : "";
        const style = a.is_optimal ? "color:var(--written);font-weight:700" : (a.neural_q === 0 ? "color:var(--trained)" : "");
        return `<td class="${cls}" style="${style}">${a.neural_q.toFixed(2)}${a.is_optimal ? "★" : ""}</td>`;
      }).join("") +
      `</tr></tbody>`;
  }

  // ---- Initialize & Responsive Redraw --------------------------------------------------------
  populateSourceSelect();
  renderMsReplay();
  renderMsButtons();
  renderSingleBoard848();
  renderMsWorldsAndBars();
  renderMsBranchTable();

  function renderSections() {
    drawPhysicalExamples();
    drawWrittenTabFigure();
  }
  renderSections();

  let secResizeRaf = 0;
  const wtCanvas = document.querySelector("#writtentab .canvas");
  if (wtCanvas) {
    new ResizeObserver(() => {
      if (!secResizeRaf) {
        secResizeRaf = requestAnimationFrame(() => {
          secResizeRaf = 0;
          renderSections();
        });
      }
    }).observe(wtCanvas);
  }
})();
