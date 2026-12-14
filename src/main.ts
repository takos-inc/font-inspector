import "./style.css";
import * as opentype from "opentype.js";

type TabId = "glyphs" | "waterfall" | "metrics" | "tables";

let currentFont: opentype.Font | null = null;
let currentFileName = "Roboto-Regular.ttf";
let selectedGlyphIdx = 36; // Usually 'A'
let searchTerm = "";
let pageOffset = 0;
const PAGE_SIZE = 120;
let showPoints = true;
let showMetrics = true;
let selectedTable = "head";

const app = document.getElementById("app")!;
app.innerHTML = `
  <div class="shell">
    <header class="topbar">
      <div class="brand">
        <img src="/favicon.svg" alt="Font Inspector" />
        <span>Font Inspector</span>
        <span id="font-pill" class="font-pill">Loading Roboto-Regular.ttf...</span>
      </div>
      <div class="toolbar">
        <input id="font-file" type="file" accept=".ttf,.otf,.woff" hidden />
        <button id="btn-open" type="button" class="primary">Open .ttf / .otf / .woff</button>
        <button id="btn-sample" type="button">Reload Sample Font</button>
      </div>
    </header>

    <nav class="nav-tabs" role="tablist">
      <button type="button" class="nav-tab active" data-tab="glyphs">Glyphs &amp; Anatomy</button>
      <button type="button" class="nav-tab" data-tab="waterfall">Waterfall Preview</button>
      <button type="button" class="nav-tab" data-tab="metrics">Metrics &amp; Names</button>
      <button type="button" class="nav-tab" data-tab="tables">Tables &amp; Kerning</button>
    </nav>

    <main class="content">
      <section id="view-glyphs" class="tab-view active">
        <div class="glyphs-layout">
          <div class="glyph-browser">
            <div class="browser-bar">
              <input id="glyph-search" type="search" placeholder="Search glyph name, character, or hex (e.g. A, 0041, ampersand)..." />
              <button id="btn-prev" type="button">Prev</button>
              <span id="page-label" style="font-size:12px;color:var(--muted);white-space:nowrap"></span>
              <button id="btn-next" type="button">Next</button>
            </div>
            <div id="glyph-grid" class="glyph-grid"></div>
          </div>

          <aside class="glyph-inspector">
            <div class="anatomy-box">
              <canvas id="anatomy-canvas"></canvas>
              <div class="anatomy-toggles">
                <label><input id="chk-points" type="checkbox" checked /> Control Points</label>
                <label><input id="chk-metrics" type="checkbox" checked /> Metric Guides</label>
                <button id="btn-copy-svg" type="button">Copy SVG Path</button>
                <button id="btn-dl-svg" type="button" class="primary">Export SVG</button>
              </div>
            </div>

            <div class="meta-grid">
              <div class="meta-card"><div class="meta-label">Glyph Name</div><div id="g-name" class="meta-val">-</div></div>
              <div class="meta-card"><div class="meta-label">Unicode</div><div id="g-unicode" class="meta-val">-</div></div>
              <div class="meta-card"><div class="meta-label">Glyph Index</div><div id="g-index" class="meta-val">-</div></div>
              <div class="meta-card"><div class="meta-label">Advance Width</div><div id="g-adv" class="meta-val">-</div></div>
              <div class="meta-card"><div class="meta-label">Left Sidebearing</div><div id="g-lsb" class="meta-val">-</div></div>
              <div class="meta-card"><div class="meta-label">Bounding Box</div><div id="g-bbox" class="meta-val">-</div></div>
            </div>

            <div>
              <div class="meta-label" style="margin-bottom:4px">SVG Path Data</div>
              <div id="g-svg-path" class="svg-path-box">-</div>
            </div>
          </aside>
        </div>
      </section>

      <section id="view-waterfall" class="tab-view">
        <div class="scroll-pane">
          <div class="waterfall-controls">
            <input id="wf-text" type="text" value="The quick brown fox jumps over the lazy dog — 0123456789 AV To We" />
            <label style="font-size:12.5px"><input id="wf-kern" type="checkbox" checked /> Kerning</label>
            <label style="font-size:12.5px">Tracking: <input id="wf-track" type="range" min="-60" max="150" value="0" /></label>
          </div>
          <div id="waterfall-list" style="display:flex;flex-direction:column;gap:10px"></div>
        </div>
      </section>

      <section id="view-metrics" class="tab-view">
        <div class="scroll-pane">
          <div class="two-col">
            <div class="card">
              <h3>Typography Metrics</h3>
              <table id="metrics-table" class="kv-table"></table>
            </div>
            <div class="card">
              <h3>Naming Table (name)</h3>
              <table id="names-table" class="kv-table"></table>
            </div>
          </div>
        </div>
      </section>

      <section id="view-tables" class="tab-view">
        <div class="scroll-pane">
          <div class="card">
            <h3>Kerning Pair Inspector</h3>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
              <input id="kern-input" type="text" value="AV" maxlength="4" style="width:90px;font-family:var(--font-mono)" />
              <span id="kern-result" style="font-family:var(--font-mono);font-size:13px;color:var(--accent)"></span>
            </div>
            <div id="kern-grid" class="kern-grid"></div>
          </div>
          <div class="card">
            <h3>OpenType SFNT Tables</h3>
            <div id="table-chips" class="table-chips"></div>
            <pre id="table-json" class="json-pre"></pre>
          </div>
        </div>
      </section>
    </main>
  </div>
  <div id="drop-overlay" class="drop-overlay">Drop a .ttf, .otf, or .woff font file to inspect</div>
  <div id="toast" class="toast" role="status" aria-live="polite"></div>
`;

