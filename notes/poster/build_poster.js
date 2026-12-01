// Builds poster.pptx: 36 x 24 in landscape in the style of the Stanford course poster template
// (cardinal title bar with the seal, grey section bars). Figures come from make_figs_paper.py:
//   <python with matplotlib> -I notes/poster/make_figs_paper.py      (from the repo root)
//   NODE_PATH=<dir with pptxgenjs> node notes/poster/build_poster.js
// Prints at 36 x 24, or scaled to the course's recommended 30 x 20 (same aspect ratio).
const pptxgen = require("pptxgenjs");
const path = require("path");

const W = 36, H = 24, M = 0.35, GAP = 0.35, BAR_H = 3.4;
const COLW = (W - 2 * M - 2 * GAP) / 3;
const COLX = [M, M + COLW + GAP, M + 2 * (COLW + GAP)];
const TOP = BAR_H + 0.35, BOTTOM = H - 0.85;
const CARDINAL = "8C1515", GREY = "808080", INK = "000000", MUTED = "4D4D4D";
const SERIF = "Times New Roman", SANS = "Arial";
const BODY_PT = 22, CAP_PT = 18, HEAD_PT = 34;
const FIG = path.join(__dirname, "figs/paper");
const DPI = 600;

const pres = new pptxgen();
pres.defineLayout({ name: "POSTER36x24", width: W, height: H });
pres.layout = "POSTER36x24";
pres.title = "Does Structured Context Management Help Long-Horizon Agents?";
pres.author = "Katherine Xu, Karen Vo";
const s = pres.addSlide();
s.background = { color: "FFFFFF" };

// ---------------------------------------------------------------- title bar (template layout)
s.addShape(pres.shapes.RECTANGLE, { x: 0, y: 0, w: W, h: BAR_H, fill: { color: CARDINAL }, line: { color: CARDINAL } });
s.addShape(pres.shapes.OVAL, { x: 0.3, y: 0.3, w: 2.8, h: 2.8, fill: { color: "FFFFFF" }, line: { color: "FFFFFF" } });
s.addImage({ path: path.join(__dirname, "figs/png/stanford_seal.png"), x: 0.3, y: 0.3, w: 2.8, h: 2.8, altText: "Stanford University seal" });
s.addText("Does Structured Context Management Help Long-Horizon Agents?", {
  x: 3.4, y: 0.55, w: W - 6.8, h: 1.25, fontFace: SERIF, fontSize: 60, bold: true, color: "FFFFFF", align: "center", valign: "middle", margin: 0, isTextBox: true });
s.addText([
  { text: "Katherine Xu, Karen Vo", options: { breakLine: true } },
  { text: "Mentors: Yu He, Yucheng Jiang  ·  CS 224V, Stanford University", options: { fontSize: 32 } },
], { x: 3.4, y: 1.85, w: W - 6.8, h: 1.35, fontFace: SERIF, fontSize: 38, color: "FFFFFF", align: "center", valign: "top", margin: 0, isTextBox: true });

// ---------------------------------------------------------------- helpers
const cursor = [TOP, TOP, TOP];
function textH(paras, pt, w, cwf = 0.46) {
  const lineH = (pt * 1.18) / 72, cw = (pt * cwf) / 72;
  let lines = 0;
  for (const p of paras) lines += Math.max(1, Math.ceil((p.length * cw) / (w - 0.35)));
  return lines * lineH + paras.length * (pt * 0.3) / 72 + 0.1;
}
function section(c, title) {
  const y = cursor[c];
  s.addText(title, { x: COLX[c], y, w: COLW, h: 0.72, fill: { color: GREY }, fontFace: SERIF, fontSize: HEAD_PT, bold: true,
    color: "FFFFFF", align: "center", valign: "middle", margin: 0, isTextBox: true });
  cursor[c] = y + 0.95;
}
function bullets(c, items, after = 0.3) {
  const w = COLW - 0.2, h = textH(items, BODY_PT, w - 0.4);
  s.addText(items.map((t, i) => ({ text: t, options: Object.assign({ bullet: { indent: 22 }, paraSpaceAfter: 6 },
    i < items.length - 1 ? { breakLine: true } : {}) })),
    { x: COLX[c] + 0.1, y: cursor[c], w, h, fontFace: SANS, fontSize: BODY_PT, color: INK, valign: "top", margin: 0, isTextBox: true });
  cursor[c] += h + after;
}
// figures keep one physical scale so their text sizes match; scale 1.6 = 9 pt figure text -> 14 pt on the poster
function figSize(px, scale) { return { w: px[0] / DPI * scale, h: px[1] / DPI * scale }; }
const PX = {
  fig1_repeats: [2249, 1451], fig2_hits: [3073, 1329], fig3_cost: [2202, 1785],
  fig4_grading: [2085, 1576], fig5_diagnosis: [2504, 1553], fig6_scores: [2334, 1399],
};
function caption(c, num, text) {
  const h = textH([`Figure ${num}. ` + text], CAP_PT, COLW - 0.2);
  s.addText([{ text: `Figure ${num}. `, options: { bold: true } }, { text }],
    { x: COLX[c] + 0.1, y: cursor[c], w: COLW - 0.2, h, fontFace: SANS, fontSize: CAP_PT, color: MUTED, valign: "top", margin: 0, isTextBox: true });
  cursor[c] += h + 0.35;
}
function figure(c, name, num, cap, scale = 1.6) {
  const { w, h } = figSize(PX[name], scale);
  s.addImage({ path: path.join(FIG, name + ".png"), x: COLX[c] + (COLW - w) / 2, y: cursor[c], w, h, altText: cap });
  cursor[c] += h + 0.12;
  caption(c, num, cap);
}
function figurePair(c, a, b, num, cap, scale) {
  const A = figSize(PX[a], scale), B = figSize(PX[b], scale), gap = (COLW - A.w - B.w) / 3, hh = Math.max(A.h, B.h);
  s.addImage({ path: path.join(FIG, a + ".png"), x: COLX[c] + gap, y: cursor[c] + (hh - A.h), w: A.w, h: A.h, altText: cap });
  s.addImage({ path: path.join(FIG, b + ".png"), x: COLX[c] + 2 * gap + A.w, y: cursor[c] + (hh - B.h), w: B.w, h: B.h, altText: cap });
  cursor[c] += hh + 0.12;
  caption(c, num, cap);
}

