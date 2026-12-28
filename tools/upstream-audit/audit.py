#!/usr/bin/env python3
"""Audit TianGuan upstream commits one day and one batch at a time.

The model never receives a daily report, the ledger, or another day's output.
It only receives the compact commit metadata and truncated diffs for the
current small batch.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import re
import subprocess
import sys
import time
import tempfile
import urllib.error
import urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

AUDIT_START = dt.date(2026, 11, 16)
UTC = dt.timezone.utc

DEFAULT_BASE_URL = "https://ws-vn4yxfnniura6wvx.cn-beijing.maas.aliyuncs.com/compatible-mode/v1"
DEFAULT_MODEL = "deepseek-v4.1-flash"

TG_REPO = "TianguanStation/Tianguan13"
SPLURT_REPO = "SPLURT-Station/S.P.L.U.R.T-tg"
IDLE_REPO = "IdleStation13/Idle13"
DEFAULT_DATA_BRANCH = "automation/upstream-audit"

MAX_BATCH_COMMITS = 5
MAX_BATCH_CHARS = 45_000
MAX_COMMIT_BODY_CHARS = 3_000
MAX_PATCH_PER_FILE = 2_500
MAX_PATCH_PER_COMMIT = 20_000
MAX_ISSUE_TABLE_ROWS = 150

CHERRY_PICK_RE = re.compile(r"cherry[- ]picked from commit ([0-9a-fA-F]{7,40})")
UPSTREAM_ISSUE_REF_RE = re.compile(r"(?<![\w/])#(\d+)")


def link_upstream_issue_refs(text: object) -> str:
    """Rewrite bare #NNN references to the TianGuan repository.

    Upstream commit subjects such as ``merge #63`` otherwise auto-link to an
    IdleStation issue with the same number when rendered by GitHub.
    """
    return UPSTREAM_ISSUE_REF_RE.sub(
        lambda match: f"{TG_REPO}#{match.group(1)}", str(text or "")
    )

SKIP_PATCH_EXTENSIONS = {
    ".dmi",
    ".png",
    ".jpg",
    ".jpeg",
    ".gif",
    ".webp",
    ".ogg",
    ".wav",
    ".mp3",
    ".mp4",
    ".webm",
    ".ttf",
    ".otf",
    ".woff",
    ".woff2",
    ".ico",
    ".zip",
    ".dll",
    ".exe",
    ".dmm",
    ".map",
    ".lock",
    ".rsc",
}


def run(cmd: list[str], cwd: Path | None = None, timeout: int = 900) -> str:
    result = subprocess.run(
        cmd,
        cwd=str(cwd) if cwd else None,
        text=True,
        encoding="utf-8",
        errors="replace",
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        timeout=timeout,
    )
    if result.returncode != 0:
        raise RuntimeError(
            f"command failed ({result.returncode}): {' '.join(cmd)}\n"
            f"{result.stderr[-4000:]}"
        )
    return result.stdout


def git(args: list[str], cwd: Path, timeout: int = 900) -> str:
    return run(["git", *args], cwd=cwd, timeout=timeout)


def ensure_work_repo(work_dir: Path) -> None:
    work_dir.mkdir(parents=True, exist_ok=True)
    if not (work_dir / ".git").exists():
        git(["init", "-q"], work_dir)
    remotes = {
        "tg": (TG_REPO, "main"),
        "sp": (SPLURT_REPO, "master"),
        "idle": (IDLE_REPO, "main"),
    }
    existing = set(git(["remote"], work_dir).splitlines())
    for name, (repo, branch) in remotes.items():
        url = f"https://github.com/{repo}.git"
        if name in existing:
            git(["remote", "set-url", name, url], work_dir)
        else:
            git(["remote", "add", name, url], work_dir)
        # The audit only needs recent history and commit/tree objects. Blobs are
        # fetched on demand by git when a patch is needed.
        git(
            [
                "fetch",
                "--filter=blob:none",
                "--shallow-since=2026-11-15",
                "--no-tags",
                name,
                f"{branch}:refs/remotes/{name}/{branch}",
            ],
            work_dir,
        )


def rev_list(work_dir: Path, ref: str) -> set[str]:
    return set(git(["rev-list", ref], work_dir).split())


def candidate_commits(work_dir: Path) -> list[dict]:
    """Return non-merge TianGuan-only commits on or after the audit start."""
    tian_guan = rev_list(work_dir, "refs/remotes/tg/main")
    upstream = rev_list(work_dir, "refs/remotes/sp/master")
    only_tian_guan = tian_guan - upstream

    raw = git(
        [
            "log",
            "--no-merges",
            "--format=%H%x1f%an%x1f%ae%x1f%cI%x1f%s%x1f%P",
            "refs/remotes/tg/main",
        ],
        work_dir,
    )
    commits: list[dict] = []
    for line in raw.splitlines():
        parts = line.split("\x1f")
        if len(parts) != 6:
            continue
        sha, author, author_email, committer_iso, subject, parents = parts
        if sha not in only_tian_guan:
            continue
        committed = dt.datetime.fromisoformat(committer_iso)
        if committed.tzinfo is None:
            committed = committed.replace(tzinfo=UTC)
        audit_date = committed.astimezone(UTC).date()
        if audit_date < AUDIT_START:
            continue
        commits.append(
            {
                "sha": sha,
                "author": author,
                "author_email": author_email,
                "committer_iso": committer_iso,
                "committed_at": committed,
                "audit_date": audit_date.isoformat(),
                "subject": subject,
                "parent_count": len(parents.split()),
            }
        )
    commits.sort(key=lambda item: (item["committed_at"], item["sha"]))
    return commits


def idle_context(work_dir: Path) -> tuple[set[str], set[str]]:
    idle_commits = rev_list(work_dir, "refs/remotes/idle/main")
    idle_files = set(
        git(["ls-tree", "-r", "--name-only", "refs/remotes/idle/main"], work_dir).splitlines()
    )
    return idle_commits, idle_files


def github_get(path: str, token: str | None) -> dict:
    url = "https://api.github.com" + path
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "IdleStation-upstream-audit",
        "X-GitHub-Api-Version": "2022-11-28",
    }
    if token:
        headers["Authorization"] = f"Bearer {token}"

    last_error: Exception | None = None
    for attempt in range(4):
        request = urllib.request.Request(url, headers=headers, method="GET")
        try:
            with urllib.request.urlopen(request, timeout=120) as response:
                return json.loads(response.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            body = exc.read().decode("utf-8", errors="replace")
            last_error = RuntimeError(f"GitHub API {exc.code} for {path}: {body[:1000]}")
            if exc.code in (403, 429, 500, 502, 503, 504) and attempt < 3:
                time.sleep(10 * (attempt + 1))
                continue
            raise last_error
        except Exception as exc:  # noqa: BLE001 - network failures should retry
            last_error = exc
            if attempt < 3:
                time.sleep(5 * (attempt + 1))
                continue
            raise
    raise RuntimeError(f"GitHub API failed for {path}: {last_error}")


def fetch_commit_details(sha: str, token: str | None) -> dict:
    return github_get(f"/repos/{TG_REPO}/commits/{sha}", token)


def history_status(
    sha: str,
    files: list[dict],
    idle_commits: set[str],
    idle_files: set[str],
) -> tuple[str, str]:
    """Best-effort state using history membership and file presence.

    This is deliberately a heuristic: a file still being present does not
    prove the exact patch still exists, so the report labels the method.
    """
    if sha not in idle_commits:
        return "NOT_APPLIED", "commit is not reachable from IdleStation main"
    changed = [item["filename"] for item in files if item.get("filename")]
    if not changed:
        return "UNKNOWN", "commit is in IdleStation history but changed-file list is empty"
    present = sum(1 for path in changed if path in idle_files)
    if present == len(changed):
        return "ALREADY_APPLIED", "all changed paths still exist in IdleStation main"
    if present == 0:
        return "REMOVED", "no changed path exists in IdleStation main"
    return "PARTIAL", f"{present}/{len(changed)} changed paths still exist in IdleStation main"


def compact_files(files: list[dict]) -> tuple[list[dict], bool, int]:
    """Return prompt-sized file entries, truncation flag, asset count."""
    compact: list[dict] = []
    remaining = MAX_PATCH_PER_COMMIT
    text_truncated = False
    assets = 0

    for item in files:
        filename = item.get("filename") or ""
        suffix = Path(filename).suffix.lower()
        patch = item.get("patch")
        entry = {
            "path": filename,
            "status": item.get("status"),
            "additions": item.get("additions"),
            "deletions": item.get("deletions"),
            "changes": item.get("changes"),
            "patch": None,
            "patch_truncated": False,
            "patch_omitted": None,
        }
        if suffix in SKIP_PATCH_EXTENSIONS:
            assets += 1
            entry["patch_omitted"] = "binary/asset/map patch omitted"
            compact.append(entry)
            continue
        if not patch:
            entry["patch_omitted"] = "patch unavailable from GitHub API"
            text_truncated = True
            compact.append(entry)
            continue
        if remaining <= 0:
            entry["patch_omitted"] = "per-commit patch budget reached"
            text_truncated = True
            compact.append(entry)
            continue
        take = min(MAX_PATCH_PER_FILE, remaining)
        entry["patch"] = patch[:take]
        if len(patch) > take:
            entry["patch_truncated"] = True
            text_truncated = True
        remaining -= len(entry["patch"])
        compact.append(entry)

    return compact, text_truncated, assets


def compact_commit(meta: dict, details: dict) -> dict:
    files = details.get("files") or []
    compact_files_list, truncated, assets = compact_files(files)
    message = ""
    try:
        message = details["commit"]["message"] or ""
    except (KeyError, TypeError):
        message = ""
    if len(message) > MAX_COMMIT_BODY_CHARS:
        message = message[:MAX_COMMIT_BODY_CHARS] + "\n[message truncated]"
    return {
        "sha": meta["sha"],
        "short_sha": meta["sha"][:10],
        "author": meta["author"],
        "committer_date": meta["committer_iso"],
        "subject": meta["subject"],
        "message": message,
        "files": compact_files_list,
        "diff_truncated": truncated,
        "asset_or_binary_files": assets,
    }


def batch_commits(commits: list[dict]) -> list[list[dict]]:
    batches: list[list[dict]] = []
    current: list[dict] = []
    current_chars = 0
    for commit in commits:
        size = len(json.dumps(commit, ensure_ascii=False))
        if current and (
            len(current) >= MAX_BATCH_COMMITS or current_chars + size > MAX_BATCH_CHARS
        ):
            batches.append(current)
            current = []
            current_chars = 0
        current.append(commit)
        current_chars += size
    if current:
        batches.append(current)
    return batches


def read_text(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def system_prompt() -> str:
    here = Path(__file__).resolve().parent
    policy = read_text(here / "POLICY.md")
    schema = read_text(here / "SCHEMA.json")
    return (
        policy
        + "\n\n## JSON Schema\n\n```json\n"
        + schema
        + "\n```\n\n只输出一个符合上述 Schema 的 JSON 对象；不要输出 Markdown 代码围栏、解释或额外文本。"
    )


def extract_json(text: str) -> dict:
    text = text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    start = text.find("{")
    end = text.rfind("}")
    if start >= 0 and end > start:
        text = text[start : end + 1]
    parsed = json.loads(text)
    if not isinstance(parsed, dict):
        raise ValueError("top-level JSON is not an object")
    return parsed


def validate_results(parsed: dict, batch: list[dict]) -> tuple[list[dict], bool]:
    expected = {item["sha"] for item in batch}
    raw = parsed.get("results")
    if not isinstance(raw, list):
        return [], False

    by_sha: dict[str, dict] = {}
    valid = True
    for item in raw:
        if not isinstance(item, dict):
            valid = False
            continue
        sha = str(item.get("sha", "")).lower()
        if sha not in expected:
            valid = False
            continue
        decision = item.get("decision")
        if decision not in {"KEEP", "REMOVE", "KEEP_FLAG", "REVIEW"}:
            valid = False
            continue
        try:
            confidence = float(item.get("confidence"))
        except (TypeError, ValueError):
            valid = False
            continue
        if not 0 <= confidence <= 1:
            valid = False
            continue

        files_out = []
        for file_item in item.get("files", []) or []:
            if not isinstance(file_item, dict):
                valid = False
                continue
            path = file_item.get("path")
            action = file_item.get("action")
            if not isinstance(path, str) or action not in {"keep", "remove", "review"}:
                valid = False
                continue
            files_out.append(
                {
                    "path": path,
                    "lore_related": bool(file_item.get("lore_related")),
                    "action": action,
                    "note": str(file_item.get("note", "")),
                }
            )

        by_sha[sha] = {
            "sha": sha,
            "decision": decision,
            "confidence": confidence,
            "reason": str(item.get("reason", "")),
            "keep_flag_reason": str(item.get("keep_flag_reason", "")),
            "suggested_action": str(item.get("suggested_action", "")),
            "files": files_out,
        }

    if set(by_sha) != expected:
        valid = False
    for item in batch:
        if item["sha"] not in by_sha:
            by_sha[item["sha"]] = review_fallback(
                item["sha"], "模型没有返回该提交的有效结果"
            )
    return [by_sha[item["sha"]] for item in batch], valid


def review_fallback(sha: str, reason: str) -> dict:
    return {
        "sha": sha,
        "decision": "REVIEW",
        "confidence": 0.0,
        "reason": reason,
        "keep_flag_reason": "",
        "suggested_action": "人工复核该提交。",
        "files": [],
    }


def post_chat(payload: dict) -> tuple[str, dict]:
    base = os.environ.get("AUDIT_BASE_URL", DEFAULT_BASE_URL).rstrip("/")
    url = base + "/chat/completions"
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    key = os.environ.get("DASHSCOPE_API_KEY", "")
    if not key:
        raise RuntimeError("DASHSCOPE_API_KEY is not set")
    request = urllib.request.Request(
        url,
        data=body,
        headers={
            "Authorization": "Bearer " + key,
            "Content-Type": "application/json",
        },
        method="POST",
    )
    last_error: Exception | None = None
    for attempt in range(4):
        try:
            with urllib.request.urlopen(request, timeout=240) as response:
                response_body = response.read().decode("utf-8")
            data = json.loads(response_body)
            content = data["choices"][0]["message"].get("content", "") or ""
            if not content:
                raise ValueError("model returned empty content")
            return content, data.get("usage") or {}
        except urllib.error.HTTPError as exc:
            error_body = exc.read().decode("utf-8", errors="replace")
            last_error = RuntimeError(
                f"DashScope HTTP {exc.code}: {error_body[:2000]}"
            )
            if exc.code in (429, 500, 502, 503, 504) and attempt < 3:
                time.sleep(8 * (attempt + 1))
                continue
            raise last_error
        except Exception as exc:  # noqa: BLE001 - retry transient network errors
            last_error = exc
            if attempt < 3:
                time.sleep(4 * (attempt + 1))
                continue
            raise
    raise RuntimeError(f"DashScope request failed: {last_error}")


def call_model(messages: list[dict]) -> tuple[str, dict]:
    payload: dict = {
        "model": os.environ.get("AUDIT_MODEL", DEFAULT_MODEL),
        "messages": messages,
        "temperature": 0.1,
        "max_tokens": 6144,
        "response_format": {"type": "json_object"},
        "enable_thinking": False,
    }
    try:
        return post_chat(payload)
    except RuntimeError as exc:
        text = str(exc)
        # Fall back for compatible providers that do not implement JSON mode or
        # the explicit thinking switch. The prompt still demands JSON only.
        if "response_format" in text or "enable_thinking" in text:
            payload.pop("response_format", None)
            payload.pop("enable_thinking", None)
            return post_chat(payload)
        raise


def classify_batch(
    date_text: str,
    batch_index: int,
    batch: list[dict],
    system: str,
) -> tuple[list[dict], dict, int]:
    user_content = json.dumps(
        {
            "date": date_text,
            "batch_index": batch_index,
            "commits": batch,
        },
        ensure_ascii=False,
    )
    messages: list[dict] = [
        {"role": "system", "content": system},
        {"role": "user", "content": user_content},
    ]
    total_usage = Counter()
    tries = 0
    for attempt in range(3):
        tries += 1
        content, usage = call_model(messages)
        for key, value in usage.items():
            if isinstance(value, (int, float)):
                total_usage[key] += value
        try:
            parsed = extract_json(content)
            results, valid = validate_results(parsed, batch)
            if valid:
                return results, dict(total_usage), tries
            messages.append({"role": "assistant", "content": content})
            messages.append(
                {
                    "role": "user",
                    "content": "上一个输出未通过 Schema/完备性检查。请只重新输出符合 Schema 的 JSON，并为每个输入 SHA 返回且仅返回一个结果。",
                }
            )
        except (ValueError, json.JSONDecodeError) as exc:
            messages.append({"role": "assistant", "content": content})
            messages.append(
                {
                    "role": "user",
                    "content": f"上一个输出不是有效 JSON（{exc}）。请只输出一个合法 JSON 对象。",
                }
            )
    return (
        [review_fallback(item["sha"], "模型连续输出无效，需人工复核") for item in batch],
        dict(total_usage),
        tries,
    )


def load_ledger(data_dir: Path) -> dict:
    path = data_dir / "docs" / "upstream-audit" / "ledger.json"
    if not path.exists():
        return {
            "version": 1,
            "start_date": AUDIT_START.isoformat(),
            "last_audited_date": None,
            "commits": {},
            "audited_dates": {},
        }
    with path.open("r", encoding="utf-8") as handle:
        ledger = json.load(handle)
    ledger.setdefault("version", 1)
    ledger.setdefault("start_date", AUDIT_START.isoformat())
    ledger.setdefault("last_audited_date", None)
    ledger.setdefault("commits", {})
    ledger.setdefault("audited_dates", {})
    return ledger


def save_ledger(data_dir: Path, ledger: dict) -> None:
    path = data_dir / "docs" / "upstream-audit" / "ledger.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(ledger, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def report_url(date_text: str, data_branch: str) -> str:
    repo = os.environ.get("GITHUB_REPOSITORY", IDLE_REPO)
    return (
        f"https://github.com/{repo}/blob/{data_branch}/"
        f"docs/upstream-audit/reports/{date_text}.md"
    )


def ledger_url(data_branch: str) -> str:
    repo = os.environ.get("GITHUB_REPOSITORY", IDLE_REPO)
    return (
        f"https://github.com/{repo}/blob/{data_branch}/"
        "docs/upstream-audit/ledger.json"
    )


def decision_counts(entries: list[dict]) -> dict[str, int]:
    counts = Counter(entry.get("decision", "REVIEW") for entry in entries)
    return {key: counts.get(key, 0) for key in ("KEEP", "REMOVE", "KEEP_FLAG", "REVIEW")}


def render_report(date_text: str, entries: list[dict], data_branch: str) -> str:
    counts = decision_counts(entries)
    lines = [
        f"# 上游审计日报 — {date_text}",
        "",
        "> 自动初审结果，需人工复核。",
        "",
        "## 汇总",
        "",
        f"- 提交数：{len(entries)}",
        f"- KEEP：{counts['KEEP']}",
        f"- REMOVE：{counts['REMOVE']}",
        f"- KEEP_FLAG：{counts['KEEP_FLAG']}",
        f"- REVIEW：{counts['REVIEW']}",
        f"- 台账：[ledger.json]({ledger_url(data_branch)})",
        "",
        "## 提交明细",
        "",
    ]
    for entry in sorted(entries, key=lambda item: item.get("committer_date", "")):
        sha = entry["sha"]
        lines.extend(
            [
                f"### [{entry.get('decision', 'REVIEW')}] {link_upstream_issue_refs(entry.get('subject', ''))}",
                "",
                f"- Commit：[{sha[:10]}](https://github.com/{TG_REPO}/commit/{sha})",
                f"- 作者：{entry.get('author', '')}",
                f"- 提交日期：{entry.get('committer_date', '')}",
                f"- 置信度：{entry.get('confidence', 0)}",
                f"- 历史状态：{entry.get('history_status', 'UNKNOWN')}（{entry.get('history_status_method', '')}）",
            ]
        )
        applied = entry.get("applied")
        if isinstance(applied, dict):
            local_commit = applied.get("local_commit_short") or str(
                applied.get("local_commit", "")
            )[:10]
            lines.append(
                f"- 应用记录：{applied.get('status', 'APPLIED')} — 本地提交 "
                f"`{local_commit}`（{applied.get('method', '')}）"
            )
        handled = entry.get("handled")
        if isinstance(handled, dict) and handled.get("status") == "DONE":
            lines.append(
                f"- 处理标记：DONE — by {handled.get('by', '')} via "
                f"{handled.get('via', '')} at {handled.get('at', '')}"
                + (f" — {handled.get('note', '')}" if handled.get("note") else "")
            )
        lines.extend(
            [
                "",
                "**理由**",
                "",
                entry.get("reason", ""),
                "",
            ]
        )
        if entry.get("keep_flag_reason"):
            lines.extend(["**KEEP_FLAG 原因**", "", entry["keep_flag_reason"], ""])
        if entry.get("suggested_action"):
            lines.extend(["**建议动作**", "", entry["suggested_action"], ""])
        files = entry.get("files") or []
        if files:
            lines.extend(["**依据文件**", ""])
            for file_item in files:
                lore = "lore" if file_item.get("lore_related") else "非 lore"
                lines.append(
                    f"- `{file_item.get('path', '')}` — "
                    f"{file_item.get('action', 'review')} / {lore}"
                    + (f" — {file_item.get('note', '')}" if file_item.get("note") else "")
                )
            lines.append("")
    return "\n".join(lines).rstrip() + "\n"


def render_issue_body(date_text: str, entries: list[dict], data_branch: str) -> str:
    counts = decision_counts(entries)
    rows = sorted(entries, key=lambda item: item.get("committer_date", ""))
    shown = rows[:MAX_ISSUE_TABLE_ROWS]
    lines = [
        f"## 上游审计 {date_text}",
        "",
        f"- 候选提交：{len(entries)}",
        f"- KEEP：{counts['KEEP']}",
        f"- REMOVE：{counts['REMOVE']}",
        f"- KEEP_FLAG：{counts['KEEP_FLAG']}",
        f"- REVIEW：{counts['REVIEW']}",
        "",
        f"完整报告：[{date_text}.md]({report_url(date_text, data_branch)})",
        f"台账：[ledger.json]({ledger_url(data_branch)})",
        "",
        "| 提交 | 作者 | 结论 | 状态 | 标题 |",
        "| --- | --- | --- | --- | --- |",
    ]
    for entry in shown:
        subject = link_upstream_issue_refs(entry.get("subject", "")).replace("|", "\\|").replace("\n", " ")
        author = str(entry.get("author", "")).replace("|", "\\|")
        lines.append(
            f"| [`{entry['sha'][:10]}`](https://github.com/{TG_REPO}/commit/{entry['sha']}) "
            f"| {author} | {entry.get('decision', 'REVIEW')} "
            f"| {entry.get('history_status', 'UNKNOWN')} | {subject} |"
        )
    if len(rows) > len(shown):
        lines.append("")
        lines.append(f"仅列出前 {len(shown)} 个，其余见完整报告。")
    lines.extend(
        [
            "",
            "> 自动初审结果，所有 `REMOVE`、`KEEP_FLAG` 和 `REVIEW` 都需要人工复核。",
        ]
    )
    return "\n".join(lines) + "\n"


def write_issue_files(data_dir: Path, date_text: str, entries: list[dict], data_branch: str) -> None:
    (data_dir / "issue-title.txt").write_text(f"[上游审计] {date_text}\n", encoding="utf-8")
    (data_dir / "issue-body.md").write_text(
        render_issue_body(date_text, entries, data_branch), encoding="utf-8"
    )


def audit_day(
    date_text: str,
    commits: list[dict],
    data_dir: Path,
    work_dir: Path,
    token: str | None,
    ledger: dict,
    force: bool,
    prepare_only: bool,
) -> tuple[bool, list[dict], int]:
    day_commits = [item for item in commits if item["audit_date"] == date_text]
    if not day_commits:
        print(f"[{date_text}] no candidate commits; nothing to do")
        return False, [], 0

    existing_by_sha = ledger["commits"]
    new_meta = [
        item
        for item in day_commits
        if force
        or item["sha"] not in existing_by_sha
        or existing_by_sha[item["sha"]].get("decision") not in {"KEEP", "REMOVE", "KEEP_FLAG", "REVIEW"}
    ]

    if new_meta:
        idle_commits, idle_files = idle_context(work_dir)
        print(f"[{date_text}] fetching details for {len(new_meta)} new commits")
        details_by_sha: dict[str, dict] = {}
        with ThreadPoolExecutor(max_workers=4) as pool:
            future_map = {
                pool.submit(fetch_commit_details, item["sha"], token): item["sha"]
                for item in new_meta
            }
            for future in as_completed(future_map):
                sha = future_map[future]
                details_by_sha[sha] = future.result()

        compact: list[dict] = []
        for item in new_meta:
            details = details_by_sha[item["sha"]]
            files = details.get("files") or []
            status, method = history_status(
                item["sha"], files, idle_commits, idle_files
            )
            item["history_status"] = status
            item["history_status_method"] = method
            compact.append(compact_commit(item, details))

        if prepare_only:
            preview_dir = data_dir / "previews"
            preview_dir.mkdir(parents=True, exist_ok=True)
            (preview_dir / f"{date_text}.json").write_text(
                json.dumps(
                    {
                        "date": date_text,
                        "commits": compact,
                        "history": {
                            item["sha"]: {
                                "status": item["history_status"],
                                "method": item["history_status_method"],
                            }
                            for item in new_meta
                        },
                    },
                    ensure_ascii=False,
                    indent=2,
                )
                + "\n",
                encoding="utf-8",
            )
            print(f"[{date_text}] prepare-only wrote {preview_dir / f'{date_text}.json'}")
            return True, [], 0

    if prepare_only:
        print(f"[{date_text}] all commits already audited; no new work")
        return True, [], 0

    usage_total: Counter = Counter()
    batch_count = 0
    if new_meta:
        batches = batch_commits(compact)
        print(f"[{date_text}] classifying {len(compact)} commits in {len(batches)} batches")
        system = system_prompt()
        for index, batch in enumerate(batches, start=1):
            batch_count += 1
            results, usage, _tries = classify_batch(date_text, index, batch, system)
            for key, value in usage.items():
                usage_total[key] += value
            result_by_sha = {item["sha"]: item for item in results}
            meta_by_sha = {entry["sha"]: entry for entry in new_meta}
            for item in batch:
                sha = item["sha"]
                meta = meta_by_sha.get(sha)
                if meta is None:
                    continue
                result = result_by_sha[sha]
                meta_entry = {
                    "sha": sha,
                    "short_sha": sha[:10],
                    "author": meta["author"],
                    "committer_date": meta["committer_iso"],
                    "audit_date": date_text,
                    "subject": meta["subject"],
                    "decision": result["decision"],
                    "confidence": result["confidence"],
                    "reason": result["reason"],
                    "keep_flag_reason": result["keep_flag_reason"],
                    "suggested_action": result["suggested_action"],
                    "files": result["files"],
                    "history_status": meta.get("history_status", "UNKNOWN"),
                    "history_status_method": meta.get("history_status_method", ""),
                    "model": os.environ.get("AUDIT_MODEL", DEFAULT_MODEL),
                    "audited_at": dt.datetime.now(UTC).isoformat(),
                    "batch": index,
                    "diff_truncated": item.get("diff_truncated", False),
                }
                previous_entry = ledger["commits"].get(sha) or {}
                if previous_entry.get("applied"):
                    meta_entry["applied"] = previous_entry["applied"]
                    meta_entry["history_status"] = "ALREADY_APPLIED"
                    meta_entry["history_status_method"] = previous_entry.get(
                        "history_status_method",
                        "cherry-pick applied in IdleStation main",
                    )
                    if previous_entry.get("applied_history"):
                        meta_entry["applied_history"] = previous_entry["applied_history"]
                if previous_entry.get("handled"):
                    meta_entry["handled"] = previous_entry["handled"]
                ledger["commits"][sha] = meta_entry
            print(f"[{date_text}] batch {index}/{len(batches)} done")

    day_entries = [ledger["commits"].get(item["sha"]) for item in day_commits]
    if any(entry is None for entry in day_entries):
        raise RuntimeError("ledger is missing an entry for a current candidate")
    day_entries_final = [entry for entry in day_entries if entry is not None]
    counts = decision_counts(day_entries_final)
    previous_day = ledger["audited_dates"].get(date_text, {})
    if new_meta:
        day_batches = batch_count
        day_usage = dict(usage_total)
    else:
        day_batches = previous_day.get("batches", 0)
        day_usage = previous_day.get("usage", {})

    report_dir = data_dir / "docs" / "upstream-audit" / "reports"
    report_dir.mkdir(parents=True, exist_ok=True)
    data_branch = os.environ.get("AUDIT_DATA_BRANCH", DEFAULT_DATA_BRANCH)
    (report_dir / f"{date_text}.md").write_text(
        render_report(date_text, day_entries_final, data_branch), encoding="utf-8"
    )
    write_issue_files(data_dir, date_text, day_entries_final, data_branch)

    ledger["audited_dates"][date_text] = {
        "total": len(day_entries_final),
        "decisions": counts,
        "report": f"docs/upstream-audit/reports/{date_text}.md",
        "audited_at": dt.datetime.now(UTC).isoformat(),
        "batches": day_batches,
        "usage": day_usage,
    }
    ledger["last_audited_date"] = max(ledger["audited_dates"].keys())
    save_ledger(data_dir, ledger)
    print(f"[{date_text}] report written; decisions={counts}")
    return True, day_entries_final, batch_count


def _is_ancestor(work_dir: Path, older: str, newer: str) -> bool:
    result = subprocess.run(
        ["git", "merge-base", "--is-ancestor", older, newer],
        cwd=str(work_dir),
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    return result.returncode == 0


def _object_exists(work_dir: Path, rev: str) -> bool:
    result = subprocess.run(
        ["git", "cat-file", "-e", f"{rev}^{{commit}}"],
        cwd=str(work_dir),
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    return result.returncode == 0


def resolve_commit(work_dir: Path, rev: str) -> str | None:
    """Resolve a SHA or branch name in the audit work repo to a full commit SHA."""
    candidates = [rev]
    if not rev.startswith("refs/") and not re.fullmatch(r"[0-9a-fA-F]{7,40}", rev):
        candidates.append(f"refs/remotes/idle/{rev}")
    for candidate in candidates:
        result = subprocess.run(
            ["git", "rev-parse", "--verify", "--quiet", f"{candidate}^{{commit}}"],
            cwd=str(work_dir),
            text=True,
            encoding="utf-8",
            errors="replace",
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
        )
        if result.returncode == 0:
            return result.stdout.strip()
    return None


def commit_subject(work_dir: Path, sha: str) -> str:
    return git(["show", "-s", "--format=%s", sha], work_dir).strip()


def commit_message(work_dir: Path, sha: str) -> str:
    return git(["show", "-s", "--format=%B", sha], work_dir)


def commit_patch_id(work_dir: Path, sha: str) -> str:
    """Stable patch id for one non-merge commit; empty when there is no patch."""
    try:
        diff = subprocess.run(
            ["git", "show", "--format=", "--patch", "--no-color", sha],
            cwd=str(work_dir),
            text=True,
            encoding="utf-8",
            errors="replace",
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            timeout=300,
        )
    except (OSError, subprocess.TimeoutExpired):
        return ""
    if diff.returncode != 0 or not diff.stdout.strip():
        return ""
    try:
        outcome = subprocess.run(
            ["git", "patch-id", "--stable"],
            cwd=str(work_dir),
            input=diff.stdout,
            text=True,
            encoding="utf-8",
            errors="replace",
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            timeout=300,
        )
    except (OSError, subprocess.TimeoutExpired):
        return ""
    if outcome.returncode != 0:
        return ""
    for line in outcome.stdout.splitlines():
        parts = line.split()
        if parts:
            return parts[0]
    return ""


def resolve_ledger_sha(ledger: dict, prefix: str) -> str | None:
    prefix = prefix.lower()
    matches = [sha for sha in ledger["commits"] if sha.lower().startswith(prefix)]
    return matches[0] if len(matches) == 1 else None


def choose_scan_base(work_dir: Path, ledger: dict, base: str | None, head: str) -> str | None:
    """Prefer the last scanned head when it is an older ancestor of the new base.

    This covers a canceled/skipped workflow run: the next push scans from the
    last recorded position instead of losing the previous push's commits.
    """
    if base and set(base) != {"0"} and _object_exists(work_dir, base):
        previous = (ledger.get("applied_scan") or {}).get("last_scanned_commit")
        if (
            previous
            and previous != base
            and _object_exists(work_dir, previous)
            and _is_ancestor(work_dir, previous, head)
            and _is_ancestor(work_dir, previous, base)
        ):
            return previous
        return base
    return None


def applied_commit_range(work_dir: Path, base: str | None, head: str) -> list[str]:
    """Return non-merge commits in base..head (oldest first)."""
    if base:
        raw = git(["rev-list", "--no-merges", "--reverse", f"{base}..{head}"], work_dir)
        return raw.split()
    # No usable base: scan the fetched window since AUDIT_START.
    raw = git(["log", "--no-merges", "--reverse", "--format=%H%x1f%cI", head], work_dir)
    commits: list[str] = []
    for line in raw.splitlines():
        parts = line.split("\x1f")
        if len(parts) != 2:
            continue
        sha, committer_iso = parts
        try:
            committed = dt.datetime.fromisoformat(committer_iso)
        except ValueError:
            continue
        if committed.tzinfo is None:
            committed = committed.replace(tzinfo=UTC)
        if committed.astimezone(UTC).date() >= AUDIT_START:
            commits.append(sha)
    return commits


def mark_entry_applied(
    entry: dict,
    local_sha: str,
    method: str,
    detected_at: str,
    run_url: str,
) -> bool:
    existing = entry.get("applied") or {}
    if existing.get("local_commit") == local_sha:
        return False
    if existing:
        entry.setdefault("applied_history", []).append(existing)
    entry["applied"] = {
        "status": "APPLIED",
        "local_commit": local_sha,
        "local_commit_short": local_sha[:10],
        "method": method,
        "detected_at": detected_at,
        "run_url": run_url,
    }
    entry["history_status"] = "ALREADY_APPLIED"
    if method == "direct-history":
        entry["history_status_method"] = (
            "commit is reachable from IdleStation main (applied ledger sync)"
        )
    else:
        entry["history_status_method"] = (
            f"cherry-pick applied in IdleStation main as {local_sha[:10]} ({method})"
        )
    return True


def match_applied_commit(
    work_dir: Path,
    ledger: dict,
    local_sha: str,
    patch_cache: dict[str, str],
) -> tuple[str | None, str]:
    if local_sha in ledger["commits"]:
        return local_sha, "direct-history"

    message = commit_message(work_dir, local_sha)
    marker = CHERRY_PICK_RE.search(message)
    if marker:
        upstream_sha = resolve_ledger_sha(ledger, marker.group(1))
        if upstream_sha:
            return upstream_sha, "cherry-pick-x"

    subject = commit_subject(work_dir, local_sha)
    candidates = [
        sha
        for sha, entry in ledger["commits"].items()
        if entry.get("subject") == subject and sha != local_sha
    ]
    if not candidates:
        return None, ""
    local_patch = commit_patch_id(work_dir, local_sha)
    if not local_patch:
        return None, ""
    matches: list[str] = []
    for upstream_sha in candidates:
        if upstream_sha not in patch_cache:
            patch_cache[upstream_sha] = commit_patch_id(work_dir, upstream_sha)
        if patch_cache[upstream_sha] == local_patch:
            matches.append(upstream_sha)
    if len(matches) == 1:
        return matches[0], "patch-id"
    if len(matches) > 1:
        print(
            f"warning: {local_sha[:10]} matches multiple ledger commits by patch-id: "
            + ", ".join(sha[:10] for sha in matches)
        )
    return None, ""


def sync_applied_commits(
    work_dir: Path,
    data_dir: Path,
    ledger: dict,
    base: str | None,
    head: str,
    run_url: str,
    dry_run: bool,
) -> int:
    resolved_head = resolve_commit(work_dir, head)
    if not resolved_head:
        raise RuntimeError(f"head {head} is not available in the audit work repo")
    head = resolved_head
    if base and set(base) != {"0"}:
        base = resolve_commit(work_dir, base) or base
    base = choose_scan_base(work_dir, ledger, base, head)
    if base is None:
        print(f"warning: no usable base; scanning fetched window since {AUDIT_START}")
    commits = applied_commit_range(work_dir, base, head)
    print(
        f"Applied-ledger scan: {len(commits)} non-merge commit(s) in "
        f"{base or 'window'}..{head}"
    )
    detected_at = dt.datetime.now(UTC).isoformat()
    patch_cache: dict[str, str] = {}
    updated_dates: set[str] = set()
    updated = 0
    for local_sha in commits:
        upstream_sha, method = match_applied_commit(work_dir, ledger, local_sha, patch_cache)
        if not upstream_sha:
            continue
        entry = ledger["commits"].get(upstream_sha)
        if entry is None:
            continue
        if mark_entry_applied(entry, local_sha, method, detected_at, run_url):
            updated += 1
            if entry.get("audit_date"):
                updated_dates.add(entry["audit_date"])
            print(
                f"  {upstream_sha[:10]} <- {local_sha[:10]} ({method}) "
                f"[{entry.get('decision', '?')}] {entry.get('subject', '')}"
            )
    if not updated:
        print("No applied-ledger updates")
        return 0

    data_branch = os.environ.get("AUDIT_DATA_BRANCH", DEFAULT_DATA_BRANCH)
    report_dir = data_dir / "docs" / "upstream-audit" / "reports"
    report_writes: list[tuple[Path, str]] = []
    for date_text in sorted(updated_dates):
        entries = [
            entry
            for entry in ledger["commits"].values()
            if entry.get("audit_date") == date_text
        ]
        report_writes.append(
            (report_dir / f"{date_text}.md", render_report(date_text, entries, data_branch))
        )

    if dry_run:
        print(
            f"Dry run: {updated} ledger entr{'y' if updated == 1 else 'ies'} would be updated"
        )
        return updated

    ledger["applied_scan"] = {
        "last_scanned_commit": head,
        "last_scanned_at": detected_at,
        "run_url": run_url,
    }
    report_dir.mkdir(parents=True, exist_ok=True)
    for path, text in report_writes:
        path.write_text(text, encoding="utf-8")
    save_ledger(data_dir, ledger)
    print(f"Updated {updated} ledger entr{'y' if updated == 1 else 'ies'}")
    return updated


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--date",
        help="Audit one UTC date (YYYY-MM-DD). Default: yesterday in UTC.",
    )
    parser.add_argument(
        "--data-dir",
        default=".upstream-audit-data",
        help="Directory used for the audit ledger and reports.",
    )
    parser.add_argument(
        "--work-dir",
        help="Temporary git repository directory. Default: a new temp directory.",
    )
    parser.add_argument("--force", action="store_true", help="Re-classify existing commits.")
    parser.add_argument(
        "--prepare-only",
        action="store_true",
        help="Only prepare compact batch input; do not call the LLM.",
    )
    parser.add_argument(
        "--sync-applied",
        action="store_true",
        help="Mark ledger commits applied when they are merged cherry-picks or direct history.",
    )
    parser.add_argument(
        "--base",
        help="Exclusive base commit for --sync-applied (default: last scanned or fetched window).",
    )
    parser.add_argument(
        "--head",
        default="refs/remotes/idle/main",
        help="Inclusive head ref/commit for --sync-applied (default: refs/remotes/idle/main).",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="For --sync-applied: compute updates and reports but do not save them.",
    )
    return parser.parse_args(argv)


def main(argv: list[str]) -> int:
    args = parse_args(argv)
    if args.sync_applied:
        data_dir = Path(args.data_dir).resolve()
        data_dir.mkdir(parents=True, exist_ok=True)
        work_dir = (
            Path(args.work_dir).resolve()
            if args.work_dir
            else Path(tempfile.mkdtemp(prefix="upstream-applied-git-"))
        )
        ensure_work_repo(work_dir)
        ledger = load_ledger(data_dir)
        sync_applied_commits(
            work_dir,
            data_dir,
            ledger,
            args.base,
            args.head or "refs/remotes/idle/main",
            os.environ.get("AUDIT_RUN_URL", ""),
            args.dry_run,
        )
        return 0
    if args.date:
        try:
            audit_date = dt.date.fromisoformat(args.date)
        except ValueError as exc:
            raise SystemExit(f"invalid --date: {args.date}: {exc}")
    else:
        audit_date = (dt.datetime.now(UTC).date() - dt.timedelta(days=1))
    today = dt.datetime.now(UTC).date()
    if audit_date < AUDIT_START:
        raise SystemExit(f"date {audit_date} is before audit start {AUDIT_START}")
    if audit_date > today:
        raise SystemExit(f"date {audit_date} is in the future")

    data_dir = Path(args.data_dir).resolve()
    data_dir.mkdir(parents=True, exist_ok=True)
    work_dir = (
        Path(args.work_dir).resolve()
        if args.work_dir
        else Path(tempfile.mkdtemp(prefix="upstream-audit-git-"))
    )

    print(f"Audit date: {audit_date} (UTC)")
    ensure_work_repo(work_dir)
    commits = candidate_commits(work_dir)
    print(f"TianGuan-only non-merge candidates since {AUDIT_START}: {len(commits)}")
    ledger = load_ledger(data_dir)
    token = os.environ.get("GITHUB_TOKEN")
    audit_day(
        audit_date.isoformat(),
        commits,
        data_dir,
        work_dir,
        token,
        ledger,
        args.force,
        args.prepare_only,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
