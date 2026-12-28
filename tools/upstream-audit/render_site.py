#!/usr/bin/env python3
"""Render the GitHub Pages audit site from the upstream audit ledger.

The ledger on automation/upstream-audit is the single source of truth: this
script does not call the model and does not modify ledger data. It writes a
self-contained static site (no external assets) for GitHub Pages.
"""

from __future__ import annotations

import argparse
import datetime as dt
import html
import json
import os
import shutil
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from day_status import day_status, is_done, is_handled  # noqa: E402

UPSTREAM_REPO = "TianguanStation/Tianguan13"
DEFAULT_REPO = "IdleStation13/Idle13"
DECISIONS = ("KEEP", "REMOVE", "KEEP_FLAG", "REVIEW")
STATUS_LABELS = {
    "ALREADY_APPLIED": ("已应用", "done"),
    "PARTIAL": ("部分存在", "warn"),
    "REMOVED": ("路径已移除", "warn"),
    "NOT_APPLIED": ("未应用", "pending"),
    "UNKNOWN": ("未知", "pending"),
}

CSS = """
:root{
  --bg:#f6f7f9;--panel:#fff;--text:#1f2328;--muted:#656d76;--border:#d0d7de;
  --accent:#0969da;--green:#1a7f37;--green-bg:#dafbe1;--red:#cf222e;
  --red-bg:#ffebe9;--amber:#9a6700;--amber-bg:#fff8c5;--blue:#0969da;
  --blue-bg:#ddf4ff;--purple:#8250df;--purple-bg:#fbefff;--gray-bg:#eaeef2;
}
*{box-sizing:border-box}
body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans SC","Microsoft YaHei",sans-serif;background:var(--bg);color:var(--text);line-height:1.55}
a{color:var(--accent);text-decoration:none}
a:hover{text-decoration:underline}
header.site{background:#24292f;color:#fff;padding:1rem 0}
.container{max-width:1180px;margin:0 auto;padding:0 1.25rem}
header.site .container{display:flex;gap:1.5rem;align-items:center;flex-wrap:wrap}
header.site a{color:#fff}
header.site .brand{font-weight:700;font-size:1.15rem;margin-right:auto}
nav a{margin-right:1rem;opacity:.92}
main{padding:1.5rem 0 3rem}
h1{font-size:1.6rem;margin:.2rem 0 1rem}
h2{font-size:1.25rem;margin:2rem 0 .75rem}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:.75rem;margin:1rem 0}
.card{background:var(--panel);border:1px solid var(--border);border-radius:8px;padding:.9rem 1rem}
.card .num{font-size:1.7rem;font-weight:700;line-height:1.2}
.card .label{color:var(--muted);font-size:.85rem}
.panel{background:var(--panel);border:1px solid var(--border);border-radius:8px;padding:1rem;margin:1rem 0;overflow-x:auto}
table{border-collapse:collapse;width:100%;font-size:.92rem}
th,td{padding:.45rem .6rem;border-bottom:1px solid var(--border);text-align:left;vertical-align:top}
th{font-weight:600;color:var(--muted);white-space:nowrap}
tr:last-child td{border-bottom:none}
.badge{display:inline-block;padding:.1rem .5rem;border-radius:999px;font-size:.8rem;font-weight:600;white-space:nowrap}
.badge-keep{background:var(--green-bg);color:var(--green)}
.badge-remove{background:var(--red-bg);color:var(--red)}
.badge-keep_flag{background:var(--amber-bg);color:var(--amber)}
.badge-review{background:var(--purple-bg);color:var(--purple)}
.badge-done{background:var(--green-bg);color:var(--green)}
.badge-pending{background:var(--gray-bg);color:var(--muted)}
.badge-warn{background:var(--amber-bg);color:var(--amber)}
.muted{color:var(--muted);font-size:.88rem}
code{background:var(--gray-bg);padding:.1rem .3rem;border-radius:4px;font-size:.9em}
.commit-card{background:var(--panel);border:1px solid var(--border);border-radius:8px;padding:1rem 1.1rem;margin:1rem 0}
.commit-card h3{margin:0 0 .4rem;font-size:1.05rem}
.commit-meta{display:flex;flex-wrap:wrap;gap:.35rem 1rem;color:var(--muted);font-size:.88rem;margin-bottom:.5rem}
.commit-status{margin:.5rem 0}
.block{margin:.55rem 0}
.block-label{font-weight:600;font-size:.88rem;color:var(--muted);display:block}
.entry-files{margin:.4rem 0 0;padding-left:1.2rem}
.entry-files li{margin:.15rem 0}
.bars{margin:.5rem 0}
.bar-row{display:flex;align-items:center;gap:.6rem;margin:.3rem 0;font-size:.88rem}
.bar-row .bar-label{width:6rem}
.bar-track{flex:1;background:var(--gray-bg);height:.75rem;border-radius:999px;overflow:hidden}
.bar-fill{height:100%;border-radius:999px}
.bar-fill.keep{background:var(--green)}
.bar-fill.remove{background:var(--red)}
.bar-fill.keep_flag{background:var(--amber)}
.bar-fill.review{background:var(--purple)}
.filters{display:flex;flex-wrap:wrap;gap:.75rem;align-items:end;margin:.5rem 0 1rem}
.filters label{display:flex;flex-direction:column;font-size:.82rem;color:var(--muted);gap:.2rem}
.filters input,.filters select{padding:.4rem .5rem;border:1px solid var(--border);border-radius:6px;font-size:.9rem;background:#fff;color:var(--text);min-width:9rem}
footer{border-top:1px solid var(--border);color:var(--muted);font-size:.85rem;padding:1.25rem 0}
"""


