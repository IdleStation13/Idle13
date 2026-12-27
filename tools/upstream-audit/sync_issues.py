#!/usr/bin/env python3
"""Auto-close completed daily upstream-audit issues.

A day is eligible only when every commit in that day is done
(history_status ALREADY_APPLIED or has an applied cherry-pick record),
regardless of its decision. Issues are closed with a short bot comment;
non-eligible open issues are left alone and closed issues are never
reopened automatically.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from day_status import day_issue_body, day_status  # noqa: E402

DEFAULT_REPO = "IdleStation13/Idle13"
DEFAULT_SITE_URL = "https://idlestation13.github.io/Idle13"
ISSUE_TITLE_RE = re.compile(r"^\[上游审计\]\s+(\d{4}-\d{2}-\d{2})$")


def gh_bin() -> str:
    configured = os.environ.get("GH_BIN", "gh")
    if os.path.sep in configured or "/" in configured:
        return configured
    found = shutil.which(configured)
    if found:
        return found
    for candidate in (r"C:\Program Files\GitHub CLI\gh.exe",):
        if Path(candidate).exists():
            return candidate
    return configured


def run_gh(args: list[str], timeout: int = 120) -> str:
    result = subprocess.run(
        [gh_bin(), *args],
        text=True,
        encoding="utf-8",
        errors="replace",
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        timeout=timeout,
    )
    if result.returncode != 0:
        raise RuntimeError(
            f"gh {' '.join(args)} failed ({result.returncode}): {result.stderr[-2000:]}"
        )
    return result.stdout


def list_issues(repo: str) -> dict[str, dict]:
    raw = run_gh(
        [
            "issue",
            "list",
            "--repo",
            repo,
            "--state",
            "all",
            "--limit",
            "500",
            "--json",
            "number,title,state",
        ]
    )
    issues = json.loads(raw) if raw.strip() else []
    by_date: dict[str, dict] = {}
    for issue in issues:
        match = ISSUE_TITLE_RE.match(str(issue.get("title") or "").strip())
        if not match:
            continue
        date_text = match.group(1)
        if date_text in by_date:
            print(f"warning: duplicate audit issue for {date_text}: #{issue['number']}")
            continue
        by_date[date_text] = {
            "number": int(issue["number"]),
            "state": str(issue.get("state") or "").upper(),
        }
    return by_date


def sync_issues(
    data_dir: Path,
    repo: str,
    site_url: str,
    dry_run: bool,
) -> int:
    ledger_path = data_dir / "docs" / "upstream-audit" / "ledger.json"
    if not ledger_path.exists():
        raise SystemExit(f"ledger not found: {ledger_path}")
    with ledger_path.open("r", encoding="utf-8") as handle:
        ledger = json.load(handle)

    by_date: dict[str, list[dict]] = defaultdict(list)
    for entry in (ledger.get("commits") or {}).values():
        if isinstance(entry, dict):
            by_date[str(entry.get("audit_date") or "unknown")].append(entry)

    issues = list_issues(repo)
    closed = 0
    for date_text in sorted(by_date):
        issue = issues.get(date_text)
        if not issue:
            print(f"skip {date_text}: no audit issue")
            continue
        status = day_status(by_date[date_text])
        number = issue["number"]
        state = issue["state"]
        if status["closable"]:
            if state == "OPEN":
                body = day_issue_body(date_text, by_date[date_text], site_url)
                if dry_run:
                    print(f"would close #{number} {date_text}: {body.splitlines()[0]}")
                else:
                    run_gh(
                        [
                            "issue",
                            "close",
                            str(number),
                            "--repo",
                            repo,
                            "--reason",
                            "completed",
                            "--comment",
                            body,
                        ]
                    )
                    print(f"closed #{number} {date_text}")
                closed += 1
            else:
                print(f"already closed #{number} {date_text}")
        else:
            reasons = "；".join(status["reasons"]) or "存在未完成项"
            if state == "CLOSED":
                print(f"keep closed #{number} {date_text}: {reasons}")
            else:
                print(f"keep open #{number} {date_text}: {reasons}")

    print(
        f"Issue sync done: {closed} {'would be ' if dry_run else ''}closed, "
        f"{len(issues)} audit issues found"
    )
    return 0


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--data-dir",
        required=True,
        help="Checkout of automation/upstream-audit containing docs/upstream-audit/ledger.json.",
    )
    parser.add_argument(
        "--repo",
        default=os.environ.get("GITHUB_REPOSITORY", DEFAULT_REPO),
        help="Repository (owner/name) for gh issue commands.",
    )
    parser.add_argument(
        "--site-url",
        default=DEFAULT_SITE_URL,
        help="GitHub Pages base URL added to the closing comment.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Print actions without changing any issue.",
    )
    return parser.parse_args(argv)


def main(argv: list[str]) -> int:
    args = parse_args(argv)
    return sync_issues(
        Path(args.data_dir).resolve(),
        args.repo,
        args.site_url,
        args.dry_run,
    )


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
