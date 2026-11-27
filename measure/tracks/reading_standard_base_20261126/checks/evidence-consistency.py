#!/usr/bin/env python3
"""Check the signed-in browser evidence record against the plan wording.

The browser evidence must record a signed-in run: a final URL, the
article title, the actual lesson flow, and the endpoint requests. The
plan text must not contradict the signed-in probe records: when the
probe and the browser evidence both show a signed-in run, the plan must
not still defer the signed-in probe and browser flow.

Prints labeled counts and exits 1 on a content failure. A missing input
file is a setup failure and exits 2.
"""
import re
import sys
from pathlib import Path

TRACK_FILES = ("plan.md", "activitylog-probe.md", "child-browser-evidence.md")
TRACK_LOG_FILES = ("live-evidence.log", "image-build.log")


def read(path):
    """Return the file text."""
    return Path(path).read_text(encoding="utf-8")


def probe_signed_in(text):
    """A signed-in probe logs a 200 login and a 200/200/400/400 matrix."""
    login = bool(re.search(r"POST /api/auth/login.*returned\s+200", text))
    inline = bool(re.search(r"200,\s*200,\s*400,\s*400", text))
    rows = re.findall(r"^\|[^|\n]*\|[^|\n]*\|\s*(200|400|403)\s*\|", text, re.M)
    matrix = inline or rows == ["200", "200", "400", "400"]
    return login, matrix


def browser_record(text):
    """Extract the signed-in browser record fields."""
    urls = re.findall(r"`(/en/student/read[^\s`]*)`", text)
    statuses = re.findall(r"\|\s*`/en/student/read[^\n]*\|\s*200\s*\|", text)
    title = re.search(r"[Tt]itle\s*[:=]\s*[\"`]([^\"`]+)[\"`]", text)
    lesson = "lesson" in text.lower()
    flow = ("read" in text.lower() and "detail" in text.lower()) or len(urls) >= 2
    endpoints = re.findall(r"/api/[A-Za-z0-9/_-]+", text)
    signed = bool(re.search(r"[Ss]igned-in", text)) and len(statuses) >= 1
    table_rows = re.findall(r"^\|[^|\n]*\|[^|\n]*\|\s*(\d+)\s*\|\s*(\d+)\s*\|", text, re.M)
    table_raw = [int(r[0]) for r in table_rows]
    table_errors = [int(r[1]) for r in table_rows]
    claims_no_raw = bool(table_rows) and all(v == 0 for v in table_raw)
    claims_no_errors = bool(table_rows) and all(v == 0 for v in table_errors)
    claims_no_media = bool(re.search(r"zero <img", text)) and bool(re.search(r"zero <audio", text))
    play_result = re.search(r"audio_play_result\s*=\s*(pass|fail)", text)
    current_time = re.search(r"audio_current_time\s*=\s*([\d.]+)", text)
    advanced = False
    if current_time:
        try:
            advanced = float(current_time.group(1)) > 0
        except ValueError:
            advanced = False
    playback = (play_result.group(1) == "pass") if play_result else False
    playback = playback or advanced
    return {
        "urls": urls,
        "statuses": len(statuses),
        "title": title.group(1) if title else "",
        "lesson": lesson,
        "flow": flow,
        "endpoints": sorted(set(endpoints)),
        "signed": signed,
        "claims_no_raw": claims_no_raw,
        "claims_no_errors": claims_no_errors,
        "claims_no_media": claims_no_media,
        "playback": playback,
    }


def plan_defers_signed_in(text):
    """The stale claim defers the signed-in probe and browser flow."""
    return bool(re.search(r"signed-in probe and browser flow are deferred", text, re.IGNORECASE))


def live_log_findings(text):
    """Parse the retained live transcript for raw keys, errors, and media."""
    raw_keys = sorted(set(re.findall(r"selectType\.types\.([A-Za-z]+)", text)))
    missing = len(re.findall(r"MISSING_MESSAGE", text))
    images = [int(v) for v in re.findall(r"browser_images\s*=\s*(\d+)", text)]
    audios = [int(v) for v in re.findall(r"browser_audio\s*=\s*(\d+)", text)]
    endpoint_errors = [int(v) for v in re.findall(r"browser_endpoint_console_errors\s*=\s*(\d+)", text)]
    all_errors = [int(v) for v in re.findall(r"browser_all_console_errors\s*=\s*(\d+)", text)]
    return {
        "raw_keys": raw_keys,
        "missing": missing,
        "images": sum(images),
        "audios": sum(audios),
        "endpoint_errors": sum(endpoint_errors),
        "all_errors": sum(all_errors),
    }


