# Report quality on held-out cases, 25 Dec 2026

Measured on the engineering test pack's **final** split: 165 resume and job-post pairs, invented people, with answers written by hand before the engine was run. Nothing here was tuned on these cases. Branch: `test/unseen-eval`, which contains PRs 106, 107 and 108.

Commands:
- `npx tsx scripts/engine-pack/evaluate.ts final`
- `npx tsx scripts/engine-pack/evaluateReport.ts final`

## Requirements found and evidence levels (unchanged by these PRs)
| | Result |
|---|---|
| Answers checked | 1,624 |
| Requirement read from the post | 80.4% |
| Shown or missing, right | 86.1% |
| Exact evidence level | 76.4% |
| Level too high | 5.3% |
| Level too low | 18.3% |

The engine errs on the strict side: work it calls missing that the person did show (107 times) is the biggest error.

## Scores
- Fit score changed in 0 of 165 pairs compared with `main`.
- Resume quality score changed in 0 of 165 pairs.

## Lines to improve
| | Before (main) | Now |
|---|---|---|
| Lines given a draft | — | 83 |
| "New line" the same as the old one | all of them | 0 |
| Drafts with a word the person did not write | — | 0 |
| Different questions | 4 (on the practice split) | 85 |
| Most common question | 80% of lines | 5.7% of blanks |
| Examples taken from another kind of work | — | 0 |

## The download
- Repeated sentences: 25.7% before (practice split), 0.6% now.
- Average length: 695 Markdown lines before, 287 now.
- First-look fixes found: 32. Posts with other terms (shifts, travel, licence…): 11.

## Weak spots found here
Fixed in `fix/draft-weak-spots`, tuned on the practice split. After the fix, on the same held-out cases: 78 lines, 0 unchanged, 0 invented words, 134 blanks (was 176), and 1 generic "[which part of the work]" blank, on a line whose field the engine cannot tell.

The weak spots as first found:
1. A name and headline line can be read as a work line, so it gets a draft. This is a parsing issue.
2. "Gained exposure to X" keeps "exposure to" in the draft: the opener strip stops at "Gained".
3. A number outside software, data and business work gets the plain blank "[which part of the work]", not a field-specific one.
4. A clear project line that opens with the project's name ("Hostel mess app: React…, 300 students book meals") can still be judged as not saying what the person did.
5. The labels in the test pack are hand-written and synthetic. Real resumes from real people have not been measured.
