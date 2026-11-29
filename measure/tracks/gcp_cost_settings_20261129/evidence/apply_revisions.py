#!/usr/bin/env python3
"""Delete planned revisions after writing fresh traffic/tag checks to the card."""

import json
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
PLAN = json.loads((HERE / "predelete-plan.json").read_text())
CHECKS = HERE / "delete-checks.jsonl"
RESULTS = HERE / "delete-results.jsonl"


def now():
    return datetime.now(timezone.utc).isoformat()


def append(path, record):
    with path.open("a") as handle:
        handle.write(json.dumps(record) + "\n")
        handle.flush()
        import os
        os.fsync(handle.fileno())


def describe(project, service):
    out = subprocess.run(
        ["gcloud", "run", "services", "describe", service, "--project", project,
         "--region", "asia-southeast1", "--format=json"],
        check=True, capture_output=True, text=True,
    )
    return json.loads(out.stdout)


def main():
    wanted = set(sys.argv[1:])
    for item in PLAN:
        project, service = item["project"], item["service"]
        if wanted and service not in wanted and f"{project}/{service}" not in wanted:
            continue
        desc = describe(project, service)
        live = {t["revisionName"] for t in desc["status"].get("traffic", [])
                if t.get("percent")}
        if live != set(item["live"]):
            raise SystemExit(f"STOP: live traffic changed for {project}/{service}: {live}")
        guard = desc["status"].get("latestReadyRevisionName")
        for rev in item["delete"]:
            states = [t for t in desc["status"].get("traffic", [])
                      if t.get("revisionName") == rev]
            ok = (not any(t.get("percent") or t.get("tag") for t in states)
                  and rev not in live and rev != guard)
            append(CHECKS, {
                "time": now(), "project": project, "service": service,
                "revision": rev, "trafficEntries": states,
                "zeroTrafficNoTag": ok, "notGuarded": rev != guard,
            })
            if not ok:
                raise SystemExit(f"STOP: check failed for {rev} on {project}/{service}")
        for rev in item["delete"]:
            run = subprocess.run(
                ["gcloud", "run", "revisions", "delete", rev, "--project", project,
                 "--region", "asia-southeast1", "--quiet"],
                capture_output=True, text=True,
            )
            ok = run.returncode == 0
            append(RESULTS, {
                "time": now(), "project": project, "service": service,
                "revision": rev, "exit": run.returncode,
                "stderr": run.stderr[-400:].replace("\n", " "),
            })
            if not ok:
                raise SystemExit(f"STOP: delete failed for {rev}: {run.stderr}")
        after = describe(project, service)
        after_live = {t["revisionName"] for t in after["status"].get("traffic", [])
                      if t.get("percent")}
        if after_live != set(item["live"]):
            raise SystemExit(f"STOP: live traffic changed after deletes for {service}")
        print(f"{project}/{service}: deleted {len(item['delete'])}; kept "
              f"{item['keptPrevious']}; live unchanged")


if __name__ == "__main__":
    main()
