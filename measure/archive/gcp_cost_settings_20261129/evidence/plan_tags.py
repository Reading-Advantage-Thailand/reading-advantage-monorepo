#!/usr/bin/env python3
"""Derive tag-removal commands and their rollbacks from the before inventory."""

import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
DATA = json.loads((HERE / "before.json").read_text())


def live_names(service):
    return {t["revision"] for t in service["traffic"] if t.get("percent")}


def zero_tagged(service):
    live = live_names(service)
    result = []
    for t in service["traffic"]:
        if t.get("tag") and t["revision"] not in live:
            result.append((t["revision"], t["tag"]))
    return result


def main():
    plan = []
    for s in DATA["services"]:
        zero = zero_tagged(s)
        if not zero:
            continue
        if len({rev for rev, _ in zero}) <= 1:
            continue
        newest_revision = max(
            {rev for rev, _ in zero},
            key=lambda rev: s["revisions"][rev]["created"],
        )
        keep = [(rev, tag) for rev, tag in zero if rev == newest_revision]
        remove = [(rev, tag) for rev, tag in zero if rev != newest_revision]
        base = ["gcloud", "run", "services", "update-traffic", s["service"],
                "--project", s["project"], "--region", "asia-southeast1"]
        plan.append({
            "project": s["project"],
            "service": s["service"],
            "newestPreviousRevision": newest_revision,
            "keptTags": [{"tag": tag, "revision": rev} for rev, tag in keep],
            "removeTags": [tag for _, tag in remove],
            "command": " ".join(base + ["--remove-tags", ",".join(tag for _, tag in remove)]),
            "rollback": " ".join(base + ["--update-tags",
                ",".join(f"{tag}={rev}" for rev, tag in remove)]),
        })
    primary = lambda item: item["project"] == "primary-advantage"
    accounts = lambda item: item["service"] == "accounts"
    ordered = [p for p in plan if accounts(p)] + [p for p in plan if not (accounts(p) or primary(p))] + [p for p in plan if primary(p)]
    (HERE / "tag-removals.json").write_text(json.dumps(ordered, indent=2) + "\n")
    for p in ordered:
        print(f"{p['project']}/{p['service']}: remove {len(p['removeTags'])} "
              f"keep {[x['tag'] for x in p['keptTags']]}")
        print("  " + p["command"])


if __name__ == "__main__":
    main()