def esc(value: object) -> str:
    if value is None:
        return ""
    return html.escape(str(value), quote=True)


def multiline(value: object) -> str:
    text = esc(value)
    return text.replace("\n", "<br>") or "—"


def decision_badge(decision: str) -> str:
    value = decision or "REVIEW"
    cls = value.lower()
    return f'<span class="badge badge-{esc(cls)}">{esc(value)}</span>'


def status_key(entry: dict) -> str:
    if is_handled(entry):
        return "handled"
    if isinstance(entry.get("applied"), dict):
        return "applied"
    return str(entry.get("history_status") or "UNKNOWN")


def status_badge(entry: dict) -> str:
    decision = str(entry.get("decision") or "REVIEW")
    applied = entry.get("applied")
    hs = str(entry.get("history_status") or "UNKNOWN")
    method = esc(entry.get("history_status_method") or "")
    if is_handled(entry):
        handled = entry.get("handled") or {}
        by = handled.get("by") or ""
        note = handled.get("note") or ""
        extra = f" · 标记 {esc(by)}" + (f"（{esc(note)}）" if note else "")
        return (
            '<span class="badge badge-done">已处理 · 测试通过</span> '
            f'<span class="muted">{esc(hs)} · {method}{extra}</span>'
        )
    if isinstance(applied, dict):
        local = applied.get("local_commit_short") or str(applied.get("local_commit") or "")[:10]
        verb = esc(applied.get("method") or "")
        if decision == "KEEP":
            return (
                '<span class="badge badge-done">已应用 · 回移</span> '
                f'<span class="muted">本地 <code>{esc(local)}</code> · {verb}</span>'
            )
        return (
            '<span class="badge badge-warn">已回移 · 待处理标记</span> '
            f'<span class="muted">本地 <code>{esc(local)}</code> · {verb}</span>'
        )
    if decision != "KEEP":
        return (
            '<span class="badge badge-warn">未标记处理</span> '
            f'<span class="muted">{esc(hs)} · {method}</span>'
        )
    label, cls = STATUS_LABELS.get(hs, (hs, "pending"))
    suffix = f' <span class="muted">{esc(hs)} · {method}</span>' if method else f' <span class="muted">{esc(hs)}</span>'
    return f'<span class="badge badge-{cls}">{esc(label)}</span>{suffix}'


def commit_url(sha: str) -> str:
    return f"https://github.com/{UPSTREAM_REPO}/commit/{esc(sha)}"


def local_commit_url(repo: str, sha: str) -> str:
    return f"https://github.com/{esc(repo)}/commit/{esc(sha)}"


