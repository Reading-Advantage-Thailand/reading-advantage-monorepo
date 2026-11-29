#!/usr/bin/env python3
"""Build a per-service revision deletion plan with fresh traffic/tag checks."""

import json
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
DATA = json.loads((HERE / "predelete.json").read_text())


def describe(project, service):
    out = subprocess.run(
        ["gcloud", "run", "services", "describe", service, "--project", project,
         "--region", "asia-southeast1", "--format=json"],
        check=True, capture_output=True, text=True,
    )
    return json.loads(out.stdout)


def main():
    plan = []
    for s in DATA["services"]:
        project, service = s["project"], s["service"]
        desc = describe(project, service)
        live = {t["revisionName"] for t in desc["status"].get("traffic", [])
                if t.get("percent")}
        non_live = [name for name in s["revisions"] if name not in live]
        keep = max(non_live, key=lambda n: s["revisions"][n]["created"]) if non_live else None
        delete = sorted(n for n in non_live if n != keep)
        entries = []
        for name in delete:
            states = [t for t in desc["status"].get("traffic", [])
                      if t.get("revisionName") == name]
            bad = [t for t in states if t.get("percent") or t.get("tag")]
            guarded = name == desc["status"].get("latestReadyRevisionName")
            entries.append({"revision": name, "trafficEntries": states,
                            "zeroTrafficNoTag": not bad and not guarded,
                            "created": s["revisions"][name]["created"]})
        if any(not e["zeroTrafficNoTag"] for e in entries):
            raise SystemExit(f"CHECK FAILED for {project}/{service}: a delete candidate has traffic, tag or guard")
        plan.append({
            "project": project, "service": service,
            "live": sorted(live), "keptPrevious": keep,
            "delete": [e["revision"] for e in entries],
            "checks": entries,
        })
        print(f"{project}/{service}: live={sorted(live)} keep={keep} delete={len(entries)}")
    (HERE / "predelete-plan.json").write_text(json.dumps(plan, indent=2) + "\n")


if __name__ == "__main__":
    main()
