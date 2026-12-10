/* Opening: immediate live GP-PFN learner (5,081 written weights, 0 training examples)
 * with visual in-plot labels for prediction and uncertainty, plus an optional 11-second
 * plain-language walkthrough. Event-driven rendering (no idle animation loop). */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const cv = $("stage-canvas"), ctx2 = cv.getContext("2d");
  const beat = $("beat"), addHint = $("add-hint");
  const C = {
    mint: "#6fd8c3",
    amber: "#f1b45b",
    rust: "#f2a26b",
    ink: "#e9efec",
    muted: "#95aba8",
    faint: "rgba(233,239,236,0.13)"
  };

  // ---- Original GP-PFN sparse tensors --------------------------------------------------------
  if (!window.GP) return;
  const T = GP.pack?.tensors || {};
  function rank(k) {
    if (k.startsWith("input")) return 0;
    if (k === "position") return 1;
    if (k.startsWith("s0.") || k.startsWith("s1.") || k.startsWith("s2.") || k.startsWith("s3.")) return 2;
    if (k.startsWith("s4.")) return 3;
    if (k.startsWith("out")) return 9;
    return 4;
  }
  const order = Object.keys(T).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b, "en", { numeric: true }));
  const tiles = order.filter(name => T[name][2].length).map(name => {
    const [shape, idx, vals] = T[name];
    const r = shape.length === 2 ? shape[0] : 1, c = shape.length === 2 ? shape[1] : shape[0];
    return {
      name,
      stageGroup: rank(name),
      pts: idx.map((flat, k) => [
        Math.floor(flat / c) / Math.max(1, r - 1),
        (flat % c) / Math.max(1, c - 1),
        vals[k]
      ])
    };
  });
  let running = 0;
  tiles.forEach(t => { t.start = running; running += t.pts.length; });
  const TOTAL = running; // 5,081

  // ---- State ---------------------------------------------------------------------------------
  const GRID = Array.from({ length: 101 }, (_, i) => i / 100);
  const PRIOR = { grid: GRID, pred: GRID.map(() => [0, 1]) };
  const TL = { s1End: 3200, s2End: 7000, bandEnd: 8100, obsEvery: 430, totalEnd: 11200 };

  let W = 0, H = 0, dpr = 1;
  let phase = "play";
  let points = GP.sequence.slice(0, 6);
  let savedPoints = null;
  let forecast = GP.archived.frames["6"]
    ? { grid: GP.archived.grid, pred: GP.archived.frames["6"].pred }
    : PRIOR;
  let hoverPt = null;
  let userAdded = false;
  let pulse = 0;
  let rafId = 0;
  let animStart = 0, lastAnimObs = 0, beatKey = "";

  // ---- Live Web Worker -----------------------------------------------------------------------
  let worker = null, live = false, reqId = 0;
  function formatSci(val) {
    if (!Number.isFinite(val) || val === 0) return "0";
    return val.toExponential(1).replace("e-", " × 10^-").replace(/\^-(\d+)/, (_, exp) =>
      "⁻" + [...exp].map(d => "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]).join("")
    );
  }

  try {
    if (GP.pack) {
      worker = new Worker("data/gp-worker.js");
      worker.postMessage({ pack: GP.pack });
      worker.onmessage = ev => {
        const d = ev.data;
        if (d.id !== reqId) return;
        if (d.error) { fallback(); return; }
        live = true;
        updateTag();
        let maxDiff = 0;
        d.pred.forEach(([m, v], i) => {
          const dm = Math.abs(m - d.gp[i][0]);
          const ds = Math.abs(Math.sqrt(Math.max(v, 0)) - Math.sqrt(Math.max(d.gp[i][1], 0)));
          if (dm > maxDiff) maxDiff = dm;
          if (ds > maxDiff) maxDiff = ds;
        });
        forecast = { grid: d.grid, pred: d.pred };
        pulse = 0.85;
        $("hud-check").textContent = d.ctx.length
          ? `max mean/SD difference ${formatSci(maxDiff)}`
          : "prior before any measurements";
        scheduleDraw();
      };
      worker.onerror = () => fallback();
    }
  } catch (_) {
    fallback();
  }

  function fallback() {
    worker?.terminate();
    worker = null;
    points = GP.sequence.slice(0, 6);
    savedPoints = null;
    syncPresetButtons("preset-6");
    live = false;
    updateTag();
    requestForecast(false);
  }

  function requestForecast(animatePulse = true) {
    $("hud-obs").textContent = String(points.length);
    const ctx = points.map(p => [p[0], p[1]]);
    if (worker) {
      reqId += 1;
      worker.postMessage({ ctx, grid: GRID, id: reqId });
      if (animatePulse) { pulse = 0.5; scheduleDraw(); }
      return;
    }
    addHint.textContent = "Recorded forecasts · choose a preset";
    const k = points.length;
    const f = GP.archived.frames[String(k)];
    forecast = k === 0 ? PRIOR : (f ? { grid: GP.archived.grid, pred: f.pred } : forecast);
    $("hud-check").textContent = "recorded outputs";
    if (animatePulse) pulse = 0.6;
    scheduleDraw();
  }

  function updateTag() {
    const tag = $("stage-tag");
    if (phase === "anim") {
      tag.className = "tag illus";
      tag.textContent = "How the AI built it";
    } else if (live) {
      tag.className = "tag live";
      tag.textContent = "Live · running in your browser";
    } else if (worker) {
      tag.textContent = "Computing forecast…";
    } else {
      tag.className = "tag archived";
      tag.textContent = "Archived · recorded outputs";
    }
  }

  // ---- Geometry & Event-Driven Redraw --------------------------------------------------------
  function resize() {
    const r = cv.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = Math.max(260, r.width);
    H = Math.max(200, r.height);
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    ctx2.setTransform(dpr, 0, 0, dpr, 0, 0);
    scheduleDraw();
  }
  let resizeRaf = 0;
  new ResizeObserver(() => {
    if (!resizeRaf) resizeRaf = requestAnimationFrame(() => { resizeRaf = 0; resize(); });
  }).observe(cv);

  function plotRect() {
    const stackedHud = window.innerWidth <= 680;
    const mobile = W < 540;
    const left = mobile ? 34 : 44;
    const rightPad = mobile ? 14 : 24;
    const top = Math.max(mobile ? 56 : 72, H * 0.21);
    const bottomPad = stackedHud ? 26 : 52;
    return { x: left, y: top, w: W - left - rightPad, h: Math.max(110, H - top - bottomPad) };
  }
  const sx = (x, p) => p.x + x * p.w;
  const sy = (y, p) => p.y + p.h / 2 - (y / 2.6) * (p.h / 2);
  const ease = x => x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;

  function sheetBox(i) {
    const n = tiles.length;
    const area = { x: W * 0.05, y: H * 0.25, w: W * 0.9, h: H * 0.6 };
    const cols = Math.ceil(Math.sqrt(n * area.w / area.h));
    const rows = Math.ceil(n / cols);
    const cell = Math.min(area.w / cols, area.h / rows);
    const gap = cell * 0.16;
    const ox = area.x + (area.w - cols * cell) / 2;
    const oy = area.y + (area.h - rows * cell) / 2;
    return {
      x: ox + (i % cols) * cell + gap / 2,
      y: oy + Math.floor(i / cols) * cell + gap / 2,
      s: cell - gap
    };
  }

  function bandBox(i) {
    const n = tiles.length, perRow = Math.ceil(n / 2);
    const availW = W - (W < 540 ? 28 : 48);
    const cell = availW / perRow;
    const startX = (W - availW) / 2;
    return {
      x: startX + (i % perRow) * cell + 0.8,
      y: 10 + Math.floor(i / perRow) * (cell + 2),
      s: Math.max(4, cell - 1.6)
    };
  }

  function drawTiles(shownCount, morphToBand, highlightRecurrent) {
    if (!tiles.length) return;
    $("hud-weights").textContent = TOTAL.toLocaleString("en-US");
    tiles.forEach((t, i) => {
      if (t.start >= shownCount) return;
      const a = sheetBox(i), b = bandBox(i);
      const x = a.x + (b.x - a.x) * morphToBand;
      const y = a.y + (b.y - a.y) * morphToBand;
      const s = a.s + (b.s - a.s) * morphToBand;
      const isRecurrent = t.stageGroup === 3;
      const alphaBoost = highlightRecurrent && isRecurrent ? 0.45 : 0.22 * pulse;
      ctx2.strokeStyle = morphToBand > 0.8 || shownCount === TOTAL
        ? `rgba(111,216,195,${0.2 + alphaBoost})`
        : C.faint;
      ctx2.lineWidth = 1;
      ctx2.strokeRect(x + 0.5, y + 0.5, Math.max(1, s - 1), Math.max(1, s - 1));

      const k = Math.min(t.pts.length, shownCount - t.start);
      const dot = Math.max(1, s / (morphToBand > 0.5 ? 28 : 19));
      for (let j = 0; j < k; j++) {
        const [ry, rx, v] = t.pts[j];
        ctx2.fillStyle = v < 0 ? C.rust : Math.abs(v) === 1 ? C.mint : C.ink;
        ctx2.globalAlpha = morphToBand > 0.8 ? 0.62 + 0.35 * pulse : 0.92;
        ctx2.fillRect(x + 1.5 + rx * Math.max(0, s - 3 - dot), y + 1.5 + ry * Math.max(0, s - 3 - dot), dot, dot);
      }
      ctx2.globalAlpha = 1;
    });
  }

  function drawPlot(alpha) {
    if (alpha <= 0) return;
    const p = plotRect();
    ctx2.save();
    ctx2.globalAlpha = alpha;

    // Plot frame & zero baseline
    ctx2.strokeStyle = "rgba(233,239,236,0.08)";
    ctx2.lineWidth = 1;
    ctx2.strokeRect(p.x + 0.5, p.y + 0.5, p.w - 1, p.h - 1);
    [-2, 0, 2].forEach(yv => {
      const py = sy(yv, p);
      ctx2.beginPath();
      ctx2.moveTo(p.x, py);
      ctx2.lineTo(p.x + p.w, py);
      ctx2.strokeStyle = yv === 0 ? "rgba(233,239,236,0.18)" : "rgba(233,239,236,0.06)";
      ctx2.stroke();
    });

    // Inline visual legend right above the plot frame so prediction & uncertainty are self-explanatory
    ctx2.font = "11px -apple-system, BlinkMacSystemFont, sans-serif";
    let lx = p.x, ly = p.y - 8;
    // Swatch 1: amber dot = measurements
    ctx2.beginPath();
    ctx2.arc(lx + 4, ly - 3.5, 3.6, 0, Math.PI * 2);
    ctx2.fillStyle = C.amber;
    ctx2.fill();
    ctx2.fillStyle = C.ink;
    ctx2.textAlign = "left";
    ctx2.fillText("Measurements", lx + 12, ly);
    lx += W < 480 ? 94 : 104;

    // Swatch 2: mint line = prediction
    ctx2.beginPath();
    ctx2.moveTo(lx, ly - 3.5);
    ctx2.lineTo(lx + 14, ly - 3.5);
    ctx2.strokeStyle = C.mint;
    ctx2.lineWidth = 2.2;
    ctx2.stroke();
    ctx2.fillStyle = C.ink;
    ctx2.fillText("Prediction", lx + 19, ly);
    lx += W < 480 ? 78 : 88;

    // Swatch 3: shaded rect = 95% latent uncertainty
    ctx2.fillStyle = "rgba(111,216,195,0.28)";
    ctx2.fillRect(lx, ly - 8.5, 13, 9);
    ctx2.strokeStyle = "rgba(111,216,195,0.6)";
    ctx2.lineWidth = 1;
    ctx2.strokeRect(lx + 0.5, ly - 8, 12, 8);
    ctx2.fillStyle = C.muted;
    ctx2.fillText(W < 480 ? "95% latent" : "95% latent band", lx + 18, ly);

    // Axis ticks
    ctx2.fillStyle = C.muted;
    ctx2.textAlign = "center";
    [0, 0.5, 1].forEach(xv => {
      ctx2.fillText(xv === 0 || xv === 1 ? String(xv) : "0.5", sx(xv, p), p.y + p.h + 15);
    });
    ctx2.textAlign = "right";
    [-2, 0, 2].forEach(yv => {
      const lbl = yv === 0 ? "0" : (yv > 0 ? "+2" : "−2");
      ctx2.fillText(lbl, p.x - 7, sy(yv, p) + 3.5);
    });

    // 95% uncertainty band + mean prediction curve
    const f = forecast || PRIOR;
    ctx2.beginPath();
    f.grid.forEach((x, i) => {
      const [m, v] = f.pred[i], s = 1.96 * Math.sqrt(Math.max(v, 0));
      const px = sx(x, p), py = sy(m + s, p);
      if (i === 0) ctx2.moveTo(px, py); else ctx2.lineTo(px, py);
    });
    for (let i = f.grid.length - 1; i >= 0; i--) {
      const [m, v] = f.pred[i], s = 1.96 * Math.sqrt(Math.max(v, 0));
      ctx2.lineTo(sx(f.grid[i], p), sy(m - s, p));
    }
    ctx2.closePath();
    ctx2.fillStyle = `rgba(111,216,195,${0.15 + 0.07 * pulse})`;
    ctx2.fill();

    ctx2.beginPath();
    f.grid.forEach((x, i) => {
      const px = sx(x, p), py = sy(f.pred[i][0], p);
      if (i === 0) ctx2.moveTo(px, py); else ctx2.lineTo(px, py);
    });
    ctx2.strokeStyle = C.mint;
    ctx2.lineWidth = 2.2;
    ctx2.stroke();

    // Direct visual explanation + click invite in the wide uncertain gap before first user click
    if (phase === "play" && !userAdded && !hoverPt && points.length === 6 && (live || worker)) {
      const gx = sx(0.85, p), gy = sy(0.55, p);
      ctx2.save();
      ctx2.setLineDash([3, 3]);
      ctx2.strokeStyle = "rgba(241,180,91,0.72)";
      ctx2.lineWidth = 1.3;
      ctx2.beginPath();
      ctx2.arc(gx, gy, 9, 0, Math.PI * 2);
      ctx2.stroke();
      ctx2.setLineDash([]);
      ctx2.fillStyle = "rgba(241,180,91,0.92)";
      ctx2.font = "600 11px -apple-system, BlinkMacSystemFont, sans-serif";
      ctx2.textAlign = "right";
      ctx2.fillText(W < 460 ? "+ Tap to measure here" : "+ Click here to add a measurement", gx - 13, gy + 4);
      if (W >= 460) {
        ctx2.fillStyle = "rgba(149,171,168,0.85)";
        ctx2.font = "10.5px -apple-system, BlinkMacSystemFont, sans-serif";
        ctx2.fillText("wide band = high uncertainty", gx - 13, gy + 19);
      }
      ctx2.restore();
    }

    // Hover crosshair preview
    if (phase === "play" && hoverPt && (live || worker)) {
      const hx = sx(hoverPt[0], p), hy = sy(hoverPt[1], p);
      ctx2.save();
      ctx2.setLineDash([2, 3]);
      ctx2.strokeStyle = "rgba(241,180,91,0.38)";
      ctx2.lineWidth = 1;
      ctx2.beginPath();
      ctx2.moveTo(hx, p.y); ctx2.lineTo(hx, p.y + p.h);
      ctx2.moveTo(p.x, hy); ctx2.lineTo(p.x + p.w, hy);
      ctx2.stroke();
      ctx2.setLineDash([]);
      ctx2.beginPath();
      ctx2.arc(hx, hy, 4.8, 0, Math.PI * 2);
      ctx2.fillStyle = "rgba(241,180,91,0.45)";
      ctx2.fill();
      ctx2.strokeStyle = C.amber;
      ctx2.lineWidth = 1.4;
      ctx2.stroke();
      ctx2.fillStyle = C.amber;
      ctx2.font = "600 11px ui-monospace, SFMono-Regular, Menlo, monospace";
      const label = `(${hoverPt[0].toFixed(2)}, ${(hoverPt[1] >= 0 ? "+" : "−") + Math.abs(hoverPt[1]).toFixed(2)})`;
      const alignRight = hx > p.x + p.w - 110;
      ctx2.textAlign = alignRight ? "right" : "left";
      ctx2.fillText(label, hx + (alignRight ? -8 : 8), Math.max(p.y + 14, hy - 8));
      ctx2.restore();
    }

    // Observed points
    points.forEach((q, i) => {
      const px = sx(q[0], p), py = sy(q[1], p);
      if (i === points.length - 1 && pulse > 0.05) {
        ctx2.beginPath();
        ctx2.arc(px, py, 5 + 13 * (1 - pulse), 0, Math.PI * 2);
        ctx2.strokeStyle = `rgba(241,180,91,${pulse * 0.8})`;
        ctx2.lineWidth = 1.3;
        ctx2.stroke();
      }
      ctx2.beginPath();
      ctx2.arc(px, py, 4.7, 0, Math.PI * 2);
      ctx2.fillStyle = C.amber;
      ctx2.fill();
      ctx2.lineWidth = 1.5;
      ctx2.strokeStyle = "#0c191c";
      ctx2.stroke();
    });

    ctx2.restore();
  }

  function setBeat(key, html) {
    if (beatKey === key) return;
    beatKey = key;
    if (key === "s3") {
      // Keep the runtime explanation outside the visible weights and plot legend.
      $("stage").after(beat);
    } else if (beat.parentElement !== $("stage")) {
      $("stage").insertBefore(beat, $("hud"));
    }
    if (!html) {
      beat.classList.remove("show");
      beat.innerHTML = "";
      return;
    }
    beat.innerHTML = html;
    beat.classList.add("show");
  }

  function renderFrame(now) {
    rafId = 0;
    if (!W || !H) return;
    ctx2.clearRect(0, 0, W, H);

    if (phase === "anim") {
      const el = now - animStart;
      pulse = Math.max(0, pulse - 0.03);

      if (el < TL.s1End) {
        setBeat(
          "s1",
          `<span class="step-kicker">Step 1 of 3 · Mathematical specification, zero weight fitting</span>` +
          `We gave the AI the rules of a noisy 1-D GP and forbade gradient descent or fitting weights to data.`
        );
        const shown = Math.floor(1400 * ease(el / TL.s1End));
        drawTiles(shown, 0, false);
      } else if (el < TL.s2End) {
        setBeat(
          "s2",
          `<span class="step-kicker">Step 2 of 3 · Constructing 5,081 nonzero weights</span>` +
          `The AI designed a neural projection circuit and wrote a Python constructor setting the sparse weight tensors with <em>zero gradient updates</em>.`
        );
        const f = ease((el - TL.s1End) / (TL.s2End - TL.s1End));
        const shown = 1400 + Math.floor((TOTAL - 1400) * f);
        drawTiles(shown, 0, true);
      } else if (el < TL.totalEnd) {
        setBeat(
          "s3",
          `<span class="step-kicker">Step 3 of 3 · Learning at runtime</span>` +
          `Once built, the weights stay untouched in the top strip while each new measurement narrows uncertainty in a single pass.`
        );
        const morph = ease((el - TL.s2End) / (TL.bandEnd - TL.s2End));
        drawTiles(TOTAL, morph, true);
        drawPlot(ease((el - TL.s2End - 300) / 700));
        if (el > TL.bandEnd && points.length < 6 && el - lastAnimObs > TL.obsEvery) {
          lastAnimObs = el;
          points.push(GP.sequence[points.length]);
          requestForecast(true);
        }
      } else {
        stopWalkthrough(true);
        return;
      }
      rafId = requestAnimationFrame(renderFrame);
      return;
    }

    drawTiles(TOTAL, 1, false);
    drawPlot(1);
    if (pulse > 0.008) {
      pulse = Math.max(0, pulse - 0.045);
      rafId = requestAnimationFrame(renderFrame);
    } else {
      pulse = 0;
    }
  }

  function scheduleDraw() {
    if (!rafId) rafId = requestAnimationFrame(renderFrame);
  }

  function syncPresetButtons(activeId) {
    $("preset-6").setAttribute("aria-pressed", String(activeId === "preset-6"));
    $("preset-16").setAttribute("aria-pressed", String(activeId === "preset-16"));
  }

  function startWalkthrough() {
    savedPoints = points.slice();
    phase = "anim";
    hoverPt = null;
    points = [];
    forecast = PRIOR;
    lastAnimObs = 0;
    beatKey = "";
    animStart = performance.now();
    cv.classList.remove("interactive");
    $("play-build").hidden = true;
    $("stop-build").hidden = false;
    addHint.textContent = "Playing 11-second walkthrough…";
    $("hud-obs").textContent = "0";
    $("hud-check").textContent = "placing weights…";
    updateTag();
    scheduleDraw();
  }

  function stopWalkthrough(restoreSaved = true) {
    phase = "play";
    setBeat("", "");
    cv.classList.add("interactive");
    $("play-build").hidden = false;
    $("stop-build").hidden = true;
    if (restoreSaved && savedPoints) {
      points = savedPoints.slice();
    } else if (points.length < 6) {
      points = GP.sequence.slice(0, 6);
      syncPresetButtons("preset-6");
    }
    savedPoints = null;
    addHint.textContent = "Click or tap in the plot to add a measurement";
    updateTag();
    requestForecast(true);
  }

  function eventToPlotCoords(ev) {
    const r = cv.getBoundingClientRect();
    const p = plotRect();
    const x = (ev.clientX - r.left - p.x) / p.w;
    const y = -((ev.clientY - r.top - p.y - p.h / 2) / (p.h / 2)) * 2.6;
    if (x < 0 || x > 1 || Math.abs(y) > 2.6) return null;
    return [Math.max(0, Math.min(1, x)), Math.max(-2.55, Math.min(2.55, y))];
  }

  cv.addEventListener("pointermove", ev => {
    if (phase !== "play" || ev.pointerType === "touch") return;
    const pt = eventToPlotCoords(ev);
    const changed = (pt === null) !== (hoverPt === null) ||
      (pt && hoverPt && (Math.abs(pt[0] - hoverPt[0]) > 0.002 || Math.abs(pt[1] - hoverPt[1]) > 0.01));
    if (changed) {
      hoverPt = pt;
      scheduleDraw();
    }
  });

  cv.addEventListener("pointerleave", () => {
    if (hoverPt !== null) {
      hoverPt = null;
      scheduleDraw();
    }
  });

  function addPoint(pt) {
    if (phase !== "play") return;
    if (!worker) {
      addHint.textContent = "Recorded forecasts · choose a preset";
      return;
    }
    if (points.length >= 64) {
      addHint.textContent = "Maximum of 64 measurements reached.";
      return;
    }
    if (!pt) return;
    userAdded = true;
    points.push(pt);
    syncPresetButtons("");
    const signY = (pt[1] >= 0 ? "+" : "−") + Math.abs(pt[1]).toFixed(2);
    addHint.textContent = `Added point #${points.length} (${pt[0].toFixed(2)}, ${signY}) · click anywhere to add another`;
    requestForecast(true);
  }

  cv.addEventListener("click", ev => addPoint(eventToPlotCoords(ev)));
  cv.addEventListener("keydown", ev => {
    if (!worker || phase !== "play") return;
    const [x, y] = hoverPt || [0.5, 0];
    const offsets = {ArrowLeft: [-0.025, 0], ArrowRight: [0.025, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1]};
    if (ev.key === "Enter") { ev.preventDefault(); addPoint([x, y]); return; }
    if (!offsets[ev.key]) return;
    ev.preventDefault();
    const [dx, dy] = offsets[ev.key];
    hoverPt = [Math.max(0, Math.min(1, x + dx)), Math.max(-2.5, Math.min(2.5, y + dy))];
    addHint.textContent = `Measurement at (${hoverPt[0].toFixed(3)}, ${hoverPt[1].toFixed(1)}) · Enter to add`;
    scheduleDraw();
  });
  if (!GP.pack) $("play-build").hidden = true;
  $("play-build").addEventListener("click", startWalkthrough);
  $("stop-build").addEventListener("click", () => stopWalkthrough(true));

  $("preset-6").addEventListener("click", () => {
    if (phase === "anim") stopWalkthrough(false);
    userAdded = false;
    points = GP.sequence.slice(0, 6);
    syncPresetButtons("preset-6");
    addHint.textContent = "Click or tap in the plot to add a measurement";
    requestForecast(true);
  });

  $("preset-16").addEventListener("click", () => {
    if (phase === "anim") stopWalkthrough(false);
    points = GP.sequence.slice(0, 16);
    syncPresetButtons("preset-16");
    addHint.textContent = "Showing 16 measurements · click in the plot to add more";
    requestForecast(true);
  });

  $("clear-pts").addEventListener("click", () => {
    if (phase === "anim") stopWalkthrough(false);
    userAdded = false;
    points = [];
    syncPresetButtons("");
    addHint.textContent = "Started empty (prior uncertainty) · click anywhere to add your first measurement";
    requestForecast(true);
  });

  cv.classList.add("interactive");
  if (worker) addHint.textContent = "Click in the plot, or use arrows and Enter";
  updateTag();
  resize();
  requestForecast(false);
})();
