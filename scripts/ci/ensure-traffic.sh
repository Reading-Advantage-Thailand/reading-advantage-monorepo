#!/usr/bin/env bash
set -euo pipefail

# Python 3 is available in the Cloud SDK builder and on the GitHub runner.
exec python3 - "$(dirname "${BASH_SOURCE[0]}")/traffic-hold.txt" "$@" <<'PY'
import json
import math
import os
import re
import subprocess
import sys
import time
from pathlib import Path


def report(message):
    print(message, flush=True)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as summary:
            print(message, file=summary)


def fail(message):
    report(f"traffic: ERROR: {message}")
    sys.exit(1)


if len(sys.argv) != 6 or sys.argv[5] not in ("direct", "gated"):
    fail("usage: ensure-traffic.sh SERVICE REGION PROJECT direct|gated")

hold_file, service, region, project, mode = sys.argv[1:]
scope = ["--region", region, "--project", project]

try:
    holds = {}
    for line in Path(hold_file).read_text().splitlines():
        if line and not line.startswith("#"):
            name, workflow, reason = line.split("|")
            if not name or not workflow or not reason or name in holds:
                raise ValueError("invalid hold entry")
            holds[name] = (workflow, reason)
except (OSError, ValueError) as error:
    fail(f"could not read traffic hold list: {error}")

hold = holds.get(service)
if mode == "gated" and not hold:
    fail(f"{service} has no manual traffic entry")

try:
    wait_seconds = float(os.environ.get("ENSURE_TRAFFIC_WAIT_SECONDS", "300"))
    poll_seconds = float(os.environ.get("ENSURE_TRAFFIC_POLL_SECONDS", "10"))
    if (
        wait_seconds < 0
        or not math.isfinite(wait_seconds)
        or poll_seconds <= 0
        or not math.isfinite(poll_seconds)
    ):
        raise ValueError("wait must be finite and >= 0 and poll must be finite and > 0")
except ValueError as error:
    fail(f"invalid traffic wait configuration: {error}")


def sleep_remaining(deadline):
    time.sleep(max(0.0, min(poll_seconds, deadline - time.monotonic())))


def gcloud(args, error):
    try:
        return subprocess.check_output(["gcloud", *args], text=True)
    except (OSError, subprocess.CalledProcessError):
        fail(error)


def revision_ready(revision):
    raw = gcloud(
        ["run", "revisions", "describe", revision, *scope, "--format", "json"],
        f"could not describe revision {revision}",
    )
    try:
        conditions = json.loads(raw)["status"].get("conditions", [])
        for condition in conditions:
            if condition.get("type") == "Ready":
                return condition.get("status"), condition.get("reason") or ""
        return None, ""
    except (ValueError, TypeError, KeyError, AttributeError) as error:
        fail(f"{service}: invalid revision data for {revision}: {error}")


def wait_for_created_ready(created):
    deadline = time.monotonic() + wait_seconds
    ready_status, reason = revision_ready(created)
    while ready_status != "True":
        if ready_status == "False":
            detail = f", reason: {reason}" if reason else ""
            fail(f"{service}: revision {created} is not Ready "
                 f"(Ready condition status False{detail})")
        if time.monotonic() >= deadline:
            fail(f"{service}: timed out waiting for revision {created} to become Ready "
                 f"(last Ready condition status: {ready_status or 'missing'})")
        report(f"traffic: waiting for revision {created} to become Ready ...")
        sleep_remaining(deadline)
        ready_status, reason = revision_ready(created)
    if reason:
        report(f"traffic: revision {created} is Ready (reason: {reason}).")
    else:
        report(f"traffic: revision {created} is Ready.")


def describe():
    raw = gcloud(
        ["run", "services", "describe", service, *scope, "--format", "json"],
        f"could not describe {service}",
    )
    try:
        status = json.loads(raw)["status"]
        ready = status.get("latestReadyRevisionName")
        if not isinstance(ready, str) or not ready:
            fail(f"{service} has no latest ready revision")
        created = status.get("latestCreatedRevisionName")
        if not isinstance(created, str) or not created:
            fail(f"{service} has no latest created revision")
        serving = {}
        follows_latest = 0
        for target in status["traffic"]:
            percent = target.get("percent", 0)
            if type(percent) is not int or not 0 <= percent <= 100:
                raise ValueError("invalid traffic percent")
            if not percent:
                continue
            follows = target.get("latestRevision") is True
            revision = target.get("revisionName") or (ready if follows else None)
            if not isinstance(revision, str) or not revision:
                raise ValueError("missing serving revision")
            if follows and revision != ready:
                raise ValueError("LATEST points to a different serving revision")
            serving[revision] = serving.get(revision, 0) + percent
            if follows:
                follows_latest += percent
        if sum(serving.values()) != 100:
            raise ValueError("traffic does not total 100 percent")
        return ready, created, serving, follows_latest
    except (ValueError, TypeError, KeyError, AttributeError) as error:
        fail(f"{service}: invalid service traffic data: {error}")