def page_shell(
    title: str,
    root: str,
    body: str,
    generated_at: str,
    data_branch: str,
    active: str = "",
) -> str:
    def nav_link(href: str, label: str, key: str) -> str:
        style = ' style="font-weight:700"' if key == active else ""
        return f'<a href="{root}{href}"{style}>{label}</a>'

    nav = "".join(
        [
            nav_link("index.html", "总览", "index"),
            nav_link("commits.html", "全部提交", "commits"),
            nav_link("i18n/", "本地化校对台", "i18n"),
            nav_link("ledger.json", "原始台账 JSON", "ledger"),
        ]
    )
    return f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)} · Idle Station 上游审计</title>
<style>{CSS}</style>
</head>
<body>
<header class="site">
  <div class="container">
    <a class="brand" href="{root}index.html">Idle Station · 上游审计</a>
    <nav>{nav}</nav>
  </div>
</header>
<main>
  <div class="container">
{body}
  </div>
</main>
<footer>
  <div class="container">
    自动生成于 {esc(generated_at)} · 数据源 <code>{esc(data_branch)}</code> ·
    静态页面由 <code>tools/upstream-audit/render_site.py</code> 从 ledger.json 生成 ·
    <a href="{root}ledger.json">原始台账</a>
  </div>
</footer>
</body>
</html>
"""


def cards(items: list[tuple[str, str]]) -> str:
    inner = "".join(
        f'<div class="card"><div class="num">{esc(num)}</div><div class="label">{esc(label)}</div></div>'
        for num, label in items
    )
    return f'<div class="cards">{inner}</div>'


def decision_bars(counts: Counter, total: int) -> str:
    rows = []
    for decision in DECISIONS:
        count = counts.get(decision, 0)
        pct = (count / total * 100) if total else 0
        rows.append(
            f'<div class="bar-row"><span class="bar-label">{esc(decision)}</span>'
            f'<div class="bar-track"><div class="bar-fill {decision.lower()}" style="width:{pct:.1f}%"></div></div>'
            f'<span class="muted">{count}</span></div>'
        )
    return '<div class="bars">' + "".join(rows) + "</div>"


def git_head(data_dir: Path) -> dict | None:
    try:
        def git(*args: str) -> str:
            result = subprocess.run(
                ["git", "-C", str(data_dir), *args],
                text=True,
                encoding="utf-8",
                errors="replace",
                stdout=subprocess.PIPE,
                stderr=subprocess.DEVNULL,
                timeout=30,
            )
            return result.stdout.strip() if result.returncode == 0 else ""

        sha = git("rev-parse", "HEAD")
        if not sha:
            return None
        return {
            "sha": sha,
            "short": sha[:10],
            "subject": git("show", "-s", "--format=%s", "HEAD"),
            "date": git("show", "-s", "--format=%cI", "HEAD"),
        }
    except (OSError, subprocess.TimeoutExpired):
        return None


def applied_detail(entry: dict, repo: str) -> str:
    applied = entry.get("applied")
    if not isinstance(applied, dict):
        return ""
    local_full = str(applied.get("local_commit") or "")
    local_short = applied.get("local_commit_short") or local_full[:10]
    local_link = local_commit_url(repo, local_full) if local_full else ""
    run_url = applied.get("run_url") or ""
    run_html = (
        f' · <a href="{esc(run_url)}" target="_blank" rel="noopener">workflow run</a>'
        if run_url
        else ""
    )
    detected = applied.get("detected_at") or ""
    return (
        '<div class="block"><span class="block-label">应用记录</span>'
        f'本地提交 <a href="{esc(local_link)}" target="_blank" rel="noopener"><code>{esc(local_short)}</code></a>'
        f'（{esc(applied.get("method") or "")}） · 检测时间 {esc(detected)}{run_html}'
        "</div>"
    )


def entry_card(entry: dict, repo: str) -> str:
    sha = str(entry.get("sha") or "")
    short = entry.get("short_sha") or sha[:10]
    subject = entry.get("subject") or "(无标题)"
    parts = [
        f'<article class="commit-card" id="{esc(sha)}">',
        f'<h3>{decision_badge(str(entry.get("decision") or "REVIEW"))} {esc(subject)}</h3>',
        '<div class="commit-meta">',
        f'<span>Commit：<a href="{esc(commit_url(sha))}" target="_blank" rel="noopener"><code>{esc(short)}</code></a></span>',
        f'<span>作者：{esc(entry.get("author") or "")}</span>',
        f'<span>提交时间：{esc(entry.get("committer_date") or "")}</span>',
        f'<span>置信度：{esc(entry.get("confidence", 0))}</span>',
        "</div>",
        f'<div class="commit-status">{status_badge(entry)}</div>',
        applied_detail(entry, repo),
        f'<div class="block"><span class="block-label">理由</span>{multiline(entry.get("reason") or "")}</div>',
    ]
    if entry.get("keep_flag_reason"):
        parts.append(
            f'<div class="block"><span class="block-label">KEEP_FLAG 原因</span>{multiline(entry["keep_flag_reason"])}</div>'
        )
    if entry.get("suggested_action"):
        parts.append(
            f'<div class="block"><span class="block-label">建议动作</span>{multiline(entry["suggested_action"])}</div>'
        )
    files = entry.get("files") or []
    if files:
        items = []
        for file_item in files:
            if not isinstance(file_item, dict):
                continue
            lore = "lore" if file_item.get("lore_related") else "非 lore"
            note = file_item.get("note") or ""
            note_html = f' — {esc(note)}' if note else ""
            items.append(
                f'<li><code>{esc(file_item.get("path") or "")}</code> — '
                f'{esc(file_item.get("action") or "review")} / {lore}{note_html}</li>'
            )
        parts.append(
            f'<details><summary>依据文件（{len(items)}）</summary><ul class="entry-files">'
            + "".join(items)
            + "</ul></details>"
        )
    parts.append("</article>")
    return "\n".join(parts)


def render_index(
    entries: list[dict],
    ledger: dict,
    data_dir: Path,
    generated_at: str,
    repo: str,
    data_branch: str,
) -> str:
    total = len(entries)
    decisions = Counter(str(e.get("decision") or "REVIEW") for e in entries)
    done = sum(1 for e in entries if is_done(e))
    explicit = sum(1 for e in entries if isinstance(e.get("applied"), dict))
    handled_count = sum(1 for e in entries if is_handled(e))
    by_date: dict[str, list[dict]] = defaultdict(list)
    for entry in entries:
        by_date[str(entry.get("audit_date") or "unknown")].append(entry)
    dates = sorted(set(by_date) | set((ledger.get("audited_dates") or {}).keys()), reverse=True)

    head = git_head(data_dir)
    head_html = (
        f'台账提交 <a href="{esc(local_commit_url(repo, head["sha"]))}" target="_blank" rel="noopener">'
        f'<code>{esc(head["short"])}</code></a> · {esc(head.get("subject") or "")}'
        if head
        else "台账提交信息不可用"
    )
    scan = ledger.get("applied_scan") if isinstance(ledger.get("applied_scan"), dict) else {}
    scan_parts = []
    if scan.get("last_scanned_commit"):
        scan_parts.append(
            f'上次扫描 <a href="{esc(local_commit_url(repo, scan["last_scanned_commit"]))}" target="_blank" rel="noopener">'
            f'<code>{esc(str(scan["last_scanned_commit"])[:10])}</code></a>'
        )
    if scan.get("last_scanned_at"):
        scan_parts.append(esc(scan["last_scanned_at"]))
    if scan.get("run_url"):
        scan_parts.append(f'<a href="{esc(scan["run_url"])}" target="_blank" rel="noopener">workflow run</a>')
    scan_html = " · ".join(scan_parts) if scan_parts else "暂无回移扫描记录"

    day_rows = []
    for date in dates:
        day_entries = by_date.get(date, [])
        evaluation = day_status(day_entries)
        d_decisions = evaluation["decisions"]
        issue_badge = (
            '<span class="badge badge-done">可自动关闭</span>'
            if evaluation["closable"]
            else '<span class="badge badge-pending">保持开启</span>'
        )
        reasons = "；".join(evaluation["reasons"])
        day_rows.append(
            "<tr>"
            f'<td><a href="days/{esc(date)}.html">{esc(date)}</a></td>'
            f'<td>{evaluation["total"]}</td><td>{evaluation["done"]}</td>'
            f'<td>{evaluation["applied"]}</td><td>{evaluation["handled"]}</td><td>{evaluation["pending"]}</td>'
            f'<td>{d_decisions.get("KEEP", 0)}</td><td>{d_decisions.get("REMOVE", 0)}</td>'
            f'<td>{d_decisions.get("KEEP_FLAG", 0)}</td><td>{d_decisions.get("REVIEW", 0)}</td>'
            f'<td title="{esc(reasons)}">{issue_badge}</td>'
            "</tr>"
        )
    days_table = (
        '<div class="panel"><table><thead><tr>'
        "<th>审计日</th><th>提交</th><th>已完成</th><th>自动回移</th><th>显式标记</th><th>未完成</th>"
        "<th>KEEP</th><th>REMOVE</th><th>KEEP_FLAG</th><th>REVIEW</th><th>Issue</th>"
        "</tr></thead><tbody>" + "".join(day_rows) + "</tbody></table></div>"
        if day_rows
        else '<div class="panel muted">暂无审计记录</div>'
    )

    applied_entries = [e for e in entries if isinstance(e.get("applied"), dict)]
    applied_entries.sort(
        key=lambda e: str((e.get("applied") or {}).get("detected_at") or e.get("committer_date") or ""),
        reverse=True,
    )
    applied_rows = []
    for entry in applied_entries[:25]:
        applied = entry.get("applied") or {}
        local_full = str(applied.get("local_commit") or "")
        date = str(entry.get("audit_date") or "")
        applied_rows.append(
            "<tr>"
            f'<td><a href="days/{esc(date)}.html">{esc(date)}</a></td>'
            f'<td><a href="{esc(commit_url(str(entry.get("sha") or "")))}" target="_blank" rel="noopener">'
            f'<code>{esc(entry.get("short_sha") or str(entry.get("sha") or "")[:10])}</code></a></td>'
            f'<td>{esc(entry.get("subject") or "")}</td>'
            f'<td><a href="{esc(local_commit_url(repo, local_full))}" target="_blank" rel="noopener">'
            f'<code>{esc(applied.get("local_commit_short") or local_full[:10])}</code></a></td>'
            f'<td>{esc(applied.get("method") or "")}</td>'
            f'<td>{esc(applied.get("detected_at") or "")}</td>'
            "</tr>"
        )
    applied_table = (
        '<div class="panel"><table><thead><tr>'
        "<th>审计日</th><th>上游提交</th><th>标题</th><th>本地提交</th><th>方法</th><th>检测时间</th>"
        "</tr></thead><tbody>" + "".join(applied_rows) + "</tbody></table></div>"
        if applied_rows
        else '<div class="panel muted">暂无自动回移记录</div>'
    )

    body = f"""
