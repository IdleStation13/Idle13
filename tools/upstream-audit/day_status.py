#!/usr/bin/env python3
"""Shared day-level status rules for the upstream audit ledger.

A day is auto-closable only when every commit is a KEEP and every commit is
done (history_status ALREADY_APPLIED or an applied cherry-pick record). All
other days stay open with explicit reasons.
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
    pending_keep = sum(
        1
        for e in entries
        if str(e.get("decision") or "REVIEW") == "KEEP" and not is_done(e)
    )
    reasons: list[str] = []
    if pending_keep:
        reasons.append(f"{pending_keep} 个 KEEP 未应用")
    if decisions.get("REMOVE", 0):
        reasons.append(f"{decisions['REMOVE']} 个 REMOVE")
    if decisions.get("KEEP_FLAG", 0):
        reasons.append(f"{decisions['KEEP_FLAG']} 个 KEEP_FLAG")
    if decisions.get("REVIEW", 0):
        reasons.append(f"{decisions['REVIEW']} 个 REVIEW")

    closable = total > 0 and decisions.get("KEEP", 0) == total and done == total
    return {
        "closable": closable,
        "total": total,
        "done": done,
        "pending": total - done,
        "applied": applied,
        "decisions": {key: decisions.get(key, 0) for key in DECISIONS},
        "pending_keep": pending_keep,
        "reasons": reasons,
    }


def day_issue_body(date_text: str, entries: list[dict], site_url: str = "") -> str:
    status = day_status(entries)
    if status["closable"]:
        text = (
            f"该审计日（{date_text}）全部提交均为 KEEP 且已应用"
            "（history_status=ALREADY_APPLIED 或已有自动回移记录），自动关闭。"
        )
    else:
        reasons = "、".join(status["reasons"]) or "存在未完成项"
        text = f"该审计日（{date_text}）暂不满足自动关闭条件：{reasons}。"
    if site_url:
        text += f"\n\n查看页：{site_url.rstrip('/')}/days/{date_text}.html"
    return text
