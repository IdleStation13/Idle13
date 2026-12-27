#!/usr/bin/env python3
"""Shared day-level status rules for the upstream audit ledger.

A day is auto-closable when every commit in that day is done (history_status
ALREADY_APPLIED or an applied cherry-pick record), regardless of decision.
A day whose commits are all REMOVE is also closable even when unapplied,
because REMOVE commits are not meant to be backported. Any other day with an
unapplied commit stays open.
"""

from __future__ import annotations

from collections import Counter

DECISIONS = ("KEEP", "REMOVE", "KEEP_FLAG", "REVIEW")


def is_done(entry: dict) -> bool:
    return bool(entry.get("applied")) or entry.get("history_status") == "ALREADY_APPLIED"


def day_status(entries: list[dict]) -> dict:
    total = len(entries)
    decisions = Counter(str(e.get("decision") or "REVIEW") for e in entries)
    done = sum(1 for e in entries if is_done(e))
    applied = sum(1 for e in entries if isinstance(e.get("applied"), dict))
    pending = total - done
    pending_by_decision = Counter(
        str(e.get("decision") or "REVIEW") for e in entries if not is_done(e)
    )
    reasons: list[str] = []
    for key in DECISIONS:
        count = pending_by_decision.get(key, 0)
        if count:
            reasons.append(f"{count} 个 {key} 未应用")

    all_done = total > 0 and pending == 0
    all_remove = total > 0 and decisions.get("REMOVE", 0) == total
    closable = all_done or all_remove
    if all_done:
        close_reason = "全部提交均已应用"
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
        "decisions": {key: decisions.get(key, 0) for key in DECISIONS},
        "reasons": reasons,
    }


def day_issue_body(date_text: str, entries: list[dict], site_url: str = "") -> str:
    status = day_status(entries)
    if status["closable"]:
        text = f"该审计日（{date_text}）{status['close_reason']}，自动关闭。"
    else:
        reasons = "、".join(status["reasons"]) or "存在未完成项"
        text = f"该审计日（{date_text}）暂不满足自动关闭条件：{reasons}。"
    if site_url:
        text += f"\n\n查看页：{site_url.rstrip('/')}/days/{date_text}.html"
    return text