def evaluate(ready, created, serving, follows_latest):
    if serving == {created: 100}:
        return "ok"
    if hold and created not in serving:
        return "held"
    if hold or len(serving) != 1:
        fail(f"{service}: unexpected traffic split: {serving}; created revision: {created}")
    return "restore"


def report_ok(created):
    report(f"traffic: ok. {created} serves 100% of traffic for {service}.")


def report_held(created, serving):
    workflow, reason = hold
    old = ", ".join(
        revision if percent == 100 else f"{revision} ({percent}%)"
        for revision, percent in serving.items()
    )
    report(f"traffic: HELD. Revision {created} is ready and takes NO traffic. "
           f"Serving: {old}. To route traffic, run {workflow}.")
    report(f"traffic: hold reason: {reason}.")
    warn_if_stale(created, serving)


def warn_if_stale(latest, serving):
    # Default Cloud Run names contain the revision number, even if old revisions
    # have been deleted. For custom names, use creation order instead.
    def number(revision):
        match = re.fullmatch(re.escape(service) + r"-(\d{5,})-[a-z0-9]+", revision)
        return int(match[1]) if match else None

    order = None
    for revision in serving:
        if number(latest) is not None and number(revision) is not None:
            distance = number(latest) - number(revision)
        else:
            if order is None:
                raw = gcloud(
                    ["run", "revisions", "list", "--service", service, *scope,
                     "--sort-by", "metadata.creationTimestamp", "--format", "json"],
                    f"could not list revisions for {service}",
                )
                try:
                    order = [entry["metadata"]["name"] for entry in json.loads(raw)]
                except (ValueError, TypeError, KeyError) as error:
                    fail(f"{service}: invalid revision list: {error}")
            if revision not in order or latest not in order:
                fail(f"{service}: could not determine revision distance")
            distance = order.index(latest) - order.index(revision)
        if distance > 1:
            report(f"WARNING: Serving revision {revision} is more than one revision behind {latest}.")


ready, created, serving, follows_latest = describe()
wait_for_created_ready(created)
ready, created_now, serving, follows_latest = describe()
if created_now != created:
    fail(f"{service}: latest created revision changed from {created} to {created_now} "
         f"during the readiness wait; refusing --to-latest")
action = evaluate(ready, created, serving, follows_latest)
if action == "ok":
    report_ok(created)
elif action == "held":
    report_held(created, serving)
else:
    if ready != created:
        deadline = time.monotonic() + wait_seconds
        while ready != created:
            if time.monotonic() >= deadline:
                fail(f"{service}: latestReady {ready} differs from created {created}; "
                     f"refusing --to-latest")
            report(f"traffic: waiting for latestReady to reach {created} ...")
            sleep_remaining(deadline)
            ready, created_now, serving, follows_latest = describe()
            if created_now != created:
                fail(f"{service}: latest created revision changed from {created} to "
                     f"{created_now} while waiting for latestReady; refusing --to-latest")
    ready, created_now, serving, follows_latest = describe()
    if created_now != created:
        fail(f"{service}: latest created revision changed from {created} to {created_now}; "
             f"refusing --to-latest")
    if ready != created:
        fail(f"{service}: latestReady {ready} differs from created {created}; "
             f"refusing --to-latest")
    action = evaluate(ready, created, serving, follows_latest)
    if action == "restore":
        gcloud(
            ["run", "services", "update-traffic", service, *scope, "--to-latest", "--quiet"],
            f"could not restore traffic to LATEST for {service}",
        )
        ready_now, created_now, traffic, follows_latest = describe()
        if (created_now != created or ready_now != created
                or traffic != {created: 100} or follows_latest != 100):
            fail(f"could not confirm 100% traffic to LATEST ({created}) for {service}")
        report(f"traffic: ok. Restored LATEST for {service}; {created} serves 100% of traffic.")
    elif action == "ok":
        report_ok(created)
    else:
        fail(f"{service}: traffic is held for created revision {created}; "
             f"refusing --to-latest")
PY
