import json
import re
import sys

keys = set()
for line in open(sys.argv[1], encoding="utf-8", errors="replace"):
    match = re.match(r"^\s*FAIL\s+(.+)$", line)
    if not match:
        continue
    rest = match.group(1).strip()
    parts = rest.split(" > ")
    file = parts[0].strip()
    name = " > ".join(parts[1:]).strip() or file
    keys.add(f"{file} :: {name}")
json.dump(sorted(keys), open(sys.argv[2], "w", encoding="utf-8"), indent=1)
print(f"BASELINE_KEYS={len(keys)}")
