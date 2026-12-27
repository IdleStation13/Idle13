# Upstream audit

This directory documents the per-day TianGuan upstream audit workflow.

## How it works

The workflow `.github/workflows/upstream-audit.yml` audits **one UTC calendar day at a time**. A day can contain multiple small batches; each batch is sent to DeepSeek by itself.

The model receives only:

- the fixed audit policy
- the current batch of commits
- commit metadata and truncated diffs for those commits

It never receives the daily report, the ledger, other dates, or the whole history. The daily report is only assembled by the script after all batches for that day have returned.

## Running a historical day

Use **Actions → Upstream Audit → Run workflow** and fill in the date:

```text
2026-11-16
```

Then repeat one day at a time:

```text
2026-11-17
2026-11-18
...
```

Leaving the date empty audits **yesterday in UTC**. It does not walk the whole history.

`force` re-audits commits that are already in the ledger. Without it, commits that already have a stored decision are skipped.

`dry_run` generates the report and uploads it as an artifact, but does not push the ledger branch or create the issue.

## Output

The workflow maintains a separate automation branch:

```text
automation/upstream-audit
```

On that branch:

```text
docs/upstream-audit/ledger.json
docs/upstream-audit/reports/2026-11-16.md
```

It also creates or updates one daily GitHub issue:

```text
[上游审计] 2026-11-16
```

The issue has the summary table and links to the full report and ledger. The full report can be larger than the issue body; the model never reads it. Repository Issues must be enabled for issue creation; if they are disabled, the report still lands on the automation branch and the workflow does not fail.

The workflow runs daily at **00:00 UTC / 08:00 Asia/Shanghai** and audits the previous UTC day. GitHub Actions cron is UTC, so the schedule is `0 0 * * *`. GitHub may delay a scheduled run by a few minutes. Manual `workflow_dispatch` remains available for historical dates and dry runs.

## Candidate scope

The script fetches recent history of:

- `TianguanStation/Tianguan13` (`main`)
- `SPLURT-Station/S.P.L.U.R.T-tg` (`master`)
- `IdleStation13/Idle13` (`main`)

The candidate set is:

```text
TianGuan main - SPLURT master
```

then:

- keep only non-merge commits
- keep only commits on or after 2026-11-16
- group by committer date in UTC

This includes direct `sernseek` commits, merged PR commits, and commits from non-upstream PR authors. Upstream-only commits and pure merge commits are excluded. Commits already in IdleStation are **not** excluded; they are marked with a history status.

History status uses a best-effort file-presence heuristic:

- `NOT_APPLIED`: not reachable from IdleStation main
- `ALREADY_APPLIED`: in history and all changed paths still exist, or applied as a cherry-pick detected by the applied-ledger workflow
- `PARTIAL`: some changed paths still exist
- `REMOVED`: none of the changed paths exist
- `UNKNOWN`: insufficient information

This is not a proof that the exact patch still exists. The ledger records the method so reviewers know.

## Automatic applied status on main merges

The workflow `.github/workflows/upstream-applied.yml` runs on every push to `main` (and on manual `workflow_dispatch`). It never edits source code, never merges upstream, and never calls the model. It only updates the audit ledger on `automation/upstream-audit`.

For each non-merge commit in the scanned range it checks:

1. **direct history** — the commit SHA itself is in the ledger;
2. **`cherry-pick -x` marker** — the commit message contains `cherry picked from commit <sha>`;
3. **patch-id** — same subject as a ledger commit and identical `git patch-id --stable` diff.

On a match the ledger entry gets an `applied` object:

```json
"applied": {
  "status": "APPLIED",
  "local_commit": "<IdleStation commit SHA>",
  "local_commit_short": "<10 chars>",
  "method": "cherry-pick-x|patch-id|direct-history",
  "detected_at": "<UTC ISO time>",
  "run_url": "<Actions run URL>"
}
```

It also sets `history_status` to `ALREADY_APPLIED`, records the detection in `history_status_method`, and refreshes the affected daily report. `ledger.applied_scan` stores the last scanned head so a later run can catch up after a canceled push. Re-auditing a commit (`force`) preserves an existing `applied` record instead of overwriting it with the file-presence heuristic.