<h1>上游审计总览</h1>
<p class="muted">
  数据源分支 <code>{esc(data_branch)}</code> · 最近审计日 <code>{esc(ledger.get("last_audited_date") or "-")}</code> ·
  开始日期 <code>{esc(ledger.get("start_date") or "-")}</code><br>
  {head_html}<br>
  回移扫描：{scan_html}
</p>
{cards([
    (str(total), "提交总数"),
    (str(done), "已完成"),
    (str(explicit), "自动回移"),
    (str(handled_count), "显式标记"),
    (str(total - done), "未完成"),
    (str(len(dates)), "审计日数"),
])}
<h2>结论分布</h2>
<div class="panel">
{decision_bars(decisions, total)}
<p class="muted">“已完成” = KEEP 的 history_status 为 ALREADY_APPLIED 或有 applied 回移记录，或任意提交带有显式 handled=DONE 标记；KEEP_FLAG / REMOVE / REVIEW 即使有回移记录也必须显式标记后才算最终完成。全 REMOVE 的日期即使未应用也会关闭。</p>
</div>
<h2>每日审计</h2>
{days_table}
<h2>最近回移记录</h2>
{applied_table}
"""
    return page_shell("上游审计总览", "", body, generated_at, data_branch, active="index")


def render_day(
    date: str,
    entries: list[dict],
    ledger: dict,
    generated_at: str,
    repo: str,
    data_branch: str,
) -> str:
    entries = sorted(entries, key=lambda e: str(e.get("committer_date") or ""))
    evaluation = day_status(entries)
    decisions = evaluation["decisions"]
    cards_html = cards(
        [
            (str(evaluation["total"]), "当日提交"),
            (str(evaluation["done"]), "已完成"),
            (str(evaluation["applied"]), "自动回移"),
            (str(evaluation["handled"]), "显式标记"),
            (str(evaluation["pending"]), "未完成"),
            (str(decisions.get("KEEP", 0)), "KEEP"),
            (str(decisions.get("REMOVE", 0)), "REMOVE"),
            (str(decisions.get("KEEP_FLAG", 0)), "KEEP_FLAG"),
            (str(decisions.get("REVIEW", 0)), "REVIEW"),
        ]
    )
    if evaluation["closable"]:
        issue_html = (
            '<span class="badge badge-done">可自动关闭</span> '
            f'<span class="muted">{esc(evaluation.get("close_reason") or "全部提交均已应用")}</span>'
        )
    else:
        reasons = "；".join(evaluation["reasons"]) or "存在未完成项"
        issue_html = (
            '<span class="badge badge-pending">保持开启</span> '
            f'<span class="muted">{esc(reasons)}</span>'
        )
    body = f"""
