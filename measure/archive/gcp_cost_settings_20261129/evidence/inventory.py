#!/usr/bin/env python3
"""Write a compact Cloud Run inventory from read-only gcloud describe/list calls."""

import json
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REGION = "asia-southeast1"
PROJECTS = {
    "www-reading-advantage": ["www-reading-advantage"],
    "reading-advantage": [
        "accounting", "accounts", "admin-console", "codecamp-advantage",
        "finance-mlm-service", "identity-service", "learning-service", "marketing",
        "reading-advantage-web", "sales-advantage", "student-liff", "tutor-pwa",
    ],
    "codecamp-advantage": ["codecamp-advantage"],
    "primary-advantage": ["primary-advantage-app", "storytime-app"],
}


def gcloud(*args):
    out = subprocess.run(
        ["gcloud", *args], check=True, capture_output=True, text=True
    )
    return json.loads(out.stdout)


def resources(container):
    limits = container.get("resources", {}).get("limits", {})
    return {"cpu": limits.get("cpu"), "memory": limits.get("memory")}


def main():
    label = sys.argv[1]
    result = {"label": label, "region": REGION, "services": []}
    for project, services in PROJECTS.items():
        for service in services:
            desc = gcloud("run", "services", "describe", service,
                          "--project", project, "--region", REGION, "--format=json")
            revs = gcloud("run", "revisions", "list", "--service", service,
                          "--project", project, "--region", REGION,
                          "--format=json", "--limit=2000")
            (HERE / f"describe-{label}-{project}-{service}.json").write_text(
                json.dumps(desc, indent=2) + "\n"
            )
            traffic = []
            for t in desc.get("status", {}).get("traffic", []):
                traffic.append({
                    "revision": t.get("revisionName"),
                    "percent": t.get("percent"),
                    "tag": t.get("tag"),
                })
            tagged = {t["revision"]: t["tag"] for t in traffic if t.get("tag")}
            template = desc.get("spec", {}).get("template", {})
            ann = template.get("metadata", {}).get("annotations", {})
            container = template.get("spec", {}).get("containers", [{}])[0]
            rev_info = {}
            for r in revs:
                name = r["metadata"]["name"]
                rann = r["metadata"].get("annotations", {})
                rc = r.get("spec", {}).get("containers", [{}])[0]
                rev_info[name] = {
                    "created": r["metadata"].get("creationTimestamp"),
                    "minScale": rann.get("autoscaling.knative.dev/minScale"),
                    "maxScale": rann.get("autoscaling.knative.dev/maxScale"),
                    "cpuThrottling": rann.get("run.googleapis.com/cpu-throttling"),
                    **resources(rc),
                    "tag": tagged.get(name),
                }
            result["services"].append({
                "project": project,
                "service": service,
                "serviceLevelMin": desc.get("metadata", {}).get("annotations", {})
                    .get("autoscaling.knative.dev/minScale"),
                "serviceLevelMinGcloud": desc.get("metadata", {}).get("annotations", {})
                    .get("run.googleapis.com/minScale"),
                "templateRevision": template.get("metadata", {}).get("name"),
                "templateMinScale": ann.get("autoscaling.knative.dev/minScale"),
                "cpuThrottling": ann.get("run.googleapis.com/cpu-throttling"),
                **resources(container),
                "traffic": traffic,
                "revisions": rev_info,
            })
    (HERE / f"{label}.json").write_text(json.dumps(result, indent=2) + "\n")
    print(f"Wrote {label}.json with {len(result['services'])} services")


if __name__ == "__main__":
    main()
