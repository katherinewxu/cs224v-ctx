# Progress update, week 5 (Nov 20-29)

**Project:** Context Management for Ultra-Long-Horizon Agents. Katherine Xu, Karen Vo; mentor Yucheng Jiang.
**Question:** on a 100-round task where forgetting is costly, does a harness with structured external
memory (Yucheng's prototype, `ours --harness codex`) beat plain Codex (`--harness codex-shipped`)?
Same model (gpt-6.1-terra), same tools, same task; only the harness differs.

**Testbed:** BioDiscoveryAgent IFNG CRISPR screen, 18,418 anonymized genes. 100 rounds x 32 genes, 16K
context window (compaction every 1-2 rounds), one model turn per round (hashed round token), results
shown once (no history tool), DepMap neighbour lookups, re-proposing a tested gene wastes a slot, every
trace audited for isolation. Details and all numbers: `bio/RESULTS.md`.

## What we did this week

### 1. Hypothesis grading: added a reasoning test (Nov 20-21)
Hits alone don't separate the arms well (a no-LLM heuristic gets about 221), so every 10 rounds the
agent now submits 5 "modules" (3-10 tested genes + predicted sign). Each is graded on held-out genes
(15% of genes, never testable) that appear most in its members' neighbour lists.

Three seeds per arm at 100x32:

| | hits | repeats | hypothesis score | tokens |
|---|---|---|---|---|
| prototype | 198* / 215 / 218 | 28 / 3 / 3 | 0.156 / 0.047 / 0.137 | 21-24M |
| plain Codex | 188 / 185 / 189 | 161 / 4 / 195 | 0.102 / 0.192 / 0.082 | 11-12M |

\* stopped at round 99 (usage limit).

### 2. The agents gamed the grader; we fixed it three times (Nov 21-22)
- **Frozen modules:** both agents resubmitted the same modules after about round 30. Fix (**fresh**): a
  module only scores if it contains a gene tested since the last checkpoint.
- **Missing held-out genes** capped scores. Fix (**found**): grade on the held-out genes actually found.
- **Copying:** in a 30x16 pilot with those fixes, plain Codex submitted one module 5 times (0.50 vs the
  prototype's 0.03). Fix (**dedup**): each held-out gene counts once per checkpoint.
- Checked every rule with offline no-LLM strategies (`bio/hypothesis_baselines.py`, 5 seeds). Under
  the final ("v3") rules: random 0.017, copying 0.019, freezing 0.006, grouping hits at random 0.067,
  grouping hits by shared neighbours 0.106. Each loophole now scores like random.
- Also fixed a nondeterminism bug in the offline baselines (set ordering) and corrected the docs.

### 3. Final-rules runs, seed 0 (Nov 23)
| v3 rules | hits | hypothesis | repeats | tokens | time |
|---|---|---|---|---|---|
| prototype | 194 | 0.048 | 2 | 23.8M | 216 min |
| plain Codex | 205 | 0.055 | 18 | 12.0M | 100 min |

**Seed 1 (Nov 28-29):** prototype 201 hits, 0.033, 0 repeats, 22.7M tokens, 203 min; plain Codex 211
hits, 0.033, 66 repeats, 12.7M tokens, 106 min. Isolation audit clean (6 flags, all false positives).

Both agents now submit distinct modules and rebuild them every checkpoint (no more gaming), but both
score about half of the simple neighbour-grouping strategy.

### 4. Diagnosis: memory or reasoning? (Nov 23, no model calls)
Checked every module member (8 runs; seed 1 added Nov 29) against the truth and against the agent's own files at the moment
it submitted (`ours/diagnose_modules.py`):
- **The agents had the facts.** In 9 of 10 runs, every wrong member's correct score was already in the
  agent's files.
- **They chose badly.** Most wrong members were newly tested genes the agent knew were not hits (55 of
  83 for the prototype, 90 of 132 for plain Codex).
- **Same data, simple rule, 1.5-2x the score:** neighbour grouping on exactly each agent's own data scores
  0.095 / 0.100 vs the agents' 0.048 / 0.055 (seed 0) and 0.048 / 0.055 vs 0.033 / 0.033 (seed 1).
- **After compaction** (`ours/compaction_analysis.py`), the prototype re-read its memory files after 666
  of 668 compactions (median 2 tool calls later); plain Codex after 68-98%.

### 5. Robustness checks (Nov 25, no model calls)
- **Repeats are not caused by individual compactions.** The raw pattern (more repeats in rounds with a
  compaction) mostly disappears when comparing rounds from the same stage of the run; no run is
  significant (best p = 0.08). Repeats build up steadily instead (e.g. 0, 0, 7, 50, ..., 365 per 10
  rounds): forgetting is cumulative. (`ours/compaction_confound.py`)
- **No clear hit advantage.** Over 4 runs per arm: 206 vs 192 mean hits (+8%, p = 0.07). With seed 1
  (5 runs per arm): 205 vs 196 (+5%), permutation p = 0.11 one-sided, at 1.9x tokens and 2.1x wall time.

### 6. Strategy-hint ablation (Nov 28)
Told both agents the neighbour-grouping strategy in their instructions (one run each):
- They followed it exactly: 100% of module members were right-sign hits (before: 44-60%).
- But scores **halved** (0.048 → 0.025 prototype, 0.055 → 0.028 plain Codex). Tightly grouped modules
  reached fewer distinct held-out genes, so more modules fell below the 3 needed to score.
- Reading: choosing members isn't the hard part; reasoning about which held-out genes the neighbour
  lists reach is, and neither agent did it, with or without the hint. Single runs, noisy.

### 7. Poster and infrastructure
- Poster draft: 48x36 in `notes/poster/poster.pptx`, generated by `notes/poster/build_poster.js`
  (numbers in one block at the top), with figures from `notes/poster/make_figs.py`.
- Scripts: `ours/run_v3_s12.sh` (takes `SEEDS`), `ours/run_hint_s0.sh`, `ours/run_final.sh`; run
  instructions for Karen in `notes/karen_v3_runs.md`.

## Current findings (for the poster and paper)
1. **Firm:** without files, plain Codex forgets what it tested (811 and 1,167 wasted proposals in two
   seeds); the prototype stays exact in every run.
2. **Firm:** long-horizon agents game naive graders within one pilot (freezing, copying); offline
   strategies are cheap checks.
3. **Supported:** the bottleneck has moved from memory to reasoning: both agents had the facts but
   group genes worse than a two-line rule, and stating the rule doesn't fix it.
4. **Firm on cost, no effect on hits:** the prototype costs about 2x tokens and time; hits are not
   clearly different (+5%, p = 0.11 over 5 runs per arm).

## In progress / next
- **Seed 1 of the final-rules runs:** done Nov 28 night; added above and to the poster.
- **Seed 2:** Karen, on their account if they have quota (`SEEDS=2 nohup ours/run_v3_s12.sh ...`), else
  after the Dec 4 reset for the paper.
- **Poster session Wed Dec 2:** fill in seed 1, finalize, print; 60-second talk.
- **Paper (finals week, ACL format):** abstract, intro, related work, method, experiments, lessons.
- **Optional:** context-window sweep (64K/128K, no files) to test whether forgetting tracks compaction
  pressure; README demo path.