<p><a href="../index.html">← 返回总览</a></p>
<h1>上游审计 · {esc(date)}</h1>
<p class="muted">数据来自 <code>{esc(data_branch)}</code> 的 ledger.json；本页随台账回移状态自动刷新。</p>
<div class="panel"><strong>Issue 自动关闭：</strong>{issue_html}</div>
{cards_html}
{''.join(entry_card(e, repo) for e in entries) if entries else '<div class="panel muted">该审计日暂无提交记录</div>'}
"""
    return page_shell(f"上游审计 {date}", "../", body, generated_at, data_branch)


def render_commits(
    entries: list[dict],
    generated_at: str,
    repo: str,
    data_branch: str,
) -> str:
    entries = sorted(
        entries,
        key=lambda e: (str(e.get("audit_date") or ""), str(e.get("committer_date") or "")),
        reverse=True,
    )
    dates = sorted({str(e.get("audit_date") or "unknown") for e in entries}, reverse=True)
    statuses = sorted({status_key(e) for e in entries})
    option_decisions = "".join(f'<option value="{esc(d)}">{esc(d)}</option>' for d in DECISIONS)
    option_statuses = "".join(f'<option value="{esc(s)}">{esc(s)}</option>' for s in statuses)
    option_dates = "".join(f'<option value="{esc(d)}">{esc(d)}</option>' for d in dates)

    rows = []
    for entry in entries:
        sha = str(entry.get("sha") or "")
        short = entry.get("short_sha") or sha[:10]
        decision = str(entry.get("decision") or "REVIEW")
        sk = status_key(entry)
        date = str(entry.get("audit_date") or "")
        applied = entry.get("applied") if isinstance(entry.get("applied"), dict) else {}
        local_full = str(applied.get("local_commit") or "")
        local_cell = (
            f'<a href="{esc(local_commit_url(repo, local_full))}" target="_blank" rel="noopener">'
            f'<code>{esc(applied.get("local_commit_short") or local_full[:10])}</code></a>'
            if local_full
            else "—"
        )
        search = " ".join(
            [
                sha,
                short,
                str(entry.get("subject") or ""),
                str(entry.get("author") or ""),
                local_full,
            ]
        ).lower()
        rows.append(
            f'<tr data-decision="{esc(decision)}" data-status="{esc(sk)}" '
            f'data-date="{esc(date)}" data-search="{esc(search)}">'
            f'<td><a href="days/{esc(date)}.html">{esc(date)}</a></td>'
            f'<td><a href="{esc(commit_url(sha))}" target="_blank" rel="noopener"><code>{esc(short)}</code></a></td>'
            f'<td>{esc(entry.get("subject") or "")}</td>'
            f'<td>{decision_badge(decision)}</td>'
            f'<td>{status_badge(entry)}</td>'
            f'<td>{local_cell}</td>'
            "</tr>"
        )
    body = f"""
