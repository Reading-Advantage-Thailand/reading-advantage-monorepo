"""Emits `FAIL <file> :: <name>` lines and a key file for one test log."""
import re
import sys

source, key_path = sys.argv[1], sys.argv[2]
keys = []
with open(source, encoding="utf-8", errors="replace") as handle:
    for line in handle:
        match = re.match(r"^\s*FAIL\s+(.+)$", line)
        if not match:
            continue
        rest = match.group(1).strip()
        if " :: " in rest:
            continue
        parts = rest.split(" > ")
        file = parts[0].strip()
        name = " > ".join(parts[1:]).strip() or file
        key = f"{file} :: {name}"
        keys.append(key)
        print(f"FAIL {file} :: {name}")
with open(key_path, "w", encoding="utf-8") as handle:
    handle.write("\n".join(sorted(set(keys))) + ("\n" if keys else ""))
