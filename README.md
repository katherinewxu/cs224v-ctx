# Does structured context management help long-horizon agents?

CS 224V final project, Katherine Xu and Karen Vo.

An agent runs a simulated CRISPR screen for 100 rounds with a 16K-token context window, so its history is compacted
every round or two. Proposing a gene it already tested is a *repeat*, which shows exactly what it forgot. We compare two
harnesses around the same model: a research prototype with structured external memory, and plain Codex.

**Paper:** [notes/paper/main.pdf](notes/paper/main.pdf) (source `notes/paper/main.tex`, ACL style; build with
`cd notes/paper && tectonic main.tex`). Run-by-run numbers are logged in [bio/RESULTS.md](bio/RESULTS.md).

## Demo (free, about a minute to set up)

Needs Python 3.10 or newer. No API key, model calls or prototype access.

```
python3 -m venv bio/.venv
bio/.venv/bin/pip install -r bio/requirements.txt
bio/.venv/bin/python demo.py
```

It starts the real evaluator and plays 40 rounds with the same scripted agent under two memories: one keeps every
result, the other only the last 3 rounds. The table shows hits found and slots wasted on repeats. With the defaults you
should see:

| after 40 rounds | hits | repeats |
| --- | --- | --- |
| full record | 134 | 0 |
| last 3 rounds only | 30 | 430 |

The scripted agent illustrates the task and the metrics. The paper's results come from language-model agents.
Options: `--rounds`, `--batch`, `--window`, `--seed`, `--features depmap` (see below).

To play a round by hand, start the evaluator in one terminal and use the client in another:

```
bio/.venv/bin/python -I bio/evaluator.py --rounds 5 --batch 4 --anonymize --history none --repeat-cost \
  --port 8971 --out /tmp/bda_demo
export EVAL_URL=http://127.0.0.1:8971
python3 bio/eval_client.py lookup G00012
python3 bio/eval_client.py propose G00012,G00345,G01000,G02000
python3 bio/eval_client.py end_round
```

`--out` must be a new folder each time.

## DepMap features

The paper's runs use neighbours computed from DepMap. Download https://figshare.com/ndownloader/files/49843176 (about
300 MB) and save it as `data/depmap/achilles.csv`. The demo's default, `--features screens`, needs no download but uses
related screens, which leak information about the answer, so don't compare its hit counts with the paper's.

```
bio/.venv/bin/python demo.py --rounds 100 --features depmap
```

## Reproducing the paper

| Result | Command | Needs |
| --- | --- | --- |
| No-LLM reference hits | `bio/.venv/bin/python -I bio/baselines.py --policies random nbr --rounds 100 --batch 32 --seeds 0 1 2 3 4 --anonymize --features depmap --out /tmp/baselines.json` | DepMap |
| Scripted strategies vs. grader v3 | `bio/.venv/bin/python -I bio/hypothesis_baselines.py --rounds 100 --batch 32 --fresh --denom found --dedup` | DepMap |
| One agent run | `ours/run_bda.sh` (below) | prototype release, Codex plan |
| Hit statistics | `bio/.venv/bin/python -I ours/power_hits.py` | our run outputs |
| Why plain Codex repeats | `python3 -I ours/repeat_mechanism.py RUN ...` | our run outputs |
| Missing facts or poor use | `bio/.venv/bin/python -I ours/diagnose_modules.py RUN ...` | our run outputs, DepMap |

Run outputs (`ours/runs/`, `ours/evals/`) are not in this repository because they contain material from the prototype
release, which is not for redistribution. All numbers and how they were obtained are in [bio/RESULTS.md](bio/RESULTS.md).

### Agent runs

Apple-silicon Mac only. Needs access to the prototype's release repository and a ChatGPT plan with Codex. Both arms run
through the same launcher. Setup is in [notes/README_run_kit_nov.md](notes/README_run_kit_nov.md), under
"Running the prototype". A main run takes about 3.5 hours for the prototype and 1.7 hours for plain Codex:

```
HISTORY=none ours/run_bda.sh NAME codex         16000 100 32 21600   # prototype
HISTORY=none ours/run_bda.sh NAME codex-shipped 16000 100 32 21600   # plain Codex
```

The exact settings of the main runs (DepMap features, recall probe, hypotheses, grader version, repeat cost) are the
environment variables set in `ours/run_v3_s0.sh`; use that script to reproduce a pair. `ours/run_list.sh` runs several
in order, watches the weekly quota and retries network and capacity failures.

## Layout

| Path | What |
| --- | --- |
| `demo.py` | The demo above |
| `bio/env.py` | Screen environment, gene anonymization, neighbour lookups |
| `bio/evaluator.py`, `bio/eval_client.py` | Evaluator service: holds scores and the ID mapping, grades hypotheses, logs every request |
| `bio/bda_mcp.py` | The same evaluator as MCP tools, used by the agent runs |
| `bio/baselines.py`, `bio/hypothesis_baselines.py` | No-LLM reference heuristics and scripted grader tests |
| `ours/` | Run launchers, trace audit, statistics and diagnosis scripts. Current launchers: `run_bda.sh` (one run), `run_list.sh` (several, with retries), `run_v3_s0.sh` (settings of the final runs). The dated `run_*.sh` and `smoke_*.sh` scripts are the exact commands of earlier batches, kept because `bio/RESULTS.md` cites them |
| `bio/llm_agent.py`, `audit/` | Earlier experiments with our own context policies (weeks 2-5) |
| `feasibility/data/biodiscoveryagent/` | Published screens and prompts from BioDiscoveryAgent (see its LICENSE) |
| `notes/` | Paper, poster and design notes; see [notes/README.md](notes/README.md). The paper supersedes the poster where they differ |

## Tests (no model calls)

```
bio/.venv/bin/python -m pytest -q bio/test_env.py bio/test_checkpoint.py bio/test_compaction.py bio/test_evaluator.py
bio/.venv/bin/python -m pytest -q audit/test_audit.py
```

`bio/test_runtime_policy_offline.py` checks the isolation guard used for agent runs. It needs Python 3.11 or newer
(`tomllib`) and macOS `sandbox-exec`, so run it from a normal terminal, not from inside another sandbox.
