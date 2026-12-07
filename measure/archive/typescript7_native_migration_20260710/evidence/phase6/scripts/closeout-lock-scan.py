#!/usr/bin/env python3
"""Phase 6 closeout lock scan (test-strategy.md 7b.6, items 3 and 4). Usage: closeout-lock-scan.py <phase 5 candidate> <phase 6 candidate>

It reads pnpm-lock.yaml at HEAD of each tree with git, and prints:
  ADDED_PACKAGE_KEYS=<n>, REMOVED_PACKAGE_KEYS=<n>   keys of the `packages:` section
  ADDED_SNAPSHOT_KEYS=<n>, REMOVED_SNAPSHOT_KEYS=<n> keys of the `snapshots:` section
  ADDED_WITH_INSTALL_SCRIPT=<n>, ADDED_WITH_BINARY=<n> for the added package keys
  OWNERS_P5=<n>, OWNERS_P6=<n>, OWNERS_ONLY_P5=<pairs>, OWNERS_ONLY_P6=<pairs>   (importer, version) pairs of `typescript`
  IMPORTER_DIFF_<importer>=<0|1> for apps/marketing, apps/reading-advantage, apps/advantage-games
"""
import re
import subprocess
import sys


def lock_text(tree):
    return subprocess.run(["git", "-C", tree, "show", "HEAD:pnpm-lock.yaml"], capture_output=True, text=True, check=True).stdout


def section_blocks(text, name):
    """Return {key: block text} for a top-level section such as packages or snapshots."""
    lines = text.splitlines()
    out, inside, key, buf = {}, False, None, []
    for line in lines:
        if re.fullmatch(rf"{name}:", line):
            inside = True
            continue
        if inside and line and not line.startswith(" "):
            break
        if not inside:
            continue
        match = re.fullmatch(r"  ('?[^ ][^:]*?'?):\s*(\{\})?", line)
        if match and not line.startswith("   "):
            if key is not None:
                out[key] = "\n".join(buf)
            key, buf = match.group(1), [line]
        elif key is not None:
            buf.append(line)
    if key is not None:
        out[key] = "\n".join(buf)
    return out


def importer_block(text, importer):
    blocks = section_blocks(text, "importers")
    return blocks.get(importer, "")


def ts_owners(text):
    owners = set()
    for importer, block in section_blocks(text, "importers").items():
        match = re.search(r"\n      typescript:\n        specifier: [^\n]+\n        version: ([^\s]+)", block)
        if match:
            owners.add((importer.strip("'"), match.group(1)))
    return owners


p5, p6 = sys.argv[1], sys.argv[2]
a, b = lock_text(p5), lock_text(p6)
pk_a, pk_b = section_blocks(a, "packages"), section_blocks(b, "packages")
sn_a, sn_b = section_blocks(a, "snapshots"), section_blocks(b, "snapshots")
added = sorted(set(pk_b) - set(pk_a))
removed = sorted(set(pk_a) - set(pk_b))
print(f"PACKAGE_KEYS_P5={len(pk_a)}")
print(f"PACKAGE_KEYS_P6={len(pk_b)}")
print(f"ADDED_PACKAGE_KEYS={len(added)}")
print(f"REMOVED_PACKAGE_KEYS={len(removed)}")
print(f"ADDED_SNAPSHOT_KEYS={len(set(sn_b) - set(sn_a))}")
print(f"REMOVED_SNAPSHOT_KEYS={len(set(sn_a) - set(sn_b))}")
script = [k for k in added if "requiresBuild: true" in pk_b[k]]
binary = [k for k in added if "hasBin: true" in pk_b[k]]
print(f"ADDED_WITH_INSTALL_SCRIPT={len(script)}")
print(f"ADDED_WITH_BINARY={len(binary)}")
for k in added:
    print(f"ADDED_KEY={k}")
for k in removed:
    print(f"REMOVED_KEY={k}")
oa, ob = ts_owners(a), ts_owners(b)
print(f"OWNERS_P5={len(oa)}")
print(f"OWNERS_P6={len(ob)}")
print(f"OWNERS_ONLY_P5={sorted(oa - ob)}")
print(f"OWNERS_ONLY_P6={sorted(ob - oa)}")
for importer in ("apps/marketing", "apps/reading-advantage", "apps/advantage-games"):
    print(f"IMPORTER_DIFF_{importer.split('/')[1]}={0 if importer_block(a, importer) == importer_block(b, importer) else 1}")