A normal `git cherry-pick -x <sha>` is detected by marker even when the patch was adjusted during conflict resolution. A plain cherry-pick (no `-x`) is detected when the subject and patch-id still match upstream; if the patch or subject was changed, mark it manually or re-run `workflow_dispatch` after review. Squash merges with a new message and rewritten patch are not detected automatically.

Manual use:

- `base` (exclusive): start commit; leave empty to scan the fetched window since the audit start, or the workflow uses the last scanned head when available
- `head`: end commit/ref; leave empty for `refs/remotes/idle/main`
- `dry_run`: compute without pushing the ledger branch

The workflow shares the `upstream-audit` concurrency group with the daily audit, so ledger pushes are serialized.

## Static GitHub Pages site

`.github/workflows/upstream-pages.yml` renders the ledger on `automation/upstream-audit` into a self-contained static site with `tools/upstream-audit/render_site.py` and deploys it to GitHub Pages at <https://idlestation13.github.io/Idle13/>.

Pages:

- `index.html` — latest ledger summary: decision counts, applied/pending counts, per-day table, recent applied commits, and the applied-scan status
- `days/YYYY-MM-DD.html` — one audit day with decision, reason, files, the current applied/completion status, and the Issue auto-close state
- `commits.html` — all commits with client-side filters for decision, status, date, and search
- `ledger.json` — a copy of the raw ledger

The site is generated from `ledger.json`, not from the Markdown reports or GitHub Issues. Issues stay the historical audit snapshot; Pages reflects current applied status, so a commit cherry-picked after its audit day still shows as applied on that day's page.

The workflow triggers when **Upstream Audit** or **Upstream Applied Ledger** completes (`workflow_run`, because `GITHUB_TOKEN` pushes to the automation branch do not trigger `push` workflows), on manual `workflow_dispatch`, and on a 6-hour safety schedule. The repository Pages source is configured as **GitHub Actions**.

## Automatic issue closure

`.github/workflows/upstream-issues.yml` runs after **Upstream Audit** or **Upstream Applied Ledger** completes, on manual `workflow_dispatch`, and on a 6-hour safety schedule. It reads the ledger, matches issues titled `[上游审计] YYYY-MM-DD`, and applies the day rule in `tools/upstream-audit/day_status.py`.

A day is auto-closable when **every commit in that day is done** (`history_status` is `ALREADY_APPLIED` or the entry has an `applied` cherry-pick record), regardless of decision, **or** when every commit in the day is `REMOVE` (even if unapplied, because REMOVE commits are not meant to be backported):

- only `KEEP` and all applied → close
- `KEEP` + `KEEP_FLAG`: stay open until all `KEEP_FLAG` commits are also applied, then close
- with `REMOVE` or `REVIEW`: all of those commits must also be applied before close
- all `REMOVE` → close even when unapplied
- any other unapplied commit → stay open; the day page lists the unapplied counts by decision

When the rule matches, the bot closes the issue with `state_reason=completed` and a short comment linking to the day page. Closed issues are not reopened automatically. Days that do not match the rule are left for manual closing.

The Pages index has an `Issue` column and each day page shows the auto-close result and reasons. The shared rule lives in `tools/upstream-audit/day_status.py`.

## Decisions

- `KEEP`: generic upstream content, fixes, balance, performance, translations, QoL
- `REMOVE`: TianGuan lore / lore-bound gameplay, sponsor features, branding, dmrun / 13.5
- `KEEP_FLAG`: TianGuan functionality unrelated to lore; marked and temporarily kept
- `REVIEW`: mixed or uncertain

The classification policy is in `tools/upstream-audit/POLICY.md`. The JSON schema is in `tools/upstream-audit/SCHEMA.json`.

## Why direct OpenAI-compatible calls instead of Pullfrog

Pullfrog's custom action requires its GitHub App/OIDC installation and runs one agent call as one action step. This audit needs many independently isolated batches per day and needs to control exactly what enters each model context. The script therefore calls the same OpenAI-compatible endpoint directly (`deepseek-v4.1-flash`) for each batch. The model key is stored as the `DASHSCOPE_API_KEY` secret; no copies are written to the repository.

Pullfrog can be used later for a separate interactive review workflow, but it is not part of this batch audit.