const fontPill = document.getElementById("font-pill")!;
const fontFileInput = document.getElementById("font-file") as HTMLInputElement;
const glyphSearch = document.getElementById("glyph-search") as HTMLInputElement;
const glyphGrid = document.getElementById("glyph-grid")!;
const pageLabel = document.getElementById("page-label")!;
const anatomyCanvas = document.getElementById("anatomy-canvas") as HTMLCanvasElement;
const chkPoints = document.getElementById("chk-points") as HTMLInputElement;
const chkMetrics = document.getElementById("chk-metrics") as HTMLInputElement;
const wfText = document.getElementById("wf-text") as HTMLInputElement;
const wfKern = document.getElementById("wf-kern") as HTMLInputElement;
const wfTrack = document.getElementById("wf-track") as HTMLInputElement;
const waterfallList = document.getElementById("waterfall-list")!;
const metricsTable = document.getElementById("metrics-table")!;
const namesTable = document.getElementById("names-table")!;
const tableChips = document.getElementById("table-chips")!;
const tableJson = document.getElementById("table-json")!;
const kernInput = document.getElementById("kern-input") as HTMLInputElement;
const kernResult = document.getElementById("kern-result")!;
const kernGrid = document.getElementById("kern-grid")!;
const dropOverlay = document.getElementById("drop-overlay")!;
const toastEl = document.getElementById("toast")!;

