/* Section I & Prompt Inspector:
 * - Figure 1A: Animated percentage-point bars (1M / 3M / 10M training budgets, clickable rows,
 *   and interactive per-case dot inspector).
 * - Figure 1B: Zero-shift locked single-line controls, animated schematic ripple & curve reveal,
 *   and interactive 50-bin hover probability readout.
 * - Figure 1C: Interactive 5-shift chip selector with smooth gliding 95% interval bar.
 * - Prompt Modal: Verbatim archived AUTHOR.md prompts, AI constructors, and PFN protocol. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const NS = "http://www.w3.org/2000/svg";
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Browsers can leave a partially visible focused link clipped in a scrolling nav.
  const nav = document.querySelector("#bar nav");
  nav.addEventListener("focusin", event => {
    const link = event.target.getBoundingClientRect();
    const viewport = nav.getBoundingClientRect();
    if (link.left < viewport.left) nav.scrollLeft += link.left - viewport.left - 3;
    if (link.right > viewport.right) nav.scrollLeft += link.right - viewport.right + 3;
  });

  if (!window.PFN) return;
  const IC = PFN.interaction_case;
  const FC = PFN.feature_case;
  const PANEL = PFN.interaction_panel;
  const MIS = PFN.misspecification;
  const S = Object.fromEntries([
    ...IC.states.map(s => [s.id, s]),
    ...(FC ? FC.states.map(s => [s.id, s]) : [])
  ]);

  const COL = {
    written: "#0d7a6f",
    writtenFill: "rgba(13,122,111,0.17)",
    trained: "#c0532a",
    broad: "#6b5ca5",
    exact: "#132326",
    ghost: "#8c9a97",
    ink: "#132326",
    muted: "#5a6d71",
    rule: "#d8dcd5",
    grid: "#e8ebe5",
    event: "rgba(13,122,111,0.055)",
    valley: "rgba(192,83,42,0.065)"
  };

  const pBelowNeg05 = p => p.slice(0, 23).reduce((a, b) => a + b, 0);
  const pValley = p => p.slice(23, 27).reduce((a, b) => a + b, 0);
  const fmt2 = v => v.toFixed(2);
  const signedFmt = (v, d = 3) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(d);
  const easeOut = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

  function el(parent, name, attrs = {}, text) {
    const n = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    if (text !== undefined) n.textContent = text;
    parent.appendChild(n);
    return n;
  }

  function boxWidth(node, fallback = 640) {
    const r = node.getBoundingClientRect();
    return Math.max(260, Math.round(r.width || node.parentElement?.getBoundingClientRect().width || fallback));
  }

  // ============================================================================================
  // FIGURE 1A: ANIMATED & INTERACTIVE PERCENTAGE-POINT BAR CONTRAST + PER-CASE DOTS
  // Note: Only bar widths animate visually; numerical text readouts ALWAYS show exact measured values.
  // ============================================================================================
  let f1aExp = "10M";
  let f1aTargetVals = {
    wJoint: PANEL.means.written.joint * 100,
    tJoint: PANEL.means["10M"].joint * 100,
    wCheck: PANEL.means.written.checkerboard * 100,
    tCheck: PANEL.means["10M"].checkerboard * 100
  };
  let f1aBarVals = { ...f1aTargetVals };
  let f1aAnimRaf = 0;
  let f1aPlayTimers = [];

  function stopF1aSeq() {
    f1aPlayTimers.forEach(clearTimeout);
    f1aPlayTimers = [];
    const playBtn = $("f1a-play");
    if (playBtn) playBtn.textContent = "▶ Step 1M → 10M";
  }

  function animateF1aTo(targetVals, duration = 420) {
    f1aTargetVals = { ...targetVals };
    if (f1aAnimRaf) cancelAnimationFrame(f1aAnimRaf);
    if (reduceMotion || duration <= 0) {
      f1aBarVals = { ...targetVals };
      drawPrimaryContrastBars();
      return;
    }
    const startVals = { ...f1aBarVals };
    const t0 = performance.now();
    function tick(now) {
      const f = easeOut((now - t0) / duration);
      f1aBarVals = {
        wJoint: startVals.wJoint + (targetVals.wJoint - startVals.wJoint) * f,
        tJoint: startVals.tJoint + (targetVals.tJoint - startVals.tJoint) * f,
        wCheck: startVals.wCheck + (targetVals.wCheck - startVals.wCheck) * f,
        tCheck: startVals.tCheck + (targetVals.tCheck - startVals.tCheck) * f
      };
      drawPrimaryContrastBars();
      if (f < 1) f1aAnimRaf = requestAnimationFrame(tick);
      else f1aAnimRaf = 0;
    }
    f1aAnimRaf = requestAnimationFrame(tick);
  }

  function setF1aExposure(expKey, animate = true) {
    f1aExp = expKey;
    document.querySelectorAll("[data-f1a-exp]").forEach(b =>
      b.setAttribute("aria-pressed", String(b.dataset.f1aExp === expKey))
    );
    animateF1aTo({
      wJoint: PANEL.means.written.joint * 100,
      tJoint: PANEL.means[expKey].joint * 100,
      wCheck: PANEL.means.written.checkerboard * 100,
      tCheck: PANEL.means[expKey].checkerboard * 100
    }, animate ? 420 : 0);
    drawSupportingDots();
  }

  document.querySelectorAll("[data-f1a-exp]").forEach(btn => {
    btn.addEventListener("click", () => {
      stopF1aSeq();
      setF1aExposure(btn.dataset.f1aExp, true);
    });
  });

  $("f1a-play")?.addEventListener("click", () => {
    if (f1aPlayTimers.length) {
      stopF1aSeq();
      return;
    }
    $("f1a-play").textContent = "Playing…";
    setF1aExposure("1M", true);
    f1aPlayTimers.push(setTimeout(() => setF1aExposure("3M", true), 850));
    f1aPlayTimers.push(setTimeout(() => {
      setF1aExposure("10M", true);
      stopF1aSeq();
    }, 1700));
  });

  function drawPrimaryContrastBars() {
    const svg = $("svg-contrast");
    if (!svg) return;
    const W = boxWidth(svg, 920);
    const stacked = W < 620;
    const groupH = stacked ? 104 : 88;
    const top = 12;
    const axisY = top + 2 * groupH + 4;
    const H = axisY + 38;
    svg.innerHTML = "";
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);

    const labelCol = stacked ? 0 : 282;
    const left = stacked ? 10 : labelCol + 14;
    const right = W - (stacked ? 72 : 74);
    const xs = pct => left + (Math.max(0, Math.min(100, pct)) / 100) * (right - left);

    const ax = el(svg, "g", { class: "ax" });
    [0, 25, 50, 75, 100].forEach(pct => {
      el(svg, "line", { x1: xs(pct), y1: top, x2: xs(pct), y2: axisY, stroke: COL.grid, "stroke-width": 1 });
      el(ax, "text", { x: xs(pct), y: axisY + 15, "text-anchor": "middle" }, `${pct}`);
    });
    el(ax, "line", { x1: left, y1: axisY, x2: right, y2: axisY });
    el(
      ax,
      "text",
      { x: (left + right) / 2, y: axisY + 33, "text-anchor": "middle" },
      stacked
        ? "Mean probability shift (pp)"
        : "Average change in predicted probability P(y* < −0.5), in percentage points"
    );

    const groups = [
      {
        mode: "corner",
        title: "One observation carries the evidence",
        sub: "One row reveals it; the other rows are silent",
        barW: f1aBarVals.wJoint,
        barT: f1aBarVals.tJoint,
        exactW: f1aTargetVals.wJoint,
        exactT: f1aTargetVals.tJoint
      },
      {
        mode: "checker",
        title: "Evidence distributed across the table",
        sub: "Every row reflects the same relationship",
        barW: f1aBarVals.wCheck,
        barT: f1aBarVals.tCheck,
        exactW: f1aTargetVals.wCheck,
        exactT: f1aTargetVals.tCheck
      }
    ];

    groups.forEach((g, idx) => {
      const y0 = top + idx * groupH;
      if (idx > 0) {
        el(svg, "line", { x1: stacked ? left : 4, y1: y0 - 5, x2: W - 8, y2: y0 - 5, stroke: COL.rule });
      }

      const rowGroup = el(svg, "g", { class: "bar-row-hit" });
      el(rowGroup, "rect", { x: 0, y: y0 - 2, width: W, height: groupH - 4, fill: "transparent" });
      rowGroup.addEventListener("click", () => selectExplorerMode(g.mode, true));

      if (stacked) {
        el(rowGroup, "text", { x: left, y: y0 + 15, "font-size": 12.5, "font-weight": 700, fill: COL.ink }, g.title);
      } else {
        el(rowGroup, "text", { x: 4, y: y0 + 26, "font-size": 13.2, "font-weight": 700, fill: COL.ink }, g.title);
        el(rowGroup, "text", { x: 4, y: y0 + 43, "font-size": 11.5, fill: COL.muted }, g.sub);
      }

      const yW = stacked ? y0 + 28 : y0 + 13;
      const yT = stacked ? y0 + 58 : y0 + 43;
      const barH = 18;

      el(rowGroup, "rect", { class: "track-bg", x: left, y: yW, width: right - left, height: barH, rx: 3, fill: "#f0efe9" });
      el(rowGroup, "rect", { class: "track-bg", x: left, y: yT, width: right - left, height: barH, rx: 3, fill: "#f0efe9" });

      const wWidth = Math.max(2, xs(g.barW) - left);
      el(rowGroup, "rect", { x: left, y: yW, width: wWidth, height: barH, rx: 3, fill: COL.written });
      if (wWidth > 110) {
        el(rowGroup, "text", { x: left + 8, y: yW + 12.5, "font-size": 11, "font-weight": 600, fill: "#fff" }, "Written learner");
      }
      el(rowGroup, "text", { x: xs(g.barW) + 7, y: yW + 13, "font-size": 13, "font-weight": 700, fill: COL.written }, `${g.exactW.toFixed(1)} pp`);

      const tWidth = Math.max(2, xs(g.barT) - left);
      el(rowGroup, "rect", { x: left, y: yT, width: tWidth, height: barH, rx: 3, fill: COL.trained });
      const tLabel = `Trained (${f1aExp} tables)`;
      const labelInside = tWidth > 142;
      if (labelInside) {
        el(rowGroup, "text", { x: left + 8, y: yT + 12.5, "font-size": 11, "font-weight": 600, fill: "#fff" }, tLabel);
      } else {
        el(rowGroup, "text", {
          x: xs(g.barT) + 58, y: yT + 12.5,
          "font-size": stacked ? 10.5 : 11, "font-weight": 600, fill: COL.muted
        }, stacked ? `Trained (${f1aExp})` : `← ${tLabel}`);
      }
      el(rowGroup, "text", { x: xs(g.barT) + 7, y: yT + 13, "font-size": 13, "font-weight": 700, fill: COL.trained }, `${g.exactT.toFixed(1)} pp`);
    });
  }

  // Entrance animation when Figure 1A first enters viewport
  let f1aSeen = false;
  const f1aEl = $("fig1a");
  if (f1aEl && !reduceMotion) {
    const io1a = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting && !f1aSeen) {
          f1aSeen = true;
          f1aBarVals = { wJoint: 0, tJoint: 0, wCheck: 0, tCheck: 0 };
          animateF1aTo({
            wJoint: PANEL.means.written.joint * 100,
            tJoint: PANEL.means[f1aExp].joint * 100,
            wCheck: PANEL.means.written.checkerboard * 100,
            tCheck: PANEL.means[f1aExp].checkerboard * 100
          }, 680);
          io1a.disconnect();
        }
      });
    }, { threshold: 0.25 });
    io1a.observe(f1aEl);
  }

  function drawSupportingDots() {
    const drawer = $("dots-drawer");
    const svg = $("svg-cases-dots");
    if (!drawer || !drawer.open || !svg) return;
    const W = boxWidth(svg, 880);
    const narrow = W < 560;
    const rowH = 82;
    const top = 12;
    const axisY = top + 2 * rowH + 6;
    const H = axisY + 34;
    svg.innerHTML = "";
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);

    const left = narrow ? 12 : 20, right = W - (narrow ? 14 : 24);
    const xs = v => left + v * (right - left);

    const ax = el(svg, "g", { class: "ax" });
    [0, 0.25, 0.5, 0.75, 1].forEach(v => {
      el(svg, "line", { x1: xs(v), y1: top, x2: xs(v), y2: axisY, stroke: COL.grid });
      el(ax, "text", { x: xs(v), y: axisY + 15, "text-anchor": "middle" }, `${Math.round(v * 100)}`);
    });
    el(ax, "line", { x1: left, y1: axisY, x2: right, y2: axisY });
    el(ax, "text", { x: (left + right) / 2, y: axisY + 31, "text-anchor": "middle" }, narrow ? `Shift (pp) · 12 cases · 3 seeds · ${f1aExp}` : `Per-case shift (percentage points; 12 cases × 3 trained runs at ${f1aExp} tables)`);

    const readout = $("dot-readout");
    [
      ["joint", narrow ? "Single informative row" : "Single observation carries the evidence (4, 8, and 16 rows)"],
      ["checkerboard", narrow ? "All rows informative" : "Distributed across every row (4, 8, and 16 rows)"]
    ].forEach(([kind, title], rIdx) => {
      const yTop = top + rIdx * rowH, yMid = yTop + 48;
      if (rIdx > 0) el(svg, "line", { x1: left, y1: yTop, x2: right, y2: yTop, stroke: COL.rule, "stroke-dasharray": "2 3" });
      el(svg, "text", { x: left, y: yTop + 16, "font-size": 12, "font-weight": 700, fill: COL.ink }, title);
      const jitter = (i, j) => (((i * 7 + j * 13) % 11) / 10 - 0.5) * 16;
      PANEL.cases.forEach((c, i) => {
        const showInfo = () => {
          if (!readout) return;
          const nRows = c.n;
          const tList = c.trained[f1aExp][kind].map(v => (v * 100).toFixed(1)).join(", ");
          readout.textContent = `Case ${c.ordinal}${nRows ? ` (${nRows} rows)` : ""} · Written ${(c.written[kind] * 100).toFixed(1)} pp vs. Trained (${f1aExp}) [${tList}] pp`;
        };
        c.trained[f1aExp][kind].forEach((v, j) => {
          const dot = el(svg, "circle", { cx: xs(v), cy: yMid + jitter(i, j), r: 4.2, fill: COL.trained, opacity: 0.48, style: "cursor:pointer" });
          dot.addEventListener("pointerenter", showInfo);
          dot.addEventListener("click", showInfo);
        });
        const wDot = el(svg, "circle", { cx: xs(c.written[kind]), cy: yMid + jitter(i, 5), r: 4.4, fill: COL.written, opacity: 0.62, style: "cursor:pointer" });
        wDot.addEventListener("pointerenter", showInfo);
        wDot.addEventListener("click", showInfo);
        wDot.setAttribute("tabindex", "0");
        wDot.setAttribute("aria-label", `Case ${c.ordinal}, ${kind}, ${c.n} rows`);
        wDot.addEventListener("focus", showInfo);
      });
      el(svg, "line", { x1: xs(PANEL.means[f1aExp][kind]), y1: yMid - 14, x2: xs(PANEL.means[f1aExp][kind]), y2: yMid + 14, stroke: COL.trained, "stroke-width": 2.4 });
      el(svg, "line", { x1: xs(PANEL.means.written[kind]), y1: yMid - 14, x2: xs(PANEL.means.written[kind]), y2: yMid + 14, stroke: COL.written, "stroke-width": 2.4 });
    });
  }

  $("dots-drawer")?.addEventListener("toggle", drawSupportingDots);

  // ============================================================================================
  // FIGURE 1B: LOCKED-LAYOUT COMPACT EXPLORER + PULSE ANIMATION + BIN HOVER INSPECTOR
  // ============================================================================================
  let expMode = "corner";   // "corner" | "checker"
  let expState = "axialB";
  const FIXED_YMAX = 0.56;

  function starPath(cx, cy, R, r) {
    let d = "";
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const rad = i % 2 ? r : R;
      d += (i ? "L" : "M") + (cx + rad * Math.cos(a)).toFixed(1) + "," + (cy + rad * Math.sin(a)).toFixed(1);
    }
    return d + "Z";
  }

  function syncFigure1BButtons() {
    const btnB = $("btn-state-b"), btnA = $("btn-state-a");
    if (expMode === "corner") {
      btnB.textContent = "Positive";
      btnA.textContent = "Flat (0.0)";
      btnB.setAttribute("aria-pressed", String(expState === "axialB"));
      btnA.setAttribute("aria-pressed", String(expState === "axialA"));
    } else {
      btnB.textContent = "Product (+)";
      btnA.textContent = "Product (−)";
      btnB.setAttribute("aria-pressed", String(expState === "checkerB"));
      btnA.setAttribute("aria-pressed", String(expState === "checkerA"));
    }
    $("mode-corner").setAttribute("aria-pressed", String(expMode === "corner"));
    $("mode-checker").setAttribute("aria-pressed", String(expMode === "checker"));
  }

  function selectExplorerMode(mode, scrollAndPulse = false) {
    expMode = mode;
    expState = mode === "corner" ? "axialB" : "checkerB";
    syncFigure1BButtons();
    drawExplorer(true);
    if (scrollAndPulse) {
      const f1b = $("fig1b");
      if (f1b) {
        const r = f1b.getBoundingClientRect();
        if (r.top < 60 || r.bottom > window.innerHeight) {
          f1b.scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" });
        }
        f1b.classList.add("pulse-highlight");
        setTimeout(() => f1b.classList.remove("pulse-highlight"), 700);
      }
    }
  }

  function toggleDecisiveState() {
    expState = expMode === "corner"
      ? (expState === "axialB" ? "axialA" : "axialB")
      : (expState === "checkerB" ? "checkerA" : "checkerB");
    syncFigure1BButtons();
    drawExplorer(true);
  }

  $("btn-state-b")?.addEventListener("click", () => {
    const target = expMode === "corner" ? "axialB" : "checkerB";
    if (expState !== target) { expState = target; syncFigure1BButtons(); drawExplorer(true); }
  });
  $("btn-state-a")?.addEventListener("click", () => {
    const target = expMode === "corner" ? "axialA" : "checkerA";
    if (expState !== target) { expState = target; syncFigure1BButtons(); drawExplorer(true); }
  });
  $("mode-corner")?.addEventListener("click", () => { if (expMode !== "corner") selectExplorerMode("corner", false); });
  $("mode-checker")?.addEventListener("click", () => { if (expMode !== "checker") selectExplorerMode("checker", false); });

  function drawSchematicSvg(animatePulse = false) {
    const svg = $("svg-schem");
    if (!svg) return;
    const W = 200, H = 132;
    svg.innerHTML = "";
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);

    el(svg, "rect", { x: 0.5, y: 0.5, width: W - 1, height: H - 1, rx: 3, fill: "#fff", stroke: COL.rule });
    const cx = 84, cy = 56, r = 44, d = 28;

    el(svg, "line", { x1: cx - r, y1: cy, x2: cx + r, y2: cy, stroke: "#b7c2bf", "stroke-width": 1.2 });
    el(svg, "line", { x1: cx, y1: cy - r, x2: cx, y2: cy + r, stroke: "#b7c2bf", "stroke-width": 1.2 });
    el(svg, "text", { x: cx + r + 5, y: cy + 3.5, "font-size": 10, "font-style": "italic", fill: COL.muted }, "xⱼ");
    el(svg, "text", { x: cx + 4, y: cy - r + 3, "font-size": 10, "font-style": "italic", fill: COL.muted }, "xₖ");

    const drawDot = (x, y, filled, symbol, color, clickable = false) => {
      const g = clickable ? el(svg, "g", { style: "cursor:pointer" }) : svg;
      if (clickable) {
        const ring = el(g, "circle", { cx: x, cy: y, r: 10.8, fill: "none", stroke: color, "stroke-width": 1.2, "stroke-dasharray": "2 2", opacity: 0.72 });
        if (animatePulse && !reduceMotion && ring.animate) {
          const ripple = el(g, "circle", { cx: x, cy: y, r: 7, fill: "none", stroke: color, "stroke-width": 2 });
          ripple.animate([{ r: 7, opacity: 0.9 }, { r: 19, opacity: 0 }], { duration: 480, easing: "ease-out", fill: "forwards" });
        }
        g.addEventListener("click", toggleDecisiveState);
      }
      el(g, "circle", {
        cx: x, cy: y, r: 6.8,
        fill: filled ? color : "#fff",
        stroke: filled ? color : "#6f807d",
        "stroke-width": 1.6
      });
      if (symbol) {
        el(g, "text", {
          x, y: y + 3.6, "text-anchor": "middle",
          "font-size": 9.8, "font-weight": 700,
          fill: filled ? "#fff" : COL.ink
        }, symbol);
      }
    };

    if (expMode === "corner") {
      drawDot(cx + d, cy, false, "", COL.muted);
      drawDot(cx - d, cy, false, "", COL.muted);
      drawDot(cx, cy - d, false, "", COL.muted);
      const strong = expState === "axialB";
      drawDot(cx + d, cy - d, true, strong ? "+" : "0", strong ? COL.trained : "#5a6d71", true);
      el(svg, "text", {
        x: cx + d + 13, y: cy - d + 3.5,
        "font-size": 9.8, "font-weight": 700,
        fill: strong ? COL.trained : COL.muted
      }, strong ? "strong +" : "flat 0.0");
    } else {
      const flip = expState === "checkerB" ? -1 : 1;
      [[1, -1], [-1, -1], [-1, 1], [1, 1]].forEach(([u, v]) => {
        const sgn = u * v * flip > 0 ? "+" : "−";
        drawDot(cx + u * d, cy + v * d, true, sgn, sgn === "+" ? COL.written : COL.trained, true);
      });
    }

    // Place query star cleanly in the lower-left quadrant / footer legend area with zero dot overlap
    const qx = cx + d * 0.83;
    const qy = cy + d * 0.76;
    el(svg, "path", { d: starPath(qx, qy, 6.4, 2.9), fill: COL.ink });
    el(svg, "text", { x: qx + 9, y: qy + 17, "font-size": 9.8, "font-weight": 700, fill: COL.ink }, "new row query");
  }

  function buildHistogramPath(p, xs, ys, lo, hi, bw, closePath) {
    let d = `M${xs(lo).toFixed(1)},${ys(0).toFixed(1)}`;
    for (let i = 1; i <= 48; i++) {
      const a = lo + (i - 1) * bw, b = a + bw;
      d += `L${xs(a).toFixed(1)},${ys(p[i]).toFixed(1)}L${xs(b).toFixed(1)},${ys(p[i]).toFixed(1)}`;
    }
    d += `L${xs(hi).toFixed(1)},${ys(0).toFixed(1)}`;
    return closePath ? d + "Z" : d;
  }

  function drawDistributionInto(svg, curState, ghostState, exposureKey, opts = {}) {
    const { highlightValley = false, fixedYMax = null, compactHeight = false, animateTransition = false, interactiveHover = false } = opts;
    const W = boxWidth(svg, 680);
    const narrow = W < 460;
    const H = compactHeight ? (narrow ? 198 : 230) : (narrow ? 235 : 265);
    svg.innerHTML = "";
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);

    const left = 36, right = W - 10, top = 23, bottom = H - 32;
    const lo = -6, hi = 6, bw = PFN.bin_width;
    const xs = v => left + 12 + ((v - lo) / (hi - lo)) * (right - left - 24);

    let ymax = fixedYMax;
    if (!ymax) {
      const seriesForScale = [curState.written, curState.exact, ...curState[exposureKey]];
      if (ghostState) seriesForScale.push(ghostState.written, ...ghostState[exposureKey]);
      const peak = Math.max(0.25, ...seriesForScale.flatMap(p => p.slice(1, 49)));
      ymax = Math.ceil(peak * 1.12 * 10) / 10;
    }
    const ys = p => bottom - (Math.min(p, ymax) / ymax) * (bottom - top);

    if (highlightValley) {
      el(svg, "rect", { x: xs(-0.5), y: top, width: xs(0.5) - xs(-0.5), height: bottom - top, fill: COL.valley });
      el(svg, "text", { x: xs(0), y: top + 12, "text-anchor": "middle", "font-size": 10, "font-weight": 700, fill: COL.trained }, "valley [−0.5, +0.5]");
    } else {
      el(svg, "rect", { x: left, y: top, width: xs(-0.5) - left, height: bottom - top, fill: COL.event });
      el(svg, "text", { x: xs(-0.5) - 5, y: top + 12, "text-anchor": "end", "font-size": 10, "font-weight": 700, fill: COL.written }, "outcome < −0.5");
    }

    const ax = el(svg, "g", { class: "ax" });
    [0, ymax / 2, ymax].forEach(v => {
      el(svg, "line", { x1: left, y1: ys(v), x2: right, y2: ys(v), stroke: v === 0 ? "#98a7a4" : COL.grid });
      el(ax, "text", { x: left - 5, y: ys(v) + 3.5, "text-anchor": "end" }, v.toFixed(2));
    });
    el(ax, "text", { x: left - 30, y: top - 8 }, "Probability per bin");

    [-6, -3, 0, 3, 6].forEach(v => {
      const lbl = v === 0 ? "0" : (v > 0 ? `+${v}` : `−${Math.abs(v)}`);
      el(ax, "text", { x: xs(v), y: bottom + 14, "text-anchor": "middle" }, lbl);
    });
    el(ax, "text", { x: (left + right) / 2, y: bottom + 29, "text-anchor": "middle" }, "Predicted outcome of the new row");

    if (ghostState) {
      el(svg, "path", {
        d: buildHistogramPath(ghostState.written, xs, ys, lo, hi, bw, false),
        fill: "none", stroke: COL.ghost, "stroke-width": 1.25, "stroke-dasharray": "3 3", opacity: 0.75
      });
    }

    const activeGroup = el(svg, "g");
    el(activeGroup, "path", {
      d: buildHistogramPath(curState.written, xs, ys, lo, hi, bw, true),
      fill: COL.writtenFill, stroke: COL.written, "stroke-width": 1.9
    });
    el(activeGroup, "path", {
      d: buildHistogramPath(curState.exact, xs, ys, lo, hi, bw, false),
      fill: "none", stroke: COL.exact, "stroke-width": 1.15, "stroke-dasharray": "1.5 2.5"
    });
    curState[exposureKey].forEach(p => {
      el(activeGroup, "path", {
        d: buildHistogramPath(p, xs, ys, lo, hi, bw, false),
        fill: "none", stroke: COL.trained, "stroke-width": 1.5, opacity: 0.9
      });
    });

    [[0, lo - 0.36], [49, hi + 0.16]].forEach(([idx, xv]) => {
      if (curState.written[idx] > 0.002) {
        el(activeGroup, "rect", {
          x: xs(xv), y: ys(curState.written[idx]),
          width: 4.5, height: bottom - ys(curState.written[idx]),
          fill: COL.written, opacity: 0.55
        });
      }
    });

    if (animateTransition && !reduceMotion && activeGroup.animate) {
      activeGroup.style.transformOrigin = `0px ${bottom}px`;
      activeGroup.animate(
        [{ opacity: 0.25, transform: "scaleY(0.88)" }, { opacity: 1, transform: "scaleY(1)" }],
        { duration: 280, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
      );
    }

    // Interactive bin hover highlight & probability readout
    if (interactiveHover) {
      const hoverBand = el(svg, "rect", { x: 0, y: top, width: 0, height: bottom - top, fill: "rgba(19,35,38,0.06)", visibility: "hidden" });
      const hitRect = el(svg, "rect", { x: xs(lo), y: top, width: xs(hi) - xs(lo), height: bottom - top, fill: "transparent", style: "cursor:crosshair" });
      const binOut = $("bin-readout");
      let inspected = 25;
      const showBin = idx => {
        inspected = idx;
        const a = lo + (idx - 1) * bw, b = a + bw;
        hoverBand.setAttribute("x", xs(a).toFixed(1));
        hoverBand.setAttribute("width", (xs(b) - xs(a)).toFixed(1));
        hoverBand.setAttribute("visibility", "visible");
        if (binOut) {
          const wP = curState.written[idx].toFixed(3);
          const tAvg = (curState[exposureKey].reduce((s, arr) => s + arr[idx], 0) / curState[exposureKey].length).toFixed(3);
          const interval = idx === 0 ? "below −6" : idx === 49 ? "6 and above" : `[${signedFmt(a, 2)}, ${signedFmt(b, 2)})`;
          binOut.textContent = `Bin ${interval}: Written ${wP} · Trained avg ${tAvg}`;
        }
      };
      svg.onkeydown = ev => {
        const options = {ArrowLeft: Math.max(0, inspected-1), ArrowRight: Math.min(49, inspected+1), Home: 0, End: 49};
        if (!(ev.key in options)) return;
        ev.preventDefault();
        showBin(options[ev.key]);
      };
      hitRect.addEventListener("pointermove", ev => {
        const r = svg.getBoundingClientRect();
        const svgX = ((ev.clientX - r.left) / r.width) * W;
        const val = lo + ((svgX - xs(lo)) / (xs(hi) - xs(lo))) * (hi - lo);
        const idx = Math.max(1, Math.min(48, Math.floor((val - lo) / bw) + 1));
        showBin(idx);
      });
      hitRect.addEventListener("pointerleave", () => {
        hoverBand.setAttribute("visibility", "hidden");
        if (binOut) binOut.textContent = "Point to bins or use ← and →";
      });
    }
  }

  function drawExplorer(animateTransition = false) {
    drawSchematicSvg(animateTransition);
    const cur = S[expState];
    const altId = expMode === "corner"
      ? (expState === "axialB" ? "axialA" : "axialB")
      : (expState === "checkerB" ? "checkerA" : "checkerB");
    const ghost = S[altId];

    $("geom-why").textContent = expMode === "corner"
      ? "Schematic of two active coordinates. Only the fourth row tests their product. At the query the product has the opposite sign."
      : "Schematic of two active coordinates. Reversing the product sign flips all four responses at fixed locations.";

    $("ro-written").textContent = fmt2(pBelowNeg05(cur.written));
    $("ro-trained").textContent = cur["10M"].map(p => fmt2(pBelowNeg05(p))).join(" · ");
    $("ro-exact").textContent = `(Bayes ${fmt2(pBelowNeg05(cur.exact))})`;

    drawDistributionInto($("svg-dist"), cur, ghost, "10M", {
      fixedYMax: FIXED_YMAX,
      compactHeight: true,
      animateTransition,
      interactiveHover: true
    });

    $("dist-legend").innerHTML = [
      [COL.written, "Written learner", false],
      [COL.exact, "Exact Bayes", true],
      [COL.trained, "Trained 10M (3 runs)", false],
      [COL.ghost, "Other setting", true]
    ].map(([c, label, dashed]) =>
      `<span><i class="sw" style="background:${dashed ? `repeating-linear-gradient(90deg,${c} 0 4px,transparent 4px 7px)` : c}"></i>${label}</span>`
    ).join("");
  }

  // ============================================================================================
  // FIGURE 1C: INTERACTIVE 5-SHIFT CHIPS + SMOOTH GLIDING 95% INTERVAL BAR
  // ============================================================================================
  const OOD_META = {
    balanced: {
      chip: "All 5 average (−0.38)",
      desc: "The trained networks had lower log loss on four of the five tests. Giving each test equal weight, the mean difference (trained minus written) was −0.381 nats per prediction (paired 95% interval −0.75 to −0.07)."
    },
    "shifted-threshold": {
      chip: "Shifted step (−1.25)",
      desc: "Shifted threshold location: step jumps occur away from x = 0 where the written dictionary expects them; the measured log loss favors the trained forecasts (−1.249 nats, 95% CI −2.32 to −0.40)."
    },
    "changed-frequency": {
      chip: "Wave freq. (−0.55)",
      desc: "Changed oscillation frequency: sine waves oscillate at a frequency outside the stated dictionary; the trained-minus-written log-loss difference is −0.551 nats (95% CI −1.92 to +0.24)."
    },
    composition: {
      chip: "Nonlinear (−0.42)",
      desc: "Nonlinear composition of features: responses follow composite curves outside two-term sums; the trained-minus-written log-loss difference is −0.420 nats (95% CI −1.01 to +0.10)."
    },
    "smooth-gp": {
      chip: "Smooth GP (−0.34)",
      desc: "Smooth multivariate GP: the trained-minus-written log-loss difference averages −0.341 nats (95% CI −0.62 to −0.08)."
    },
    "three-four": {
      chip: "3–4 active terms (+0.65)",
      desc: "Three or four active dictionary terms (instead of at most two): here the individual building blocks still match the written learner’s dictionary, and the written learner comes ahead (+0.655 nats, 95% CI +0.43 to +0.90)."
    }
  };

  let activeOodKey = "balanced";
  const initRow = MIS.find(r => r.key === "balanced") || MIS[0];
  let oodTargetState = { val: initRow.trained10M_logloss, lo: initRow.trained10M_logloss_ci[0], hi: initRow.trained10M_logloss_ci[1] };
  let oodAnimState = { ...oodTargetState };
  let oodAnimRaf = 0;

  function renderOodChips() {
    const wrap = $("ood-chips");
    if (!wrap) return;
    wrap.innerHTML = "";
    ["balanced", "shifted-threshold", "changed-frequency", "composition", "smooth-gp", "three-four"].forEach(key => {
      const row = MIS.find(r => r.key === key);
      if (!row) return;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ood-chip" + (row.trained10M_logloss > 0 ? " written-win" : "");
      b.textContent = OOD_META[key].chip;
      b.setAttribute("aria-pressed", String(activeOodKey === key));
      b.addEventListener("click", () => {
        if (activeOodKey === key) return;
        activeOodKey = key;
        for (const chip of wrap.children) chip.setAttribute("aria-pressed", String(chip === b));
        $("ood-caption").textContent = OOD_META[key].desc;
        animateOodTo(row);
      });
      wrap.appendChild(b);
    });
  }

  function animateOodTo(row) {
    if (oodAnimRaf) cancelAnimationFrame(oodAnimRaf);
    const target = { val: row.trained10M_logloss, lo: row.trained10M_logloss_ci[0], hi: row.trained10M_logloss_ci[1] };
    oodTargetState = target;
    if (reduceMotion) {
      oodAnimState = target;
      drawOodSummary();
      return;
    }
    const start = { ...oodAnimState };
    const t0 = performance.now();
    function tick(now) {
      const f = easeOut((now - t0) / 340);
      oodAnimState = {
        val: start.val + (target.val - start.val) * f,
        lo: start.lo + (target.lo - start.lo) * f,
        hi: start.hi + (target.hi - start.hi) * f
      };
      drawOodSummary();
      if (f < 1) oodAnimRaf = requestAnimationFrame(tick);
      else oodAnimRaf = 0;
    }
    oodAnimRaf = requestAnimationFrame(tick);
  }

  function drawOodSummary() {
    const svg = $("svg-ood-summary");
    if (!svg) return;
    const W = boxWidth(svg, 900);
    const narrow = W < 560;
    const H = narrow ? 120 : 112;
    svg.innerHTML = "";
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);

    const { val, lo: ciLo, hi: ciHi } = oodAnimState;
    const { val: exactVal, lo: exactLo, hi: exactHi } = oodTargetState;
    const left = narrow ? 14 : 24, right = W - (narrow ? 14 : 24);
    const axisMin = -2.45, axisMax = 1.05;
    const xs = v => left + ((v - axisMin) / (axisMax - axisMin)) * (right - left);
    const yBar = narrow ? 56 : 50;
    const axisY = narrow ? 82 : 76;

    el(svg, "rect", { x: left, y: 22, width: xs(0) - left, height: axisY - 22, fill: "rgba(192,83,42,0.06)" });
    el(svg, "line", { x1: xs(0), y1: 18, x2: xs(0), y2: axisY, stroke: COL.ink, "stroke-width": 1.3, "stroke-dasharray": "3 3" });

    el(svg, "text", {
      x: xs(0) - 7, y: 15, "text-anchor": "end",
      "font-size": narrow ? 10.5 : 11.5, "font-weight": 700, fill: COL.trained
    }, narrow ? "← Trained better" : "← Trained networks better (lower log loss)");
    el(svg, "text", {
      x: xs(0) + 7, y: 15, "text-anchor": "start",
      "font-size": narrow ? 10.5 : 11.5, "font-weight": 700, fill: COL.written
    }, narrow ? "Written →" : "Written learner better →");

    const color = exactVal > 0 ? COL.written : COL.trained;
    el(svg, "line", { x1: xs(ciLo), y1: yBar, x2: xs(ciHi), y2: yBar, stroke: color, "stroke-width": 3.2 });
    el(svg, "line", { x1: xs(ciLo), y1: yBar - 5, x2: xs(ciLo), y2: yBar + 5, stroke: color, "stroke-width": 2 });
    el(svg, "line", { x1: xs(ciHi), y1: yBar - 5, x2: xs(ciHi), y2: yBar + 5, stroke: color, "stroke-width": 2 });
    el(svg, "circle", { cx: xs(val), cy: yBar, r: 6, fill: color });

    // Numerical readout ALWAYS displays the exact measured target value & CI (never interpolated)
    const calloutText = `${signedFmt(exactVal, 3)} nats (95% CI ${signedFmt(exactLo, 2)} to ${signedFmt(exactHi, 2)})`;
    let tx = xs(exactVal), anchor = "middle";
    if (narrow) {
      tx = W / 2;
    } else if (Math.abs(xs(exactVal) - xs(0)) < 115 && exactVal < 0) {
      tx = xs(0) - 10;
      anchor = "end";
    } else if (exactVal > 0 && xs(exactVal) > right - 120) {
      tx = right - 2;
      anchor = "end";
    }
    el(svg, "text", {
      x: tx, y: yBar - 11, "text-anchor": anchor,
      "font-size": narrow ? 11 : 12.2, "font-weight": 700, fill: color
    }, calloutText);

    const ax = el(svg, "g", { class: "ax" });
    el(ax, "line", { x1: left, y1: axisY, x2: right, y2: axisY });
    [-2, -1, 0, 1].forEach(v => {
      const lbl = v === 0 ? "0 (tie)" : signedFmt(v, 0);
      el(ax, "text", { x: xs(v), y: axisY + 15, "text-anchor": "middle" }, lbl);
    });
    el(ax, "text", {
      x: (left + right) / 2, y: axisY + 33, "text-anchor": "middle"
    }, narrow
      ? "Trained (10M) minus Written log loss (nats)"
      : "Log-loss difference: Trained (10M) minus Written Learner (nats, 95% intervals)");
  }

  // ============================================================================================
  // OPTIONAL EXPLORATION DRAWER
  // ============================================================================================
  function drawDetailedOodForest(svg, metric = "logloss") {
    if (!svg) return;
    const W = boxWidth(svg, 860);
    const stacked = W < 620;
    const rowH = stacked ? 58 : 46;
    const top = 36;
    const rows = MIS;
    const axisY = top + rows.length * rowH + 6;
    const H = axisY + 40;

    svg.innerHTML = "";
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);

    const labelW = stacked ? 0 : 210;
    const left = stacked ? 14 : labelW + 16;
    const right = W - (stacked ? 14 : 22);

    const isRps = metric === "rps";
    const lo = isRps ? -0.032 : -2.5;
    const hi = isRps ? 0.030 : 1.05;
    const xs = v => left + ((v - lo) / (hi - lo)) * (right - left);

    el(svg, "rect", { x: left, y: top - 10, width: xs(0) - left, height: rows.length * rowH + 12, fill: "rgba(192,83,42,0.055)" });
    el(svg, "text", { x: xs(0) - 6, y: top - 15, "text-anchor": "end", "font-size": stacked ? 10.5 : 11.5, "font-weight": 700, fill: COL.trained }, stacked ? "← trained" : "← trained lower loss");
    el(svg, "text", { x: xs(0) + 6, y: top - 15, "text-anchor": "start", "font-size": stacked ? 10.5 : 11.5, "font-weight": 700, fill: COL.written }, stacked ? "written →" : "written lower loss →");
    el(svg, "line", { x1: xs(0), y1: top - 10, x2: xs(0), y2: axisY, stroke: COL.ink, "stroke-width": 1.2, "stroke-dasharray": "3 3" });

    rows.forEach((r, i) => {
      const yTop = top + i * rowH;
      const isMean = r.key === "balanced";
      if (isMean) el(svg, "line", { x1: stacked ? left : 8, y1: yTop - 2, x2: right, y2: yTop - 2, stroke: COL.rule });
      const val = isRps ? r.trained10M_rps : r.trained10M_logloss;
      const [ciLo, ciHi] = isRps ? r.trained10M_rps_ci : r.trained10M_logloss_ci;
      const broadVal = isRps ? r.broadened_rps : r.broadened_logloss;
      const digits = isRps ? 4 : 3;
      const yBar = stacked ? yTop + 36 : yTop + rowH * 0.52;

      if (stacked) {
        el(svg, "text", { x: left, y: yTop + 17, "font-size": 12, "font-weight": isMean ? 700 : 600, fill: COL.ink }, isMean ? "Average of the 5 shifts" : r.label);
        el(svg, "text", { x: right, y: yTop + 17, "text-anchor": "end", "font-size": 11.5, "font-weight": isMean ? 700 : 600, fill: val < 0 ? COL.trained : COL.written }, signedFmt(val, digits));
      } else {
        el(svg, "text", { x: labelW, y: yBar + 4, "text-anchor": "end", "font-size": 12.8, "font-weight": isMean ? 700 : 500, fill: COL.ink }, isMean ? "Average of the 5 shifts" : r.label);
      }

      el(svg, "line", { x1: xs(ciLo), y1: yBar, x2: xs(ciHi), y2: yBar, stroke: COL.trained, "stroke-width": isMean ? 2.8 : 2, opacity: 0.78 });
      el(svg, "circle", { cx: xs(val), cy: yBar, r: isMean ? 5.6 : 4.5, fill: COL.trained });

      if (typeof broadVal === "number") {
        const bx = xs(broadVal), s = isMean ? 4.6 : 3.8;
        el(svg, "polygon", { points: `${bx},${yBar - s} ${bx + s},${yBar} ${bx},${yBar + s} ${bx - s},${yBar}`, fill: COL.broad, opacity: 0.9 });
      }
      if (!stacked) {
        el(svg, "text", { x: xs(val), y: yBar - 8, "text-anchor": "middle", "font-size": 11, "font-weight": isMean ? 700 : 500, fill: COL.muted }, signedFmt(val, digits));
      }
    });

    const ax = el(svg, "g", { class: "ax" });
    el(ax, "line", { x1: left, y1: axisY, x2: right, y2: axisY });
    (isRps ? [-0.02, -0.01, 0, 0.01, 0.02] : [-2, -1, 0, 1]).forEach(v => {
      el(ax, "text", { x: xs(v), y: axisY + 15, "text-anchor": "middle" }, v === 0 ? "0" : signedFmt(v, isRps ? 2 : 0));
    });
    el(ax, "text", { x: (left + right) / 2, y: axisY + 33, "text-anchor": "middle" },
      isRps ? "Trained − written RPS (95% CI)" : "Trained − written, nats (95% CI)");
  }

  let secCase = "axialB", secExp = "10M", secOodMetric = "logloss";
  function drawSecondary() {
    const drawer = $("secondary-evidence");
    if (!drawer || !drawer.open) return;
    drawDetailedOodForest($("svg-sec-ood"), secOodMetric);
    const st = S[secCase];
    if (st) {
      const isAmbig = secCase === "ambiguous";
      drawDistributionInto($("svg-sec-dist"), st, null, secExp, { highlightValley: isAmbig, compactHeight: true });
      if (isAmbig) {
        const wVal = (pValley(st.written) * 100).toFixed(1);
        const tVals = st[secExp].map(p => (pValley(p) * 100).toFixed(1)).join("%, ");
        $("sec-dist-caption").textContent =
          `Ambiguous context (${secExp} tables): central valley [−0.5, +0.5] holds ${wVal}% mass in Written learner vs. ${tVals}% in the 3 trained runs.`;
      } else {
        const wMass = fmt2(pBelowNeg05(st.written));
        const tMass = st[secExp].map(p => fmt2(pBelowNeg05(p))).join(" · ");
        $("sec-dist-caption").textContent =
          `${st.title} (${secExp} tables): P(outcome < −0.5) = ${wMass} Written vs. ${tMass} across the 3 trained runs.`;
      }
    }
  }

  document.querySelectorAll("[data-sec-case]").forEach(btn => {
    btn.addEventListener("click", () => {
      secCase = btn.dataset.secCase;
      document.querySelectorAll("[data-sec-case]").forEach(b => b.setAttribute("aria-pressed", String(b === btn)));
      drawSecondary();
    });
  });
  document.querySelectorAll("[data-sec-exp]").forEach(btn => {
    btn.addEventListener("click", () => {
      secExp = btn.dataset.secExp;
      document.querySelectorAll("[data-sec-exp]").forEach(b => b.setAttribute("aria-pressed", String(b === btn)));
      drawSecondary();
    });
  });
  document.querySelectorAll("[data-sec-ood]").forEach(btn => {
    btn.addEventListener("click", () => {
      secOodMetric = btn.dataset.secOod;
      document.querySelectorAll("[data-sec-ood]").forEach(b => b.setAttribute("aria-pressed", String(b === btn)));
      drawSecondary();
    });
  });

  const secDrawer = $("secondary-evidence");
  if (secDrawer) {
    secDrawer.addEventListener("toggle", () => {
      const hint = secDrawer.querySelector(".sum-hint");
      if (hint) hint.textContent = secDrawer.open ? "Hide details ↑" : "Expand details ↓";
      if (secDrawer.open) drawSecondary();
    });
  }

  // ============================================================================================
  // VERBATIM PROMPT & AI CONSTRUCTOR INSPECTOR MODAL
  // ============================================================================================
  const MODAL_CONFIG = {
    gp: {
      kicker: "Opening study · GP-PFN (checkpoint 00002)",
      title: "Exact prompt given to the AI & authored weight constructor",
      summary: "<span><b>Supplied:</b> 1-D GP prior (ℓ = 0.1, σ² = 0.01)</span><span><b>Zero weight fitting:</b> no gradient descent or parameter optimization</span><span><b>Output:</b> 5,081 nonzero float64 weights</span>",
      tabs: [
        ["gp_prompt", "Prompt given to AI (AUTHOR.md)"],
        ["gp_constructor", "AI weight constructor (build.py)"],
        ["gp_explanation", "AI design notes (explanation.md)"]
      ]
    },
    written: {
      kicker: "Section I · Written Learner vs. Trained PFNs",
      title: "Exact AI prompt, authored constructor & training protocol",
      summary: "<span><b>Shared task:</b> 6-variable regression across 1,560 structure–noise combinations</span><span><b>Written:</b> 0 gradient updates (119 workspace tokens)</span><span><b>Trained comparator:</b> up to 10M synthetic tables × 3 runs</span>",
      tabs: [
        ["written_prompt", "Prompt given to AI (AUTHOR.md)"],
        ["written_constructor", "AI weight constructor (build.py)"],
        ["trained_protocol", "Original training protocol"],
        ["trained_extension", "10M-table continuation protocol"]
      ]
    },
    table: {
      kicker: "Section II · WrittenTab (checkpoint 00010)",
      title: "Exact WrittenTab prompt, contract & 27-law constructor",
      summary: "<span><b>Supplied:</b> 9-quantile interface & 8 anonymized dev families (no formula)</span><span><b>Zero weight fitting:</b> deterministic Python constructor</span><span><b>Output:</b> 82,854 nonzero float64 weights</span>",
      tabs: [
        ["table_prompt", "Prompt given to AI (AUTHOR.md)"],
        ["table_contract", "Interface contract (CONTRACT.md)"],
        ["table_constructor", "AI weight constructor (build.py)"],
        ["table_explanation", "AI design notes (explanation.md)"]
      ]
    },
    mines: {
      kicker: "Section III · Minesweeper (checkpoint 00008)",
      title: "Exact Minesweeper prompt, contract & planning constructor",
      summary: "<span><b>Supplied:</b> board rules & optional prior factors</span><span><b>Zero weight fitting:</b> deterministic Python constructor</span><span><b>Output:</b> 68,292 nonzero weights (recurrent search + heuristic)</span>",
      tabs: [
        ["mines_prompt", "Prompt given to AI (AUTHOR.md)"],
        ["mines_contract", "Interface contract (CONTRACT.md)"],
        ["mines_constructor", "AI weight constructor (build.py)"],
        ["mines_explanation", "AI design notes (explanation.md)"]
      ]
    }
  };

  const modal = $("prompt-modal");
  function openPromptModal(groupKey) {
    if (!modal || typeof PROMPTS === "undefined") return;
    const cfg = MODAL_CONFIG[groupKey];
    if (!cfg) return;
    $("pm-kicker").textContent = cfg.kicker;
    const docs = cfg.tabs.filter(([key]) => PROMPTS[key]);
    $("pm-title").textContent = docs.length === cfg.tabs.length ? cfg.title : "Original research-team materials";
    $("pm-summary").innerHTML = cfg.summary;

    const tabsEl = $("pm-tabs");
    tabsEl.innerHTML = "";
    function selectDoc(docKey) {
      const doc = PROMPTS[docKey];
      if (!doc) return;
      [...tabsEl.children].forEach(b => b.setAttribute("aria-selected", String(b.dataset.doc === docKey)));
      $("pm-meta").textContent = `Archived file: ${doc.path} · SHA-256 ${doc.sha256.slice(0, 16)}…`;
      $("pm-download").href = doc.path;
      $("pm-code").textContent = doc.text;
      $("pm-code").scrollTop = 0;
    }

    docs.forEach(([docKey, label], idx) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "pm-tab";
      b.role = "tab";
      b.addEventListener("keydown", ev => {
        const step = ev.key === "ArrowRight" ? 1 : ev.key === "ArrowLeft" ? -1 : 0;
        if (!step) return;
        ev.preventDefault();
        const next = tabsEl.children[(idx + step + docs.length) % docs.length];
        next.focus();
        next.click();
      });
      b.dataset.doc = docKey;
      b.textContent = label;
      b.setAttribute("aria-selected", String(idx === 0));
      b.addEventListener("click", () => selectDoc(docKey));
      tabsEl.appendChild(b);
    });

    selectDoc(docs[0][0]);
    if (!modal.open) modal.showModal();
  }

  document.querySelectorAll("[data-open-prompt]").forEach(btn => {
    btn.addEventListener("click", () => openPromptModal(btn.dataset.openPrompt));
  });
  $("pm-close")?.addEventListener("click", () => modal?.close());
  modal?.addEventListener("click", ev => {
    if (ev.target === modal) modal.close();
  });

  // ---- Initial render & responsive resize observer -------------------------------------------
  function renderAll() {
    drawPrimaryContrastBars();
    drawSupportingDots();
    drawExplorer(false);
    drawOodSummary();
    drawSecondary();
  }

  syncFigure1BButtons();
  renderOodChips();
  renderAll();
  let roRaf = 0;
  new ResizeObserver(() => {
    if (!roRaf) roRaf = requestAnimationFrame(() => { roRaf = 0; renderAll(); });
  }).observe(document.querySelector("#decisive .canvas"));

  const bar = $("bar"), where = $("where"), opening = document.querySelector(".opening");
  const secs = [...document.querySelectorAll("[data-where]")];
  const onScroll = () => {
    bar.classList.toggle("on-paper", opening.getBoundingClientRect().bottom < 54);
    let label = "";
    secs.forEach(s => { if (s.getBoundingClientRect().top < 120) label = s.dataset.where; });
    where.textContent = label;
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
})();
