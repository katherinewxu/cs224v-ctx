// Builds poster.pptx: 30 x 20 in landscape (CS 224N/224V poster guidelines), from figs/png and the numbers below.
//   cd notes/poster && for f in figs/*.svg; do rsvg-convert -z 4 -o figs/png/$(basename $f .svg).png $f; done
//   NODE_PATH=<dir with pptxgenjs> node build_poster.js
// Layout is written in design units on a 45 x 30 canvas; every position, size and font is scaled by K = 2/3
// on output, so the file is a true 30 x 20 in slide (body text ~19 pt). Update DATA when new runs land.
const pptxgen = require("pptxgenjs");
const path = require("path");

// ---------------------------------------------------------------- data
const DATA = {
  v3: [ // final grading rules, 100x32
    ["Prototype", "194 / 201", "0.048 / 0.033", "2 / 0", "23.8 / 22.7M"],
    ["Plain Codex", "205 / 211", "0.055 / 0.033", "18 / 66", "12.0 / 12.7M"],
  ],
  v3Note: "Seeds 0 / 1. + hint: strategy stated in the instructions. Offline: neighbour grouping / random hit groups / random genes.",
  hint: [["Prototype + hint", "227", "0.025", "25", "23.8M"], ["Plain Codex + hint", "189", "0.028", "92", "10.3M"]],
  hits: [
    ["Prototype", "198* / 215 / 218 / 194 / 201", "205", "28 / 3 / 3 / 2 / 0", "22.9M", "3.5 h"],
    ["Plain Codex", "188 / 185 / 189 / 205 / 211", "196", "161 / 4 / 195 / 18 / 66", "11.8M", "1.6 h"],
  ],
};

// ---------------------------------------------------------------- style (design units)
const K = 2 / 3;                       // design units -> inches on the 30 x 20 output
const W = 45, H = 30, M = 0.9, GAP = 0.8;
const COLW = (W - 2 * M - 2 * GAP) / 3;
const COLX = [M, M + COLW + GAP, M + 2 * (COLW + GAP)];
const TOP = 4.1, BOTTOM = H - 1.25;
const INK = "1F2328", MUTED = "5B6168", BLUE = "2A78D6", KEY = "1B5EA8", ORANGE = "EB6834", TINT = "EEF3FA", RULE = "D5D9DE";
const HEAD = "Cambria", BODY = "Calibri";
const BODY_PT = 28, SMALL_PT = 22, H_PT = 44;

const pres = new pptxgen();
pres.defineLayout({ name: "POSTER", width: W * K, height: H * K });
pres.layout = "POSTER";
pres.title = "Does Structured Context Management Help Long-Horizon Agents?";
pres.author = "Katherine Xu, Karen Vo";
pres.theme = { headFontFace: HEAD, bodyFontFace: BODY };
const slide = pres.addSlide();
slide.background = { color: "FFFFFF" };

// scale design-unit options to output inches / points
function sc(o) {
  o = Object.assign({}, o);
  for (const k of ["x", "y", "w", "h", "rowH", "rectRadius"]) if (typeof o[k] === "number") o[k] *= K;
  for (const k of ["fontSize", "paraSpaceAfter"]) if (typeof o[k] === "number") o[k] *= K;
  if (Array.isArray(o.colW)) o.colW = o.colW.map(v => v * K);
  if (typeof o.margin === "number") o.margin *= K;
  if (Array.isArray(o.margin)) o.margin = o.margin.map(v => v * K);
  if (o.line && typeof o.line.width === "number") o.line = Object.assign({}, o.line, { width: o.line.width * K });
  if (o.border && typeof o.border.pt === "number") o.border = Object.assign({}, o.border, { pt: o.border.pt * K });
  return o;
}
const runs = t => (Array.isArray(t) ? t.map(r => ({ text: r.text, options: sc(r.options || {}) })) : t);
const s = {
  addText: (t, o) => slide.addText(runs(t), sc(o)),
  addImage: o => slide.addImage(sc(o)),
  addShape: (type, o) => slide.addShape(type, sc(o)),
  addTable: (rows, o) => slide.addTable(rows, sc(o)),
};

