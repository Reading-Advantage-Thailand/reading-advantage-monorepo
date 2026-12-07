"""Assembles one P9.5 test gate log from shard logs."""
import re
import sys
from pathlib import Path

tag, exit_label, tsc, gate_id, out_path = sys.argv[1:6]
shard_dir = Path(__file__).resolve().parent.parent / "raw-logs" / "shards"
shards = sorted(shard_dir.glob(f"{tag}-*.log"))
lines = [f"GATE={gate_id}", f"TSC_VERSION={tsc}", "DIAGNOSTICS=0", "SHARDS=" + ",".join(p.stem for p in shards)]
tasks = 0
failed = 0
for path in shards:
    text = path.read_text(encoding="utf-8", errors="replace")
    totals = [int(m.group(1)) for m in re.finditer(r"Tasks:\s+\d+ successful, (\d+) total", text)]
    if totals:
        tasks += totals[-1]
    if "Failed:" in text or "ERROR  " in text:
        failed = 1
    current = ""
    for line in text.splitlines():
        line = re.sub(r"\x1b\[[0-9;]*m", "", line)
        prefix = ""
        match = re.match(r"^([^:\s]+):(test):\s*(.*)$", line)
        if match:
            prefix = match.group(1)
            line = match.group(3)
        file_match = re.search(r"❯\s+(\S+\.(?:test|spec)\.(?:ts|tsx|js|jsx))\b", line)
        if file_match:
            current = file_match.group(1)
            continue
        fail = re.match(r"^\s*FAIL\s+(.+)$", line)
        if fail:
            rest = fail.group(1).strip()
            if " :: " in rest:
                continue
            parts = rest.split(" > ")
            file = parts[0].strip()
            name = " > ".join(parts[1:]).strip() or file
            key = f"{prefix} :: {file} :: {name}" if prefix else f"{file} :: {name}"
            lines.append(f"FAIL {key}")
            continue
        cross = re.match(r"^\s*×\s+(.+?)(?:\s+\d+ms)?\s*$", line)
        if cross:
            name = cross.group(1).strip()
            file = current or "unknown"
            key = f"{prefix} :: {file} :: {name}" if prefix else f"{file} :: {name}"
            lines.append(f"FAIL {key}")
lines.append(f"TASKS={tasks}")
lines.append(f"{exit_label}={failed}")
lines.append("EXIT=0")
Path(out_path).write_text("\n".join(lines) + "\n", encoding="utf-8")
print(f"ASSEMBLED {tag} tasks={tasks} failed={failed}")
