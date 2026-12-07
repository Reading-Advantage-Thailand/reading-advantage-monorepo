import subprocess, sys, yaml
p7, p6 = sys.argv[1:]
def lock(tree):
    raw = subprocess.run(['git','-C',tree,'show','HEAD:pnpm-lock.yaml'],capture_output=True,text=True,check=True).stdout
    return yaml.safe_load(raw)
a,b=lock(p6),lock(p7)
for section in ('packages','snapshots'):
    old,new=set(a.get(section) or {}),set(b.get(section) or {})
    print(f'ADDED_{section.upper()}_KEYS={len(new-old)}')
    print(f'REMOVED_{section.upper()}_KEYS={len(old-new)}')
added=set(b.get('packages') or {})-set(a.get('packages') or {})
print('ADDED_WITH_INSTALL_SCRIPT='+str(sum(bool((b['packages'][k] or {}).get('requiresBuild')) for k in added)))
print('ADDED_WITH_BINARY='+str(sum(bool((b['packages'][k] or {}).get('hasBin')) for k in added)))
for gate, importer in [('N2','packages/architecture-enforcement'),('N3','packages/domain'),('N5','packages/activity-tutorial'),('N7','packages/game-contracts')]:
    changed=(a.get('importers') or {}).get(importer)!=(b.get('importers') or {}).get(importer)
    print(f'IMPORTER_DIFF_{gate}={int(changed)}')
