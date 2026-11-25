#!/usr/bin/env python3
"""
Lightweight local server for RRB Station Master Prep.
Serves workspace HTML lessons/assets on 127.0.0.1:8765 and persists
completed assessment JSON payloads to records/, learning-records/,
review-queue.json, and 06_Daily_Progress_and_Error_Log.md.
Zero external dependencies (Python standard library only).
"""

import argparse
import datetime as dt
import functools
import http.server
import json
import re
import socketserver
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RECORDS_DIR = ROOT / "records"
LR_DIR = ROOT / "learning-records"
REVIEW_QUEUE_PATH = ROOT / "review-queue.json"
PROGRESS_LOG_PATH = ROOT / "06_Daily_Progress_and_Error_Log.md"


def slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9-]+", "-", text.lower()).strip("-") or "session"


def next_lr_number() -> str:
    LR_DIR.mkdir(parents=True, exist_ok=True)
    nums = []
    for f in LR_DIR.glob("*.md"):
        m = re.match(r"^(\d{4})-", f.name)
        if m:
            nums.append(int(m.group(1)))
    return f"{(max(nums) + 1) if nums else 1:04d}"


def update_review_queue(payload: dict) -> None:
    if not payload.get("scheduleReview"):
        return
    queue = {}
    if REVIEW_QUEUE_PATH.exists():
        try:
            queue = json.loads(REVIEW_QUEUE_PATH.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            queue = {}

    slug = slugify(payload.get("topicSlug", "topic"))
    today = dt.date.fromisoformat(payload["date"])
    intervals = [1, 3, 7, 14]
    entry = queue.get(slug, {"intervalIndex": 0, "status": "active"})

    if payload.get("mode") == "review":
        if payload.get("accuracyPct", 0) >= 75:
            idx = min(entry.get("intervalIndex", 0) + 1, len(intervals))
            if idx >= len(intervals):
                entry.update({"intervalIndex": idx, "status": "retained", "nextDue": None})
            else:
                entry.update({
                    "intervalIndex": idx,
                    "status": "active",
                    "nextDue": (today + dt.timedelta(days=intervals[idx])).isoformat(),
                })
        else:
            entry.update({
                "intervalIndex": 0,
                "status": "lapsed",
                "nextDue": (today + dt.timedelta(days=1)).isoformat(),
            })
    else:
        entry = {
            "topic": payload.get("title", slug),
            "intervalIndex": 0,
            "status": "active",
            "nextDue": (today + dt.timedelta(days=1)).isoformat(),
        }

    entry["lastScore"] = f"{payload.get('score')}/{payload.get('total')}"
    entry["lastUpdated"] = payload["date"]
    queue[slug] = entry
    REVIEW_QUEUE_PATH.write_text(json.dumps(queue, indent=2) + "\n", encoding="utf-8")


def append_progress_log(payload: dict, record_rel: str) -> None:
    if not PROGRESS_LOG_PATH.exists():
        return
    content = PROGRESS_LOG_PATH.read_text(encoding="utf-8")
    header = "## 🔬 Verified Session Results (Auto-Saved)"
    if header not in content:
        content = content.rstrip() + f"\n\n---\n\n{header}\n\n| Date | Mode | Topic | Score | Avg Time | Proficiency | Record |\n|:---|:---|:---|:---:|:---:|:---:|:---|\n"

    row = (
        f"| {payload['date']} | {payload['mode']} | {payload['title']} | "
        f"{payload['score']}/{payload['total']} ({payload['accuracyPct']}%) | "
        f"{payload['avgTimeSec']} s | "
        f"{'MET' if payload['proficiencyMet'] else 'NOT MET'} | "
        f"`{record_rel}` |\n"
    )
    content = content + row

    # Append reasoning-classified errors to the error log table if present
    for err in payload.get("errors", []):
        reason = err.get("reasoning") or "No note provided"
        q_clean = str(err.get("question", "")).replace("|", "/")
        reason_clean = str(reason).replace("|", "/")
        err_row = (
            f"| {payload['date']} | {err.get('topic', '')}: `{q_clean}` | "
            f"{err.get('category', 'Unclassified')} | "
            f"Picked `{err.get('chosen')}` vs `{err.get('correctAnswer')}` ({err.get('timeSec')}s). Learner reasoning: {reason_clean} |\n"
        )
        content = content + err_row

    PROGRESS_LOG_PATH.write_text(content, encoding="utf-8")


def save_payload(payload: dict) -> dict:
    RECORDS_DIR.mkdir(parents=True, exist_ok=True)
    LR_DIR.mkdir(parents=True, exist_ok=True)

    date_str = payload.get("date") or dt.date.today().isoformat()
    mode = slugify(payload.get("mode", "session"))
    slug = slugify(payload.get("topicSlug", "topic"))
    stamp = dt.datetime.now().strftime("%H%M%S")

    json_path = RECORDS_DIR / f"{date_str}-{mode}-{slug}-{stamp}.json"
    json_path.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    lr_num = next_lr_number()
    lr_path = LR_DIR / f"{lr_num}-{mode}-{slug}.md"
    report = payload.get("markdownReport") or json.dumps(payload, indent=2)
    lr_path.write_text(report.rstrip() + "\n", encoding="utf-8")

    update_review_queue(payload)
    rel_lr = f"learning-records/{lr_path.name}"
    append_progress_log(payload, rel_lr)

    return {
        "ok": True,
        "jsonPath": f"records/{json_path.name}",
        "recordPath": rel_lr,
        "logUpdated": True,
    }


class PrepHandler(http.server.SimpleHTTPRequestHandler):
    def do_POST(self):
        if self.path != "/api/save-result":
            self.send_error(404, "Unknown endpoint")
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(length)
            payload = json.loads(raw.decode("utf-8"))
            if "score" not in payload or "total" not in payload:
                raise ValueError("Missing required score/total fields")
            result = save_payload(payload)
            body = json.dumps(result).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        except Exception as exc:
            err = json.dumps({"ok": False, "error": str(exc)}).encode("utf-8")
            self.send_response(400)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(err)))
            self.end_headers()
            self.wfile.write(err)

    def log_message(self, format, *args):
        pass


class ReusableTCPServer(socketserver.TCPServer):
    allow_reuse_address = True


def main():
    parser = argparse.ArgumentParser(description="RRB Station Master Prep Local Server")
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()

    handler = functools.partial(PrepHandler, directory=str(ROOT))
    with ReusableTCPServer(("127.0.0.1", args.port), handler) as httpd:
        print(f"Serving {ROOT} at http://127.0.0.1:{args.port}")
        httpd.serve_forever()


if __name__ == "__main__":
    main()
