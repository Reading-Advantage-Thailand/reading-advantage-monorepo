"""Prints normalized FAIL keys from a turbo log and a task total."""
import re
import sys

text = open(sys.argv[1], encoding="utf-8", errors="replace").read()
keys = []
for line in text.splitlines():
    prefix = ""
    match = re.match(r"^([^:\s]+):(test|build|check-types|lint):\s*(.*)$", line)
    if match:
        prefix = match.group(1)
        line = match.group(3)
    fail = re.match(r"^\s*FAIL\s+(.+)$", line)
    if not fail:
        continue
    rest = fail.group(1).strip()
    if " :: " in rest:
        continue
    parts = rest.split(" > ")
    file = parts[0].strip()
    name = " > ".join(parts[1:]).strip() or file
    key = f"{prefix} :: {file} :: {name}" if prefix else f"{file} :: {name}"
    keys.append(key)
    print(f"FAIL {key}")
tasks = None
for match in re.finditer(r"Tasks:\s+\d+ successful, (\d+) total", text):
    tasks = int(match.group(1))
print(f"TASKS={tasks if tasks is not None else 0}")
