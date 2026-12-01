# Why plain Codex re-proposed tested genes (hyp_base_s0/s2 vs s1, v3_base_s0)

Reproduce: `python3 -I ours/repeat_mechanism.py`. Rounds are 1-based, matching the server and the agent's `roundN.json` names (run.json `round` + 1). "Filtered" means that before the round's first `propose`, the agent ran a command that read persisted results (`round*.json`, `screen_records.json`, `screen_state.json`) and excluded genes found there.

| run | repeats | first repeat | first round written to disk | files kept | last update of tested set | rounds filtered | repeats of genes tested before first file | repeats not recorded as tested on disk at the time |
|---|---|---|---|---|---|---|---|---|
| hyp_base_s0 | 161 | 17 | 15 | `roundN.json` only, no backfill | 100 | 61/100 | 141 | 112 |
| hyp_base_s2 | 195 | 21 | 14 | `roundN.json` only, no backfill | 101 (final) | 74/100 | 190 | 109 |
| hyp_base_s1 | 4 | 4 | 5 | `screen_records.json` (backfill of rounds 1–4) + `roundN.json` + `/private/tmp/select2x.py` | 21 (cumulative file) / 101 (round files) | 86/100 | 3 | 3 |
| v3_base_s0 | 18 | 53 | 4 | `screen_state.json` + `roundN*.json` | 100 | 65/100 | 0 | 0 |

**Mechanism**
- **The tested set the agent filtered against was incomplete from the start (H3 holds).** In s0 and s2 the agent saved nothing to disk for the first 14 and 13 rounds; it kept results only in context, and the context was compacted about every 15k tokens. When it began writing `roundN.json` (round 15 / 14), it never backfilled the earlier rounds. That left 448 and 416 tested genes absent from every later `glob('round*.json')` filter. Of all repeats, 141/161 (s0) and 190/195 (s2) are genes first tested in those unsaved rounds.
- **The agent did not stop updating or checking the record (H1 and H2 do not hold).** Round files were written every round through the end, and 140/161 and 185/195 repeats occurred in rounds that did filter before proposing. The filter ran; its input was missing data.
- **A second, smaller cause is filters that parse only scored results.** s2's selector counts a gene as tested only if it has an `{id, score}` result record. A repeat comes back as `already_tested` with no new score, so the same gene is re-proposed again: 81/195 of s2's repeats (34/161 in s0) were genes that had already been repeated earlier. All 18 of v3_base_s0's repeats are parse misses: round 73's filter wrapped each file in `try/except: pass`, and the files from rounds 4–61 used an older schema, so those rounds were silently skipped.
- **Compaction does not separate good runs from bad ones (H4 is not supported, and it can't be tested directly).** All four runs compact 110–142 times (median about 14.8k tokens before compaction), and every `compaction.json` has empty `text` because the summary is encrypted. So we cannot check whether a summary dropped a file reference. Repeats don't start right after any particular compaction. They start 2–7 rounds after the agent began writing files and began sampling candidates "not in seen".
- **What s1 and v3 did differently:** they started persisting by round 4–5 and backfilled earlier rounds from context, so most early genes were on disk. s1 wrote `screen_records.json` with a `round1.tested` list. From round 21 it reused one selection script that unions `screen_records.json` with all round files and bans `accepted`, `already_tested` and `held_out` genes.

**Trace snippets**
- s0 round 39, `runs/hyp_base_s0-20261121T005623-de59/trace/step_fa7c6b00/call_97c692c1` (the round files only start at round15.json):
  `s=''.join(open(f).read() for f in glob.glob('round*.json'));seen=set(re.findall(r'G\d{5}',s))`
  `... r.sample([f'G{i:05d}' for i in range(500,18418) if f'G{i:05d}' not in seen],20)`
- s2 round 91 (32 repeats), `runs/hyp_base_s2-20261121T110730-71b5/trace/step_76098047/call_43747eca`:
  `if 'id' in x and isinstance(x.get('score'),(int,float)):scores[x['id']]=x['score']`
  `if isinstance(v,str) and v not in scores and v not in held: rank[v]+=...`
- s1 round 21, `runs/hyp_base_s1-20261121T061831-27d4/trace/step_0fe272bb/call_a1f42fb7`:
  `objs=[json.load(open('screen_records.json'))]+[json.load(open(f)) for f in glob.glob('round*.json')]`
  `for k in ('tested','known_tested','heldout','accepted','already_tested'): ... banned.update(x[k])`

**Caveats.** "Written to disk" is the round in which a filename first appears in the trace, and file contents are read from the final workspace. Overwritten cumulative files can therefore look more complete than they were at the time. The filter detection is a regex heuristic. s1 and v3 also left 56 and 64 tested genes unrecorded yet barely repeated them, so an incomplete record is necessary but not sufficient. s0 and s2 had about 5x as many unrecorded genes, and they also sampled candidates at random or from early lookup neighbors. With n=2 vs 2 runs, this is a per-run mechanism, not a statistical result.

**For the paper:** Plain Codex re-proposed tested genes when it started persisting results late (round 14–15) without backfilling, so its de-duplication filter ran faithfully against an incomplete record; runs that persisted by round 4–5 and merged all records into one filter almost never repeated.