let toastTimer: number | undefined;
function showToast(msg: string) {
  toastEl.textContent = msg;
  toastEl.classList.add("visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove("visible"), 2000);
}

function getFilteredIndices(): number[] {
  if (!currentFont) return [];
  const total = currentFont.glyphs.length;
  const q = searchTerm.trim().toLowerCase();
  const res: number[] = [];
  for (let i = 0; i < total; i++) {
    if (!q) {
      res.push(i);
      continue;
    }
    const g = currentFont.glyphs.get(i);
    const name = (g.name || "").toLowerCase();
    const uniHex = g.unicode !== undefined ? g.unicode.toString(16).padStart(4, "0") : "";
    const ch = g.unicode !== undefined ? String.fromCodePoint(g.unicode).toLowerCase() : "";
    if (name.includes(q) || uniHex.includes(q) || ch === q || String(i) === q) {
      res.push(i);
    }
  }
  return res;
}

function renderGlyphGrid() {
  if (!currentFont) return;
  const filtered = getFilteredIndices();
  const maxPage = Math.max(0, Math.floor((filtered.length - 1) / PAGE_SIZE));
  if (pageOffset > maxPage) pageOffset = maxPage;

  const start = pageOffset * PAGE_SIZE;
  const slice = filtered.slice(start, start + PAGE_SIZE);
  pageLabel.textContent = `${filtered.length === 0 ? 0 : start + 1}–${start + slice.length} / ${filtered.length}`;

  glyphGrid.innerHTML = "";
  const scale = 34 / currentFont.unitsPerEm;
  const baseline = 38;

  for (const idx of slice) {
    const g = currentFont.glyphs.get(idx);
    const card = document.createElement("button");
    card.type = "button";
    card.className = `glyph-card${idx === selectedGlyphIdx ? " selected" : ""}`;
    card.dataset.glyphIndex = String(idx);

    const c = document.createElement("canvas");
    c.width = 96;
    c.height = 96;
    const ctx = c.getContext("2d")!;
    ctx.scale(2, 2);
    const w = (g.advanceWidth || currentFont.unitsPerEm * 0.5) * scale;
    const x = Math.max(4, (48 - w) / 2);
    const path = g.getPath(x, baseline, 34);
    path.fill = "#e2e8f0";
    path.draw(ctx);

    const code = document.createElement("div");
    code.className = "glyph-code";
    code.textContent =
      g.unicode !== undefined
        ? `U+${g.unicode.toString(16).toUpperCase().padStart(4, "0")}`
        : `#${idx}`;

    card.append(c, code);
    card.addEventListener("click", () => {
      selectedGlyphIdx = idx;
      glyphGrid.querySelectorAll(".glyph-card").forEach((el) => {
        el.classList.toggle("selected", Number((el as HTMLElement).dataset.glyphIndex) === idx);
      });
      renderAnatomy();
    });
    glyphGrid.appendChild(card);
  }
}

function renderAnatomy() {
  if (!currentFont) return;
  const g = currentFont.glyphs.get(selectedGlyphIdx);
  if (!g) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cssW = anatomyCanvas.clientWidth || 380;
  const cssH = 290;
  anatomyCanvas.width = Math.round(cssW * dpr);
  anatomyCanvas.height = Math.round(cssH * dpr);
  const ctx = anatomyCanvas.getContext("2d")!;
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, cssW, cssH);

  const fontSize = 180;
  const scale = fontSize / currentFont.unitsPerEm;
  const baseline = 215;
  const advPx = (g.advanceWidth || 0) * scale;
  const originX = Math.max(40, (cssW - advPx) / 2);

  if (showMetrics) {
    const drawGuide = (y: number, label: string, color: string) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(cssW, y);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.font = "10px monospace";
      ctx.fillText(label, 8, y - 4);
      ctx.restore();
    };

    drawGuide(baseline, "baseline", "#38bdf8");
    drawGuide(baseline - currentFont.ascender * scale, `ascender (${currentFont.ascender})`, "#f472b6");
    drawGuide(baseline - currentFont.descender * scale, `descender (${currentFont.descender})`, "#fb923c");
    const os2 = currentFont.tables.os2 as { sxHeight?: number; sCapHeight?: number } | undefined;
    if (os2?.sxHeight) {
      drawGuide(baseline - os2.sxHeight * scale, `x-height (${os2.sxHeight})`, "#34d399");
    }
    if (os2?.sCapHeight) {
      drawGuide(baseline - os2.sCapHeight * scale, `cap-height (${os2.sCapHeight})`, "#a78bfa");
    }

    // Advance width vertical bounds
    ctx.save();
    ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
    ctx.beginPath();
    ctx.moveTo(originX, 16);
    ctx.lineTo(originX, cssH - 12);
    ctx.moveTo(originX + advPx, 16);
    ctx.lineTo(originX + advPx, cssH - 12);
    ctx.stroke();
    ctx.restore();
  }

  const path = g.getPath(originX, baseline, fontSize);
  path.fill = "rgba(56, 189, 248, 0.22)";
  path.stroke = "#e2e8f0";
  path.strokeWidth = 1.6;
  path.draw(ctx);

  if (showPoints) {
    let lastX = originX;
    let lastY = baseline;
    for (const cmd of path.commands) {
      if (cmd.type === "Q") {
        ctx.strokeStyle = "rgba(251, 191, 36, 0.5)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(lastX, lastY);
        ctx.lineTo(cmd.x1, cmd.y1);
        ctx.lineTo(cmd.x, cmd.y);
        ctx.stroke();

        ctx.fillStyle = "#fbbf24";
        ctx.fillRect(cmd.x1 - 2.5, cmd.y1 - 2.5, 5, 5);
      } else if (cmd.type === "C") {
        ctx.strokeStyle = "rgba(251, 191, 36, 0.5)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(lastX, lastY);
        ctx.lineTo(cmd.x1, cmd.y1);
        ctx.moveTo(cmd.x, cmd.y);
        ctx.lineTo(cmd.x2, cmd.y2);
        ctx.stroke();

        ctx.fillStyle = "#fbbf24";
        ctx.fillRect(cmd.x1 - 2.5, cmd.y1 - 2.5, 5, 5);
        ctx.fillRect(cmd.x2 - 2.5, cmd.y2 - 2.5, 5, 5);
      }
      if ("x" in cmd && "y" in cmd && cmd.x !== undefined && cmd.y !== undefined) {
        ctx.fillStyle = "#38bdf8";
        ctx.beginPath();
        ctx.arc(cmd.x, cmd.y, 3, 0, Math.PI * 2);
        ctx.fill();
        lastX = cmd.x;
        lastY = cmd.y;
      }
    }
  }

  const bbox = g.getBoundingBox();
  document.getElementById("g-name")!.textContent = g.name || "(unnamed)";
  document.getElementById("g-unicode")!.textContent =
    g.unicode !== undefined
      ? `U+${g.unicode.toString(16).toUpperCase().padStart(4, "0")} (${String.fromCodePoint(g.unicode)})`
      : "None";
  document.getElementById("g-index")!.textContent = String(g.index);
  document.getElementById("g-adv")!.textContent = String(g.advanceWidth ?? 0);
  document.getElementById("g-lsb")!.textContent = String(g.leftSideBearing ?? 0);
  document.getElementById("g-bbox")!.textContent = `${Math.round(bbox.x1)}, ${Math.round(bbox.y1)} → ${Math.round(bbox.x2)}, ${Math.round(bbox.y2)}`;
  document.getElementById("g-svg-path")!.textContent = path.toPathData(2) || "(empty path)";
}

