# Known limitations

What HireFlow does not do, or does only within limits. Reviewed on 27 December 2026.

## Scoring

- **Not an employer's ATS.** The Fit score measures how clearly a resume shows what a job post asks for. It does not
  reproduce Workday, Greenhouse, Lever or any other system, and it does not predict interviews or offers.
- **Provisional values.** The scoring values of hireflow@2027 (`src/features/ats/v6/params.ts`, `calibrated: false`) are starting values. They
  have not yet been calibrated against decisions by human screeners.
- **Uneven skill coverage.** Software and IT roles are covered best. When the engine cannot read enough of a post or resume
  to score it fairly, the report says "Not scored" and gives the reason instead of a low number. The same goes for a tech job that names
  no skill or only one.
- **Choices in a sentence can be misread.** "Jenkins or GoCD", "such as" and "or similar" are read from the words of the
  line and lists of tools that do the same job. Most lines come out right; unusual wording can still split one ask into
  two or join two into one. Every row shows the line it came from, so a mistake can be seen and reported.
- **Text only.** The engine judges what the resume says. It cannot confirm that a claim is true.

## Reading resumes

- **Formats:** PDF, DOCX, TXT and MD, up to 5 MB. Only the first 25 pages of a PDF are read.
- **Scanned PDFs are not supported.** There is no OCR; the person is asked to paste the text or upload a DOCX.
- **Complex layouts can be misread.** Columns are detected, but floating boxes, graphics and unusual font encodings may
  still change the reading order. Pasting the text avoids this.

## AI reading

- **Limited capacity.** It runs on free tiers with daily limits per account and for the whole site. When no provider can
  answer, the check stops and the person chooses: try again, or run on the rules alone, which the report then says.
- **Redacted text leaves the device.** Names, emails, phone numbers and links are removed first, but the rest of the resume
  text is sent to the AI provider. Some free tiers may use requests to improve their products. Every ATS Roaster check is read by AI;
  TalentLens only when asked. See [`AI_PIPELINE.md`](AI_PIPELINE.md).

## Accounts and storage

- **Sign-in is required** to scan a resume, score a role, use AI reading or save work. Google is the only sign-in method.
- **Saving needs a connection.** The app shell opens offline, but saved work lives in the account and syncs only online.
- **Local limits:** up to 60 scans in the scan history and 40 job descriptions in the library
  (`src/config/limits.ts`). At the limit, older items must be deleted first; nothing is dropped silently.

## Data

- **Company data is not fully audited.** Profiles that have not been checked against sources are marked `legacy_unaudited`.
  The current split is in `src/data/meta.generated.ts`.
- **Openings are a daily snapshot.** They come from public job boards, so a role can close between two syncs. Employers
  without a supported public board show campus programs or representative role profiles instead.
- **Pay figures are estimates** from public and crowdsourced reports. Actual offers vary.
- **Calculator results are estimates,** not tax or legal advice. Rules that could not be confirmed on an official page are
  marked in the calculator.
- **Some link checks are blocked.** Sites that refuse automated checks are reported as blocked, not as broken.

## Development

- Service workers and Web Crypto need HTTPS or `localhost`. On a phone opened through a local network address, offline
  support stays off and text hashing falls back to FNV-1a.
