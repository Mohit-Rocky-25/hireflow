# Daily data check

Two GitHub Actions keep HireFlow's data current every morning (IST):

| Time (IST) | Workflow | What it does |
|---|---|---|
| 05:47 | `sync-market-data.yml` | Syncs live jobs from public Greenhouse and Lever boards and commits them. |
| 06:17 | `daily-data-check.yml` | Checks every opportunity and campus-program link, watches the dated text on official pages, and posts a report on the **Daily data report** issue. |

"Open now", "Closing soon" and days left are worked out in the browser from the stored dates, so they are always current. What changes is the dates themselves, when a new cycle is announced.

## Links
- Every link HireFlow shows for an opportunity or campus program is opened once a day, one request at a time per site.
- A link counts as **broken** only when the page is gone (404/410) or the domain no longer exists. A site that blocks automated checks (403, 429 and similar) is reported as *blocked*, never as broken.
- After **two broken checks in a row**, the opportunity page shows a note under its header. The note disappears on the first day the link works again.
- If more than 30% of links fail in one run, the run is treated as a network problem and its link results are not saved.
- Results: `src/data/linkHealth.generated.json`. It lists only links with problems.

## Dates
- For each opportunity's official page, the check keeps the lines that mention dates and deadlines (`data/daily/page-snapshots.json`). When those lines change, the report lists the new ones. The first run only saves a baseline.
- **Optional AI drafting:** add a repository secret `GEMINI_API_KEY` (Settings → Secrets and variables → Actions). For changed pages of opportunities with no open or upcoming dates, Gemini drafts the next window. A draft is kept only if:
  - its quote is on the page word for word,
  - every date is written in that quote,
  - the dates have not passed.
- Kept drafts open a pull request that edits `src/features/suite/credentials/data/dailyUpdates.json`. **Nothing reaches the site until the owner merges it.** Optional: set a repository variable `GEMINI_MODEL` to change the model.
- To add dates by hand, add an entry to `dailyUpdates.json` with the label, opens, closes, source URL, quote and date found. `tests/unit/dailyData.test.ts` checks that every date is written in its quote.

## One-time setup
- Settings → Actions → General → Workflow permissions: **Read and write permissions**, and tick **Allow GitHub Actions to create and approve pull requests** (needed for the date pull requests).
- Run it once by hand: Actions → Daily data check → Run workflow.

Pull requests opened by the workflow do not trigger the other CI workflows, which is a GitHub rule for the built-in token. The date unit tests run inside the workflow before it opens the pull request.
