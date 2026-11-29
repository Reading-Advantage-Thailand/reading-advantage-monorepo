#!/usr/bin/env python3
"""Apply the planned tag removals one service at a time and verify each one."""

import json
import shlex
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
PLAN = json.loads((HERE / "tag-removals.json").read_text())
ORIGINAL = json.loads((HERE / "before.json").read_text())


def describe(project, service, suffix):
    out = subprocess.run(
        ["gcloud", "run", "services", "describe", service, "--project", project,
         "--region", "asia-southeast1", "--format=json"],
        check=True, capture_output=True, text=True,
    )
    data = json.loads(out.stdout)
    (HERE / f"describe-after-tags-{project}-{service}.json").write_text(
        json.dumps(data, indent=2) + "\n"
    )
    return data


def traffic_map(data):
    return {t.get("revisionName"): t.get("percent")
            for t in data.get("status", {}).get("traffic", [])}


def significant(data):
    return {rev: pct for rev, pct in traffic_map(data).items() if pct}


def original_significant(project, service):
    s = next(s for s in ORIGINAL["services"]
             if (s["project"], s["service"]) == (project, service))
    return {t["revision"]: t["percent"] for t in s["traffic"] if t.get("percent")}


def tags(data):
    return {t.get("tag") for t in data.get("status", {}).get("traffic", [])
            if t.get("tag")}


def main():
    results = []
    wanted = set(sys.argv[1:])
    for item in PLAN:
        project, service = item["project"], item["service"]
        if wanted and service not in wanted:
            continue
        before = describe(project, service, "pre")
        if set(item["removeTags"]) & tags(before):
            try:
                run = subprocess.run(shlex.split(item["command"]),
                                     capture_output=True, text=True)
            except Exception as exc:
                raise SystemExit(f"COMMAND FAILED for {service}: {exc}")
            if run.returncode != 0:
                raise SystemExit(f"COMMAND FAILED for {service}: {run.stderr}\n"
                                 f"ROLLBACK: {item['rollback']}")
        else:
            print(f"{project}/{service}: tags already removed; verify only")
        after = describe(project, service, "post")
        ok_traffic = (significant(before) == significant(after)
                      and significant(after) == original_significant(project, service))
        ok_removed = not (set(item["removeTags"]) & tags(after))
        kept = {t["tag"] for t in item["keptTags"]}
        ok_kept = kept <= tags(after)
        result = {
            "project": project, "service": service,
            "command": item["command"], "rollback": item["rollback"],
            "trafficBefore": original_significant(project, service),
            "trafficAfter": significant(after),
            "trafficBeforeAll": traffic_map(before), "trafficAfterAll": traffic_map(after),
            "tagsAfter": sorted(tags(after)),
            "checks": {"trafficUnchanged": ok_traffic,
                       "removedTagsGone": ok_removed, "keptTagsPresent": ok_kept},
        }
        results.append(result)
        (HERE / "tag-removal-results.json").write_text(json.dumps(results, indent=2) + "\n")
        print(f"{project}/{service}: traffic={ok_traffic} removed={ok_removed} kept={ok_kept}")
        if not (ok_traffic and ok_removed and ok_kept):
            raise SystemExit(f"CHECK FAILED for {service}. ROLLBACK: {item['rollback']}")


if __name__ == "__main__":
    main()