// rough text height in design units: Calibri averages ~0.43 em per character
function textH(paras, pt, w) {
  const lineH = (pt * 1.2) / 72, cw = (pt * 0.43) / 72;
  let lines = 0;
  for (const p of paras) lines += Math.max(1, Math.ceil((p.length * cw) / (w - 0.3)));
  return lines * lineH + paras.length * (pt * 0.35) / 72 + 0.15;
}

const cursor = [TOP, TOP, TOP];
function header(c, num, title) {
  const y = cursor[c];
  s.addText([
    { text: num ? num + "  " : "", options: { color: BLUE } },
    { text: title, options: { color: INK } },
  ], { x: COLX[c], y, w: COLW, h: 0.95, fontFace: HEAD, fontSize: H_PT, bold: true, margin: 0, valign: "bottom", isTextBox: true });
  s.addShape(pres.shapes.LINE, { x: COLX[c], y: y + 1.05, w: COLW, h: 0, line: { color: RULE, width: 2 } });
  cursor[c] = y + 1.3;
}
// items: strings or arrays of runs ({text, b}); bold runs are coloured to mark key findings
function bullets(c, items, opts = {}) {
  const pt = opts.pt || BODY_PT;
  const plain = items.map(it => (Array.isArray(it) ? it.map(r => r.text).join("") : it));
  const h = textH(plain, pt, COLW - 0.5);
  const out = [];
  items.forEach((it, i) => {
    const parts = Array.isArray(it) ? it : [{ text: it }];
    parts.forEach((r, j) => out.push({
      text: r.text,
      options: Object.assign({ bold: !!r.b, color: r.color || (r.b ? KEY : INK) },
        j === 0 && opts.bullet === true ? { bullet: { indent: 18 } } : {},
        j === parts.length - 1 && i < items.length - 1 ? { breakLine: true } : {},
        { paraSpaceAfter: 8 }),
    }));
  });
  s.addText(out, { x: COLX[c], y: cursor[c], w: COLW, h, fontFace: BODY, fontSize: pt, valign: "top", margin: [2, 0, 0, 0], isTextBox: true });
  cursor[c] += h + (opts.after ?? 0.35);
}
function note(c, text) { bullets(c, [[{ text, color: MUTED }]], { pt: SMALL_PT, bullet: false, after: 0.45 }); }
function figure(c, file, pxW, pxH, alt, scale = 1) {
  const w = COLW * scale, h = w * pxH / pxW;
  s.addImage({ path: path.join(__dirname, "figs/png", file), x: COLX[c] + (COLW - w) / 2, y: cursor[c], w, h, altText: alt });
  cursor[c] += h + 0.3;
}
function table(c, head, rows, colW, nt) {
  const opt = { fontFace: BODY, fontSize: SMALL_PT + 1, color: INK, valign: "middle", margin: [3, 5, 3, 5] };
  const hdr = head.map(t => ({ text: t, options: { bold: true, fill: { color: TINT } } }));
  const body = rows.map(r => r.map((t, i) => ({ text: t, options: { bold: i === 0 } })));
  const rowH = 0.55;
  const k = COLW / colW.reduce((a, b) => a + b, 0); colW = colW.map(v => v * k);
  s.addTable([hdr, ...body], Object.assign({ x: COLX[c], y: cursor[c], w: COLW, colW, rowH,
    border: { type: "solid", color: RULE, pt: 1 } }, opt));
  cursor[c] += rowH * (rows.length + 1) + 0.3;
  if (nt) note(c, nt);
}

// ---------------------------------------------------------------- title
s.addText("Does Structured Context Management Help Long-Horizon Agents?", {
  x: M, y: 0.55, w: W - 2 * M, h: 1.35, fontFace: HEAD, fontSize: 80, bold: true, color: INK, margin: 0, isTextBox: true });
s.addText([
  { text: "A 100-round gene-screen test of a structured-memory harness vs plain Codex", options: { color: MUTED, breakLine: true } },
  { text: "Katherine Xu, Karen Vo  ·  Mentors: Yu He, Yucheng Jiang  ·  CS 224V, Stanford, Fall 2026", options: { color: INK, bold: true } },
], { x: M, y: 2.0, w: W - 2 * M, h: 1.5, fontFace: BODY, fontSize: 34, margin: 0, valign: "top", isTextBox: true });