def image_ids(text, patterns):
    """Collect candidate image/build ids matched with an explicit label."""
    found = []
    for pattern in patterns:
        found += re.findall(pattern, text)
    return found


def main(argv):
    if "--self-test" in argv[1:]:
        return self_test()
    base = Path(argv[1]) if len(argv) > 1 else Path(__file__).resolve().parents[1]
    files = {name: base / name for name in TRACK_FILES}
    logs = {name: base / name for name in TRACK_LOG_FILES}
    return check(files["plan.md"], files["activitylog-probe.md"],
                 files["child-browser-evidence.md"],
                 logs["live-evidence.log"], logs["image-build.log"])


def check(plan_path, probe_path, browser_path, live_path=None, image_build_path=None):
    """Run every assertion on the three real files."""
    for path in (plan_path, probe_path, browser_path):
        if not Path(path).exists():
            print("evidence_setup_error=1 reason=file_missing file=%s" % path)
            return 2
    plan_text = read(plan_path)
    probe_text = read(probe_path)
    browser_text = read(browser_path)
    failed = 0

    login_ok, matrix_ok = probe_signed_in(probe_text)
    print("probe_signed_in=%d probe_login_200=%d probe_matrix_200_200_400_400=%d" % (
        1 if login_ok and matrix_ok else 0, 1 if login_ok else 0, 1 if matrix_ok else 0))
    if not (login_ok and matrix_ok):
        print("probe_record=0 result=fail")
        failed += 1
    else:
        print("probe_record=1 result=pass")

    record = browser_record(browser_text)
    print("browser_signed_in=%d browser_pages_200=%d" % (1 if record["signed"] else 0, record["statuses"]))
    if not record["signed"]:
        print("browser_record=0 result=fail")
        failed += 1
    else:
        print("browser_record=1 result=pass")

    print("final_url_present=%d" % (1 if record["urls"] else 0))
    if not record["urls"]:
        print("final_url=0 result=fail")
        failed += 1
    else:
        print("final_url=1 result=pass")
        for url in record["urls"]:
            print("final_url_value=%s" % url)

    print("article_title_present=%d" % (1 if record["title"] else 0))
    if not record["title"]:
        print("article_title=0 result=fail")
        failed += 1
    else:
        print("article_title=1 result=pass title=%s" % record["title"])

    print("lesson_flow_present=%d" % (1 if record["lesson"] and record["flow"] else 0))
    if not (record["lesson"] and record["flow"]):
        print("lesson_flow=0 result=fail")
        failed += 1
    else:
        print("lesson_flow=1 result=pass")

    print("endpoint_requests_present=%d endpoint_requests_count=%d" % (
        1 if record["endpoints"] or matrix_ok else 0, len(record["endpoints"])))
    if not (record["endpoints"] or matrix_ok):
        print("endpoint_requests=0 result=fail")
        failed += 1
    else:
        print("endpoint_requests=1 result=pass")
        for endpoint in record["endpoints"]:
            print("endpoint_request=%s" % endpoint)

    deferred = plan_defers_signed_in(plan_text)
    print("plan_defers_signed_in=%d" % (1 if deferred else 0))
    if deferred and login_ok and record["signed"]:
        print("plan_contradiction=1 result=fail")
        failed += 1
    else:
        print("plan_contradiction=0 result=pass")

    print("browser_audio_playback=%d" % (1 if record["playback"] else 0))
    if not record["playback"]:
        print("audio_playback=0 result=fail")
        failed += 1
    else:
        print("audio_playback=1 result=pass")

    if live_path is not None and image_build_path is not None:
        if not Path(live_path).exists() or not Path(image_build_path).exists():
            print("evidence_setup_error=1 reason=log_file_missing")
            return 2
        live_text = read(live_path)
        build_text = read(image_build_path)
        findings = live_log_findings(live_text)
        print("log_raw_keys=%d log_missing_messages=%d" % (
            len(findings["raw_keys"]), findings["missing"]))
        for key in findings["raw_keys"]:
            print("log_raw_key=%s" % key)
        print("log_media_images=%d log_media_audio=%d log_endpoint_errors=%d" % (
            findings["images"], findings["audios"], findings["endpoint_errors"]))
        claims_no_raw = record["claims_no_raw"]
        claims_no_errors = record["claims_no_errors"]
        claims_no_media = record["claims_no_media"]
        log_dirty = bool(findings["raw_keys"] or findings["missing"])
        log_media = findings["images"] > 0 or findings["audios"] > 0
        if (claims_no_raw and log_dirty) or (claims_no_media and log_media) or (claims_no_errors and findings["endpoint_errors"] > 0):
            print("log_vs_record=0 result=fail")
            failed += 1
        else:
            print("log_vs_record=1 result=pass")

        plan_ids = image_ids(plan_text, [r"image id `([0-9a-f]{12,64})`"])
        record_ids = image_ids(browser_text, [r"\(build `([0-9a-f]{12,64})`\)"])
        build_ids = []
        build_lines = build_text.splitlines()
        for i, line in enumerate(build_lines):
            if "COMMIT" in line and i + 1 < len(build_lines):
                match = re.match(r"^--> ([0-9a-f]{12})$", build_lines[i + 1].strip())
                if match:
                    build_ids.append(match.group(1))
        print("plan_image_ids=%d record_image_ids=%d build_image_ids=%d" % (
            len(plan_ids), len(record_ids), len(build_ids)))
        for found_id in plan_ids + record_ids + build_ids:
            print("image_id_value=%s" % found_id)
        if len(plan_ids) == 1 and len(record_ids) == 1 and len(build_ids) >= 1 and len(set(plan_ids + record_ids + [build_ids[-1]])) == 1:
            print("image_identity=1 result=pass")
        else:
            print("image_identity=0 result=fail")
            failed += 1

    print("evidence_checks_failed=%d" % failed)
    return 1 if failed else 0