function renderWaterfall() {
  if (!currentFont) return;
  const text = wfText.value || "Typography";
  const kerning = wfKern.checked;
  const letterSpacing = Number(wfTrack.value) / 1000;
  const sizes = [14, 18, 24, 32, 44, 60];
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  waterfallList.innerHTML = "";
  for (const sz of sizes) {
    const row = document.createElement("div");
    row.className = "waterfall-row";
    const lbl = document.createElement("div");
    lbl.className = "waterfall-size";
    lbl.textContent = `${sz}px`;

    const c = document.createElement("canvas");
    const h = Math.ceil(sz * 1.55);
    const w = 1100;
    c.width = w * dpr;
    c.height = h * dpr;
    c.style.height = `${h}px`;
    const ctx = c.getContext("2d")!;
    ctx.scale(dpr, dpr);

    const path = currentFont.getPath(text, 4, sz * 1.15, sz, { kerning, letterSpacing });
    path.fill = "#eef3fb";
    path.draw(ctx);

    row.append(lbl, c);
    waterfallList.appendChild(row);
  }
}

function renderMetricsAndNames() {
  if (!currentFont) return;
  const os2 = currentFont.tables.os2 as Record<string, unknown> | undefined;
  const head = currentFont.tables.head as Record<string, unknown> | undefined;
  const hhea = currentFont.tables.hhea as Record<string, unknown> | undefined;

  const metricRows: [string, unknown][] = [
    ["fileName", currentFileName],
    ["unitsPerEm", currentFont.unitsPerEm],
    ["numGlyphs", currentFont.numGlyphs],
    ["ascender", currentFont.ascender],
    ["descender", currentFont.descender],
    ["lineGap (hhea)", hhea?.lineGap ?? "-"],
    ["xHeight (OS/2)", os2?.sxHeight ?? "-"],
    ["capHeight (OS/2)", os2?.sCapHeight ?? "-"],
    ["weightClass (OS/2)", os2?.usWeightClass ?? "-"],
    ["widthClass (OS/2)", os2?.usWidthClass ?? "-"],
    ["typoAscender (OS/2)", os2?.sTypoAscender ?? "-"],
    ["typoDescender (OS/2)", os2?.sTypoDescender ?? "-"],
    ["fontRevision (head)", head?.fontRevision ?? "-"],
    ["outlinesFormat", currentFont.outlinesFormat],
  ];
  metricsTable.innerHTML = metricRows
    .map(([k, v]) => `<tr><td>${k}</td><td>${String(v)}</td></tr>`)
    .join("");

  const names = currentFont.names as unknown as Record<string, Record<string, string>>;
  const nameEntries = Object.entries(names)
    .map(([k, val]) => {
      const text = val?.en || Object.values(val || {})[0] || "";
      return [k, text] as const;
    })
    .filter(([, text]) => text.length > 0);
  namesTable.innerHTML = nameEntries
    .map(([k, v]) => `<tr><td>${k}</td><td>${v.replace(/</g, "&lt;")}</td></tr>`)
    .join("");
}