// ---------------------------------------------------------------- left: problem, setup, finding 1
header(0, "1", "Problem");
bullets(0, [
  "Long-horizon agents outgrow their context window and must compact it, losing detail.",
  [{ text: "Question: " , b: true }, { text: "does a harness with structured external memory (the prototype) beat plain Codex, which keeps whatever notes it chooses?" }],
  [{ text: "Fair test: ", b: true }, { text: "same model, tools and task; only the harness differs. Both may write files, except in the section 3 ablation." }],
], { after: 0.5 });

header(0, "2", "Setup: a closed-loop CRISPR screen");
{
  const steps = ["Look up DepMap neighbours of up to 4 genes", "Propose 32 untested genes", "See their scores once", "Context compacts (16K window)"];
  const n = steps.length, aw = 0.4, bw = (COLW - (n - 1) * aw) / n, bh = 1.8, y = cursor[0];
  steps.forEach((t, i) => {
    const x = COLX[0] + i * (bw + aw);
    s.addText(t, { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.15, x, y, w: bw, h: bh,
      fill: { color: i === 3 ? "FDEEE7" : TINT }, line: { color: i === 3 ? ORANGE : BLUE, width: 2 },
      fontFace: BODY, fontSize: 21, color: INK, align: "center", valign: "middle", margin: 5, objectName: "step" + (i + 1) });
    if (i < n - 1) s.addShape(pres.shapes.LINE, { x: x + bw + 0.05, y: y + bh / 2, w: aw - 0.1, h: 0,
      line: { color: MUTED, width: 2.5, endArrowType: "triangle" } });
  });
  s.addText("× 100 rounds, one model turn per round", { x: COLX[0], y: y + bh + 0.08, w: COLW, h: 0.45,
    fontFace: BODY, fontSize: SMALL_PT, italic: true, color: MUTED, align: "center", margin: 0, isTextBox: true });
  cursor[0] = y + bh + 0.7;
}
bullets(0, [
  [{ text: "Task: ", b: true }, { text: "find hits among 18,418 anonymized genes (IFNG screen [1], ~920 hits)." }],
  [{ text: "Forgetting is costly: ", b: true }, { text: "each result is shown once; re-proposing a tested gene wastes a slot." }],
  [{ text: "Sealed: ", b: true }, { text: "a fresh random code opens each round, so no scripting ahead; no access to evaluator, data or seed; every trace audited." }],
  [{ text: "Hits: ", b: true }, { text: "proposed genes that are real hits. " }, { text: "Repeats: ", b: true }, { text: "proposals of already-tested genes." }],
], { after: 0.5 });

header(0, "3", "Without files, plain Codex forgets");
figure(0, "repeats_100x32.png", 800, 470, "Repeated proposals per round for plain Codex without files vs the prototype", 0.8);
bullets(0, [
  [{ text: "Ablation: ", b: true }, { text: "told not to write files, plain Codex re-proposed " }, { text: "811 and 1,167", b: true }, { text: " tested genes, yet still named its top 10 at every probe." }],
  [{ text: "The prototype stayed exact ", b: true }, { text: "in every run (0-28 repeats)." }],
  [{ text: "Forgetting is cumulative: ", b: true }, { text: "repeats build up over the run, not at compactions." }],
]);

// ---------------------------------------------------------------- middle: hits + cost, grading
header(1, "4", "Similar hits, at twice the cost");
figure(1, "hits_100x32.png", 800, 470, "Cumulative hits over 100 rounds, 5 runs per arm", 0.78);
bullets(1, [
  [{ text: "Mean 205 vs 196 hits (+5%), p = 0.11: ", b: true }, { text: "ranges overlap, at 22.9M vs 11.8M tokens and 3.5 h vs 1.6 h per run (both may write files)." }],
  [{ text: "Same picking skill: ", b: true }, { text: "per gene tested, 6.5% vs 6.3% are hits; the edge is only slots not wasted on repeats." }],
  [{ text: "Why 2x cost: ", b: true }, { text: "16 vs 10 model turns per round, mostly updating and re-reading its memory files." }],
], { after: 0.5 });

