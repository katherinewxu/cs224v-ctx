# Paper outline (ACL format, 8 pages + refs + appendix)

Working title: **Does Structured Context Management Help Long-Horizon Agents? A Controlled 100-Round Test**
Source of every number: `bio/RESULTS.md`. Figures: `notes/poster/make_figs_paper.py` (PDF, journal style).
TODO after the Dec 4 runs: seed 2 (both arms), hint seed 1, 64K no-files run.

## Abstract (~150 words)
Problem (agents compact context over long tasks) → setup (same model, prototype vs plain Codex, 100-round gene
screen, 16K window) → findings: (1) without files plain Codex wastes 811/1,167 experiments on repeats, prototype
~0; (2) with files allowed, hits do not differ detectably (+5%, p = 0.11, CI [-7, +26]) at 2x cost; (3) agents game
naive hypothesis graders, fixed in three steps; (4) both agents had the facts but reasoned worse than a two-line rule.

## 1 Introduction
- Long-horizon agents and compaction; harness-level memory designs vs model-chosen notes.
- Why a controlled test: same model, tools, task; only the harness differs; forgetting has a measurable cost.
- Contributions (4 bullets mirroring the abstract findings, plus the testbed/grader as an artifact).

## 2 Related work
Agent memory / context management (MemGPT-style paging, summarisation, scratchpads); long-horizon agent benchmarks;
LLM agents for experiment design (BioDiscoveryAgent [Roohani et al., ICLR 2025]); reward hacking / grader gaming.

## 3 Testbed
3.1 Task: IFNG CRISPR screen, 18,418 anonymized genes, ~920 hits; DepMap neighbour lookups [Tsherniak 2017].
3.2 Controls: one model turn per round (hashed round tokens), results shown once (no history tool), repeat cost,
    16K window, per-run secret gene permutation, isolation audit (+ /tmp quarantine from Dec 1).
3.3 Arms: prototype (structured external memory, Y. Jiang) vs plain Codex; file-writing allowed except the ablation.
3.4 Measures: hits, repeats, top-10 report probe, hypothesis score (3.5).
3.5 Hypothesis grader and its three fixes (fresh, found, dedup); offline strategy checks (Fig 4 / Table).

## 4 Results
4.1 Forgetting without files (Fig 1). Cumulative, not tied to single compactions (`compaction_confound.py`).
4.2 Hits and cost (Fig 2, Fig 3; table of 5 runs/arm). Power: ~34%; 17 runs/arm needed for +10 hits.
4.3 Why the cost: requests per round 18 vs 10 (memory writes, re-reads after compaction, own compaction calls).
4.4 Why no hit gain: same per-gene hit rate (6.5% vs 6.3%); lead = slots lost to repeats (~6 hits/run).
4.5 Why plain Codex sometimes repeats with files allowed (`notes/repeat_mechanism_nov.md`).
4.6 Hypothesis quality (Fig 6): both ~half of neighbour grouping; hint ablation lowers scores.
4.7 Diagnosis (Fig 5): wrong members were known non-hits; same data + simple rule = 1.5-2x score.

## 5 Discussion
Memory vs reasoning; when structured memory pays (agent doesn't keep its own record); cost trade-off;
graders for long-horizon agents must be tested against shortcut strategies.

## 6 Limitations
5 runs/arm (underpowered for small hit effects); one task, one model, one window size (64K pending); prototype
is a research release; instruction-only file ban in the ablation; hint ablation is one run per arm;
macOS sandbox is detection not prevention (audit + per-run permutation + /tmp quarantine).

## Appendix
Prompts (task text per condition), grader definitions, offline strategy code, audit procedure, per-run table.