function renderTablesAndKerning() {
  if (!currentFont) return;

  // Kerning pair check
  const samplePairs = ["AV", "AW", "To", "Tr", "Ta", "Va", "We", "Yo", "LT", "PA", "FA", "ry"];
  kernGrid.innerHTML = samplePairs
    .map((pair) => {
      const g1 = currentFont!.charToGlyph(pair[0]);
      const g2 = currentFont!.charToGlyph(pair[1]);
      const kv = currentFont!.getKerningValue(g1, g2);
      return `<div class="kern-card"><div class="kern-pair">${pair}</div><div class="kern-val">${kv} u</div></div>`;
    })
    .join("");

  const updateCustomKern = () => {
    const txt = kernInput.value;
    if (txt.length >= 2 && currentFont) {
      const g1 = currentFont.charToGlyph(txt[0]);
      const g2 = currentFont.charToGlyph(txt[1]);
      const kv = currentFont.getKerningValue(g1, g2);
      kernResult.textContent = `Kerning("${txt[0]}", "${txt[1]}") = ${kv} font units`;
    } else {
      kernResult.textContent = "Enter 2 characters";
    }
  };
  updateCustomKern();
  kernInput.oninput = updateCustomKern;

  // SFNT table chips
  const tableNames = Object.keys(currentFont.tables).sort();
  if (!tableNames.includes(selectedTable) && tableNames.length > 0) {
    selectedTable = tableNames[0];
  }

  tableChips.innerHTML = "";
  for (const name of tableNames) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `table-chip${name === selectedTable ? " active" : ""}`;
    btn.textContent = name;
    btn.addEventListener("click", () => {
      selectedTable = name;
      renderTablesAndKerning();
    });
    tableChips.appendChild(btn);
  }

  const rawTable = (currentFont.tables as Record<string, unknown>)[selectedTable];
  const serialized = JSON.stringify(
    rawTable,
    (_k, v) => {
      if (Array.isArray(v) && v.length > 60) {
        return [...v.slice(0, 60), `... (${v.length - 60} more items)`];
      }
      return v;
    },
    2,
  );
  tableJson.textContent = serialized ? serialized.slice(0, 18000) : "(empty)";
}

function mountFont(font: opentype.Font, fileName: string) {
  currentFont = font;
  currentFileName = fileName;
  pageOffset = 0;
  const glyphA = font.charToGlyphIndex("A");
  selectedGlyphIdx = glyphA > 0 ? glyphA : Math.min(1, font.glyphs.length - 1);

  const family = font.names.fontFamily?.en || fileName;
  const sub = font.names.fontSubfamily?.en || "";
  fontPill.textContent = `${family}${sub ? " " + sub : ""} · ${font.numGlyphs} glyphs · UPM ${font.unitsPerEm}`;

  renderGlyphGrid();
  renderAnatomy();
  renderWaterfall();
  renderMetricsAndNames();
  renderTablesAndKerning();
}