header(1, "5", "Grading hypotheses: agents found shortcuts");
bullets(1, [
  [{ text: "Why: ", b: true }, { text: "hits are easy (a no-LLM rule gets 221), so every 10 rounds the agent groups tested genes into 5 modules (3-10 genes + a sign)." }],
  [{ text: "Score: ", b: true }, { text: "each module points to the 8 held-out genes most common in its members' neighbour lists; score = share of these 40 that are hits with that sign." }],
], { after: 0.25 });
figure(1, "grading_rules.png", 780, 470, "Offline no-LLM strategies scored under each grader version", 0.68);
bullets(1, [
  [{ text: "Froze modules → v2: ", b: true }, { text: "a module needs a newly tested gene." }],
  [{ text: "Copied one module 5x (0.50) → v3: ", b: true }, { text: "each held-out gene counts once." }],
  [{ text: "v3 (final): ", b: true }, { text: "copying ≈ random (0.019 vs 0.017); neighbour grouping 0.106." }],
]);

// ---------------------------------------------------------------- right: results, analysis, conclusions
header(2, "6", "Results under the final rules");
table(2, ["v3 grading", "hits", "hypothesis", "repeats", "tokens"],
  DATA.v3.concat(DATA.hint || []).concat([["Offline rules", "–", "0.106 / 0.067 / 0.017", "–", "0"]]),
  [3.9, 1.8, 3.3, 1.6, 2.6], DATA.v3Note);

header(2, "7", "Low scores: reasoning, not memory");
figure(2, "diagnosis_modules.png", 760, 330, "Module members by outcome and whether the agent's files held the correct score", 0.74);
bullets(2, [
  [{ text: "They had the facts: ", b: true }, { text: "in 9 of 10 runs, every bad member (not a hit with the module's sign) was already scored in the agent's files." }],
  [{ text: "They chose badly: ", b: true }, { text: "mostly new genes known not to be hits; a simple rule on the same data scores 1.5-2x higher." }],
], { after: 0.45 });

header(2, "8", "Telling them the rule doesn't help");
bullets(2, [
  [{ text: "Followed it exactly: ", b: true }, { text: "every member a right-sign hit (before: 44-60%)." }],
  [{ text: "Scores fell ", b: true }, { text: "to 0.025 / 0.028: tight modules reached too few held-out genes (one run each)." }],
], { after: 0.5 });

header(2, "", "Conclusions");
{
  const tk = [
    ["Memory helps when the agent won't keep its own record: ", "the prototype stayed exact; plain Codex depended on choosing to keep files."],
    ["No clear gain in hits, at 2x cost: ", "the extra turns go to memory upkeep."],
    ["The bottleneck is reasoning, not memory: ", "neither agent used its facts as well as a two-line rule."],
    ["Grade long-horizon agents adversarially: ", "both found shortcuts within one pilot."],
  ];
  const y = cursor[2], h = textH(tk.map(([a, b]) => a + b), BODY_PT, COLW - 0.8) + 0.5;
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: COLX[2], y, w: COLW, h, rectRadius: 0.2, fill: { color: TINT }, line: { color: TINT }, objectName: "conclusions-card" });
  const out = [];
  tk.forEach(([a, b], i) => {
    out.push({ text: a, options: { bold: true, color: KEY } });
    out.push({ text: b, options: Object.assign({ color: INK, paraSpaceAfter: 8 }, i < tk.length - 1 ? { breakLine: true } : {}) });
  });
  s.addText(out, { x: COLX[2] + 0.4, y: y + 0.25, w: COLW - 0.8, h: h - 0.5, fontFace: BODY, fontSize: BODY_PT, valign: "top", margin: 0, isTextBox: true });
  cursor[2] = y + h;
}

// ---------------------------------------------------------------- references / footer
s.addText("References: [1] Roohani et al., BioDiscoveryAgent: An AI Agent for Designing Genetic Perturbation Experiments (2024).  [2] DepMap, Broad Institute.  Model: gpt-6.1-terra for both arms. Prototype: research harness by Yucheng Jiang.",
  { x: M, y: H - 1.05, w: W - 2 * M, h: 0.6, fontFace: BODY, fontSize: 20, color: MUTED, margin: 0, isTextBox: true });

for (let c = 0; c < 3; c++) if (cursor[c] > BOTTOM + 0.01) console.error(`column ${c} overflows: ends at ${cursor[c].toFixed(2)} (limit ${BOTTOM})`);
console.log("column ends:", cursor.map(v => v.toFixed(2)).join(", "), "limit", BOTTOM, "| output", (W * K).toFixed(0) + "x" + (H * K).toFixed(0), "in");
pres.writeFile({ fileName: path.join(__dirname, "poster.pptx") }).then(f => console.log("wrote", f));
