#!/usr/bin/env python3
"""Mark one upstream commit as explicitly handled (final "tested" marker).

Supports both an issue-comment command (``/handled <sha> [DONE] [note]``) and
plain CLI arguments for workflow_dispatch. The marker is stored in the ledger
entry as ``handled`` and is never overwritten by re-audits or applied sync.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from audit import DEFAULT_DATA_BRANCH, load_ledger, render_report, save_ledger  # noqa: E402
from day_status import day_status  # noqa: E402

DEFAULT_SITE_URL = "https://idlestation13.github.io/Idle13"
ISSUE_TITLE_RE = re.compile(r"^\[上游审计\]\s+(\d{4}-\d{2}-\d{2})$")
COMMAND_RE = re.compile(r"^/handled\s+([0-9a-fA-F]{7,40})(?:\s+(.*))?$")


def parse_command(body: str) -> tuple[str | None, str, str | None]:
    lines = [line.strip() for line in (body or "").splitlines() if line.strip()]
    if not lines:
        return None, "", "评论内容为空"
    match = COMMAND_RE.match(lines[0])
    if not match:
        return None, "", "命令格式应为 /handled <sha前缀> [DONE] [备注]"
    sha, rest = match.group(1), (match.group(2) or "").strip()
    parts = rest.split(None, 1)
    if parts and parts[0].lower() == "done":
        note = parts[1].strip() if len(parts) > 1 else ""
    else:
        note = rest
    return sha, note, None


def resolve_sha(ledger: dict, prefix: str) -> str | None:
    prefix = prefix.lower()
    matches = [sha for sha in ledger["commits"] if sha.lower().startswith(prefix)]
    return matches[0] if len(matches) == 1 else None


def write_result(path: Path | None, result: dict) -> None:
    if path:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def build_comment(result: dict, site_url: str) -> str:
    if not result.get("ok"):
        return f"无法标记完成：{result.get('error', '未知错误')}"
    day = result.get("day") or {}
    if day.get("closable"):
        status_text = "当天已满足自动关闭条件，bot 会在后续同步中关闭该 Issue。"
    else:
        reasons = "；".join(day.get("reasons") or [])
        status_text = f"当天仍未满足自动关闭条件：{reasons or '存在未完成项'}。"
    handled = result.get("handled") or {}
    note = handled.get("note") or ""
    note_text = f"\n备注：{note}" if note else ""
    return (
        f"已记录处理标记：`{result['short_sha']}`（{result['date']}，{result['decision']}）"
        f"状态 DONE，by {handled.get('by', '')} via {handled.get('via', '')}。\n\n"
        f"当天完成 {day.get('done', 0)}/{day.get('total', 0)}；{status_text}{note_text}\n\n"
        f"查看页：{site_url.rstrip('/')}/days/{result['date']}.html"
    )


def run(args: argparse.Namespace) -> int:
    result_path = Path(args.result_file).resolve() if args.result_file else None
    data_dir = Path(args.data_dir).resolve()
    ledger = load_ledger(data_dir)
    site_url = args.site_url
    result: dict = {"ok": False, "error": "", "comment": ""}
    try:
        sha_prefix = args.sha
        note = args.note or ""
        if args.comment_body is not None:
            sha_prefix, parsed_note, error = parse_command(args.comment_body)
            if error:
                raise ValueError(error)
            note = parsed_note
        if not sha_prefix:
            raise ValueError("缺少提交 SHA")

        expected_date = None
        if args.issue_title:
            match = ISSUE_TITLE_RE.match(args.issue_title.strip())
            if not match:
                raise ValueError("只能在 [上游审计] YYYY-MM-DD 的 Issue 下使用此命令")
            expected_date = match.group(1)

        full_sha = resolve_sha(ledger, sha_prefix)
        if not full_sha:
            raise ValueError(f"台账中找不到唯一匹配的提交：{sha_prefix}")
        entry = ledger["commits"][full_sha]
        date_text = str(entry.get("audit_date") or "")
        if expected_date and date_text != expected_date:
            raise ValueError(
                f"提交 {full_sha[:10]} 属于审计日 {date_text}，不在当前 Issue 日期 {expected_date} 下"
            )

        now = dt.datetime.now(dt.timezone.utc).isoformat()
        handled = {
            "status": "DONE",
            "by": args.by,
            "via": args.via,
            "at": now,
            "note": note,
        }
        run_url = os.environ.get("AUDIT_RUN_URL", "")
        if run_url:
            handled["run_url"] = run_url
        entry["handled"] = handled

        day_entries = [
            e for e in ledger["commits"].values() if str(e.get("audit_date") or "") == date_text
        ]
        status = day_status(day_entries)
        result.update(
            {
                "ok": True,
                "sha": full_sha,
                "short_sha": full_sha[:10],
                "date": date_text,
                "decision": str(entry.get("decision") or "REVIEW"),
                "subject": str(entry.get("subject") or ""),
                "handled": handled,
                "day": status,
            }
        )
        result["comment"] = build_comment(result, site_url)

        if not args.dry_run:
            data_branch = os.environ.get("AUDIT_DATA_BRANCH", DEFAULT_DATA_BRANCH)
            report_dir = data_dir / "docs" / "upstream-audit" / "reports"
            report_dir.mkdir(parents=True, exist_ok=True)
            (report_dir / f"{date_text}.md").write_text(
                render_report(date_text, day_entries, data_branch), encoding="utf-8"
            )
            save_ledger(data_dir, ledger)
        print(result["comment"])
        write_result(result_path, result)
        return 0
    except Exception as exc:  # noqa: BLE001 - turn validation/errors into a bot reply
        result["error"] = str(exc)
        result["comment"] = build_comment(result, site_url)
        print(result["comment"], file=sys.stderr)
        write_result(result_path, result)
        return 1


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-dir", required=True)
    parser.add_argument("--sha", help="Upstream commit SHA or prefix (workflow_dispatch).")
    parser.add_argument("--note", default="", help="Optional note attached to the marker.")
    parser.add_argument("--by", required=True, help="GitHub actor that set the marker.")
    parser.add_argument("--via", required=True, choices=["issue-comment", "workflow_dispatch"])
    parser.add_argument("--issue-title", help="Issue title used to validate the audit date.")
    parser.add_argument("--comment-body", help="Raw issue comment body for command parsing.")
    parser.add_argument("--site-url", default=DEFAULT_SITE_URL)
    parser.add_argument("--result-file", help="Write a JSON result file for the workflow.")
    parser.add_argument("--dry-run", action="store_true")
    return parser.parse_args(argv)


if __name__ == "__main__":
    raise SystemExit(run(parse_args(sys.argv[1:])))