<h1>全部提交</h1>
<p class="muted">共 {len(entries)} 个上游提交；可按结论、状态、日期与关键字筛选。</p>
<div class="filters">
  <label>搜索<input id="q" type="search" placeholder="SHA / 标题 / 作者 / 本地提交"></label>
  <label>结论<select id="f-decision"><option value="">全部</option>{option_decisions}</select></label>
  <label>状态<select id="f-status"><option value="">全部</option>{option_statuses}</select></label>
  <label>审计日<select id="f-date"><option value="">全部</option>{option_dates}</select></label>
</div>
<div class="panel">
<table id="commits-table"><thead><tr>
<th>审计日</th><th>上游提交</th><th>标题</th><th>结论</th><th>应用状态</th><th>本地提交</th>
</tr></thead><tbody>
{''.join(rows)}
</tbody></table>
</div>
<script>
(function () {{
  var rows = Array.prototype.slice.call(document.querySelectorAll('#commits-table tbody tr'));
  var q = document.getElementById('q');
  var dec = document.getElementById('f-decision');
  var st = document.getElementById('f-status');
  var dt = document.getElementById('f-date');
  function apply() {{
    var text = (q.value || '').trim().toLowerCase();
    rows.forEach(function (row) {{
      var ok = (!text || row.dataset.search.indexOf(text) !== -1) &&
        (!dec.value || row.dataset.decision === dec.value) &&
        (!st.value || row.dataset.status === st.value) &&
        (!dt.value || row.dataset.date === dt.value);
      row.style.display = ok ? '' : 'none';
    }});
  }}
  [q, dec, st, dt].forEach(function (el) {{ el.addEventListener('input', apply); }});
}})();
</script>
"""
    return page_shell("全部提交", "", body, generated_at, data_branch, active="commits")


def generate_site(data_dir: Path, out_dir: Path, repo: str, data_branch: str) -> int:
    ledger_path = data_dir / "docs" / "upstream-audit" / "ledger.json"
    if not ledger_path.exists():
        raise SystemExit(f"ledger not found: {ledger_path}")
    with ledger_path.open("r", encoding="utf-8") as handle:
        ledger = json.load(handle)

    commits = ledger.get("commits") or {}
    entries = [entry for entry in commits.values() if isinstance(entry, dict)]
    entries.sort(key=lambda e: (str(e.get("audit_date") or ""), str(e.get("committer_date") or "")))

    if out_dir.exists():
        shutil.rmtree(out_dir)
    (out_dir / "days").mkdir(parents=True)
    generated_at = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

    (out_dir / "index.html").write_text(
        render_index(entries, ledger, data_dir, generated_at, repo, data_branch), encoding="utf-8"
    )
    (out_dir / "commits.html").write_text(
        render_commits(entries, generated_at, repo, data_branch), encoding="utf-8"
    )

    by_date: dict[str, list[dict]] = defaultdict(list)
    for entry in entries:
        by_date[str(entry.get("audit_date") or "unknown")].append(entry)
    all_dates = sorted(set(by_date) | set((ledger.get("audited_dates") or {}).keys()))
    for date in all_dates:
        (out_dir / "days" / f"{date}.html").write_text(
            render_day(date, by_date.get(date, []), ledger, generated_at, repo, data_branch),
            encoding="utf-8",
        )

    shutil.copyfile(ledger_path, out_dir / "ledger.json")
    print(
        f"Rendered site: {len(entries)} commits, {len(all_dates)} audit days -> {out_dir}"
    )
    return 0


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--data-dir",
        required=True,
        help="Checkout of automation/upstream-audit containing docs/upstream-audit/ledger.json.",
    )
    parser.add_argument("--out", required=True, help="Output directory for the static site.")
    parser.add_argument(
        "--repo",
        default=os.environ.get("GITHUB_REPOSITORY", DEFAULT_REPO),
        help="IdleStation repository (owner/name) used for local commit links.",
    )
    parser.add_argument(
        "--data-branch",
        default=os.environ.get("AUDIT_DATA_BRANCH", "automation/upstream-audit"),
        help="Data branch label shown on the site.",
    )
    return parser.parse_args(argv)


def main(argv: list[str]) -> int:
    args = parse_args(argv)
    return generate_site(
        Path(args.data_dir).resolve(),
        Path(args.out).resolve(),
        args.repo,
        args.data_branch,
    )


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