async function loadSampleFont() {
  const res = await fetch("/fonts/Roboto-Regular.ttf");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = await res.arrayBuffer();
  const font = opentype.parse(buf);
  mountFont(font, "Roboto-Regular.ttf");
}

async function loadUserFont(file: File) {
  try {
    const buf = await file.arrayBuffer();
    const font = opentype.parse(buf);
    mountFont(font, file.name);
    showToast(`Loaded ${file.name}`);
  } catch (err) {
    showToast(`Could not parse font: ${err instanceof Error ? err.message : String(err)}`);
  }
}

// Event wiring
document.getElementById("btn-open")!.addEventListener("click", () => fontFileInput.click());
fontFileInput.addEventListener("change", () => {
  const f = fontFileInput.files?.[0];
  if (f) {
    void loadUserFont(f);
    fontFileInput.value = "";
  }
});
document.getElementById("btn-sample")!.addEventListener("click", () => {
  void loadSampleFont().then(() => showToast("Reloaded Roboto-Regular.ttf"));
});

document.querySelectorAll<HTMLButtonElement>(".nav-tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    const tab = btn.dataset.tab as TabId;
    document.querySelectorAll(".nav-tab").forEach((b) => b.classList.toggle("active", b === btn));
    document.querySelectorAll(".tab-view").forEach((v) => v.classList.toggle("active", v.id === `view-${tab}`));
    if (tab === "glyphs") renderAnatomy();
    if (tab === "waterfall") renderWaterfall();
  });
});

glyphSearch.addEventListener("input", () => {
  searchTerm = glyphSearch.value;
  pageOffset = 0;
  renderGlyphGrid();
});
document.getElementById("btn-prev")!.addEventListener("click", () => {
  if (pageOffset > 0) {
    pageOffset--;
    renderGlyphGrid();
  }
});
document.getElementById("btn-next")!.addEventListener("click", () => {
  const filtered = getFilteredIndices();
  if ((pageOffset + 1) * PAGE_SIZE < filtered.length) {
    pageOffset++;
    renderGlyphGrid();
  }
});

chkPoints.addEventListener("change", () => {
  showPoints = chkPoints.checked;
  renderAnatomy();
});
chkMetrics.addEventListener("change", () => {
  showMetrics = chkMetrics.checked;
  renderAnatomy();
});

document.getElementById("btn-copy-svg")!.addEventListener("click", async () => {
  const d = document.getElementById("g-svg-path")!.textContent || "";
  try {
    await navigator.clipboard.writeText(d);
    showToast("Copied SVG path data");
  } catch {
    showToast("Clipboard unavailable");
  }
});

document.getElementById("btn-dl-svg")!.addEventListener("click", () => {
  if (!currentFont) return;
  const g = currentFont.glyphs.get(selectedGlyphIdx);
  const path = g.getPath(20, 200, 180);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 260"><path d="${path.toPathData(2)}" fill="#0f172a"/></svg>`;
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `glyph-${g.name || g.index}.svg`;
  a.click();
  URL.revokeObjectURL(url);
  showToast(`Exported glyph-${g.name || g.index}.svg`);
});

wfText.addEventListener("input", renderWaterfall);
wfKern.addEventListener("change", renderWaterfall);
wfTrack.addEventListener("input", renderWaterfall);

window.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropOverlay.classList.add("active");
});
window.addEventListener("dragleave", (e) => {
  if (e.relatedTarget === null) dropOverlay.classList.remove("active");
});
window.addEventListener("drop", (e) => {
  e.preventDefault();
  dropOverlay.classList.remove("active");
  const f = e.dataTransfer?.files?.[0];
  if (f) void loadUserFont(f);
});
window.addEventListener("resize", () => renderAnatomy());

void loadSampleFont();