// ---------------------------------------------------------------- column 1: introduction, setup, forgetting
section(0, "Introduction");
bullets(0, [
  "Agents that work over many steps exceed their context window and must compact it, which can discard information they still need.",
  "We compare a harness that keeps structured external memory (the prototype, by Y. Jiang) with plain Codex, which keeps whatever notes it chooses to write. Both use the same model, tools and task.",
  "Does structured memory improve long-horizon performance, and at what cost?",
], 0.45);

section(0, "Experimental Setup");
bullets(0, [
  "Task: a closed-loop CRISPR screen for regulators of IFNG [1], with 18,418 anonymized genes of which about 920 are hits.",
  "In each of 100 rounds the agent looks up DepMap co-essentiality neighbours [2] of up to 4 genes, proposes 32 untested genes and sees their scores once.",
  "The 16K-token context window forces a compaction every 1-2 rounds. Past results cannot be queried again, and re-proposing a tested gene (a repeat) wastes the slot.",
  "Every 10 rounds the agent also submits 5 hypotheses: modules of 3-10 tested genes with a predicted sign. A module scores the fraction of the 8 held-out genes most common in its members' neighbour lists that are hits with that sign.",
  "One model turn per round, enforced by a per-round random token. Agents cannot reach the evaluator or data, and all traces are audited. Both arms may write files except in the ablation of Figure 1.",
], 0.45);
figure(0, "fig1_repeats", 1, "Cumulative repeated proposals. Told not to write files, plain Codex re-proposed 811 and 1,167 tested genes. With files allowed it repeated 4-195 genes per run; the prototype repeated 0-28.", 2.2);

// ---------------------------------------------------------------- column 2: hits and cost
section(1, "Results: Hits and Cost");
figure(1, "fig2_hits", 2, "Hits over 100 rounds, five runs per arm. (a) Mean and range. (b) Final hits per run; bars show means. The difference (205 vs. 196, +5%) is not significant (permutation test, one-sided p = 0.11).", 2.05);
bullets(1, [
  "Per gene tested, both arms find hits at the same rate (6.5% vs. 6.3%). The prototype's small lead comes from the slots plain Codex lost to repeats, about 6 hits per run.",
  "The prototype used 1.9 times the input tokens (22.9M vs. 11.8M per run) and 2.1 times the wall-clock time.",
], 0.4);
figure(1, "fig3_cost", 3, "Model requests per round by purpose (final-grader runs, seeds 0 and 1). The prototype records each result and lookup in its memory files in a separate request and re-reads the files after each compaction. Plain Codex compacts server-side (not counted) and saves raw tool output in the request that ends each round.", 2.0);

// ---------------------------------------------------------------- column 3: hypotheses, analysis, conclusions
section(2, "Results: Hypothesis Quality");
figurePair(2, "fig4_grading", "fig6_scores", 4, "Left: offline strategies (no LLM, 5 seeds) under three grader versions. The agents froze their modules, fixed in v2 by requiring a newly tested gene, and copied one module five times, fixed in v3 by counting each held-out gene once. Right: agent scores under v3. Stating the neighbour-grouping strategy in the instructions lowered scores (one run per arm).", 1.45);

section(2, "Analysis");
figure(2, "fig5_diagnosis", 5, "Composition of submitted modules. In every run shown, the score of each incorrect member was already in the agent's files when it submitted.", 1.65);
bullets(2, [
  "Most incorrect members were newly tested genes the agent already knew were not hits.",
  "Neighbour grouping applied to each agent's own data scores 1.5-2 times higher (0.048-0.100 vs. 0.033-0.055), so the limiting factor is how the agents combine information they already have.",
], 0.45);

section(2, "Conclusions");
bullets(2, [
  "Structured memory prevented repeated experiments when the agent did not keep its own record.",
  "It did not increase hits or hypothesis quality, and cost about twice as much.",
  "Graders for long-horizon agents should be tested against simple shortcut strategies before use.",
], 0.2);

// ---------------------------------------------------------------- references
s.addText("[1] Y. Roohani et al. BioDiscoveryAgent: An AI agent for designing genetic perturbation experiments. ICLR, 2025.   [2] A. Tsherniak et al. Defining a cancer dependency map. Cell, 2017.   Both arms use gpt-6.1-terra.",
  { x: M, y: H - 0.7, w: W - 2 * M, h: 0.45, fontFace: SANS, fontSize: 16, color: MUTED, margin: 0, isTextBox: true });

for (let c = 0; c < 3; c++) if (cursor[c] > BOTTOM + 0.01) console.error(`column ${c} overflows: ends at ${cursor[c].toFixed(2)} in (limit ${BOTTOM})`);
console.log("column ends:", cursor.map(v => v.toFixed(2)).join(", "), "limit", BOTTOM);
pres.writeFile({ fileName: path.join(__dirname, "poster.pptx") }).then(f => console.log("wrote", f));
