#!/usr/bin/env python3
"""Shared day-level status rules for the upstream audit ledger.

Boundary: audit days before 2026-12-26 are inherited TianGuan history. Their
history_status heuristic (ALREADY_APPLIED / PARTIAL / REMOVED) is not evidence
that the Idle Station project handled them.

Completion rules:
- An explicit ``handled`` marker (status DONE) makes any commit done on any
  date, regardless of decision. It means "tested and accepted; unlikely to be
  changed again".
- Otherwise a KEEP commit is auto-done only when its history_status is
  ALREADY_APPLIED (or it has an applied record); KEEP with PARTIAL/REMOVED is
  not auto-done.
- KEEP_FLAG / REMOVE / REVIEW require an explicit handled marker, even after a
  2026-12-26 backport (an applied record alone is not final completion).
- A day whose commits are all REMOVE is closable even without markers, because
  REMOVE commits are not meant to be backported.
- Otherwise a day is closable only when every commit is done.
"""

from __future__ import annotations

from collections import Counter

DECISIONS = ("KEEP", "REMOVE", "KEEP_FLAG", "REVIEW")
INHERITED_BEFORE = "2026-12-26"


def is_handled(entry: dict) -> bool:
    handled = entry.get("handled")
    return isinstance(handled, dict) and handled.get("status") == "DONE"


def is_done(entry: dict) -> bool:
    if is_handled(entry):
        return True
    decision = str(entry.get("decision") or "REVIEW")
    if decision == "KEEP":
        return (
            entry.get("history_status") == "ALREADY_APPLIED"
            or isinstance(entry.get("applied"), dict)
        )
    return False


def day_status(entries: list[dict]) -> dict:
    total = len(entries)
    decisions = Counter(str(e.get("decision") or "REVIEW") for e in entries)
    done = sum(1 for e in entries if is_done(e))
    applied = sum(1 for e in entries if isinstance(e.get("applied"), dict))
    handled = sum(1 for e in entries if is_handled(e))
    pending = total - done
    pending_by_decision = Counter(
        str(e.get("decision") or "REVIEW") for e in entries if not is_done(e)
    )
    reasons: list[str] = []
    for key in DECISIONS:
        count = pending_by_decision.get(key, 0)
        if count:
            label = "未应用" if key == "KEEP" else "未标记处理"
            reasons.append(f"{count} 个 {key} {label}")

    all_done = total > 0 and pending == 0
    all_remove = total > 0 and decisions.get("REMOVE", 0) == total
    closable = all_done or all_remove
    if all_done:
        close_reason = "全部提交均已完成"
    elif all_remove:
        close_reason = "当天全部为 REMOVE（无需回移）"
    else:
        close_reason = ""
    return {
        "closable": closable,
        "close_reason": close_reason,
        "total": total,
        "done": done,
        "pending": pending,
        "applied": applied,
        "handled": handled,
        "decisions": {key: decisions.get(key, 0) for key in DECISIONS},
        "reasons": reasons,
    }


def day_issue_body(date_text: str, entries: list[dict], site_url: str = "") -> str:
    status = day_status(entries)
    if status["closable"]:
        if status["close_reason"] == "当天全部为 REMOVE（无需回移）":
            detail = "当天全部为 REMOVE（无需回移）"
        else:
            detail = "全部提交均已完成（KEEP 已应用或提交已显式标记处理）"
        text = f"该审计日（{date_text}）{detail}，自动关闭。"
    else:
        reasons = "、".join(status["reasons"]) or "存在未完成项"
        text = f"该审计日（{date_text}）暂不满足自动关闭条件：{reasons}。"
    if site_url:
        text += f"\n\n查看页：{site_url.rstrip('/')}/days/{date_text}.html"
    return text