def self_test():
    """Prove the checker accepts a consistent record and rejects a stale plan."""
    fixtures = Path(__file__).resolve().parent / "fixtures" / "evidence"
    good = fixtures / "good"
    bad = fixtures / "bad"
    needed = ("plan.md", "activitylog-probe.md", "child-browser-evidence.md",
              "live-evidence.txt", "image-build.txt")
    for name in needed:
        if not (good / name).exists() or not (bad / name).exists():
            print("evidence_selftest_setup_error=1 reason=fixture_missing file=%s" % name)
            return 2
    cases = 0
    failed = 0
    if check(good / "plan.md", good / "activitylog-probe.md", good / "child-browser-evidence.md",
            good / "live-evidence.txt", good / "image-build.txt") == 0:
        print("selftest_good_consistent=pass")
    else:
        print("selftest_good_consistent=FAIL")
        failed += 1
    cases += 1
    if check(bad / "plan.md", bad / "activitylog-probe.md", bad / "child-browser-evidence.md",
            bad / "live-evidence.txt", bad / "image-build.txt") == 1:
        print("selftest_bad_contradiction=pass")
    else:
        print("selftest_bad_contradiction=FAIL")
        failed += 1
    cases += 1
    if check(good / "plan.md", good / "activitylog-probe.md", good / "child-browser-evidence.md",
            good / "live-evidence.txt", good / "missing-build.txt") == 2:
        print("selftest_missing_file=pass")
    else:
        print("selftest_missing_file=FAIL")
        failed += 1
    cases += 1
    if check(bad / "plan.md", bad / "activitylog-probe.md", bad / "child-browser-evidence.md",
            good / "live-evidence.txt", good / "image-build.txt") == 1:
        print("selftest_bad_plan_only=pass")
    else:
        print("selftest_bad_plan_only=FAIL")
        failed += 1
    cases += 1
    print("selftest_cases=%d selftest_failed=%d" % (cases, failed))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
