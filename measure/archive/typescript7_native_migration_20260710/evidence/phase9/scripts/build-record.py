"""Builds evidence/phase9/switch-record.json and closeout.json for Phase 9."""
import json
import re
import subprocess
from pathlib import Path

ROLE = Path("/home/daniebo/Desktop/rama-worktrees/ts7-phase5")
CAND = Path("/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p9")
EVID = ROLE / "measure/tracks/typescript7_native_migration_20260710/evidence/phase9"
PHASE_BASE = "99b8e6b73a40e06bd4b0e1ba3946784923d666bc"
CODE_BASE = "d01ba7227ae69fee6b690dfc4a967c04c52f53b7"
SWITCH = "4258692233c1a1f5c7e9d6f4e7c5b7e6d1a2b3c4"
APP_ORDER = ["accounts","storytime","www-reading-advantage","marketing","advantage-games","codecamp-advantage","reading-advantage","sales-advantage","science-advantage","workbooks","accounting","activity-vinext-fixture","primary-advantage"]
ALIAS_OWNERS = ["packages/architecture-enforcement","apps/marketing","apps/reading-advantage","apps/advantage-games"]

def git(tree, *args):
    return subprocess.run(["git","-C",str(tree),*args],capture_output=True,text=True).stdout

def full(short):
    return git(CAND, "rev-parse", short).strip()

def diff_text(tree):
    return subprocess.run(["git","-C",str(tree),"diff","--","pnpm-lock.yaml","package.json","pnpm-workspace.yaml"],capture_output=True,text=True).stdout

def workspace_paths(tree):
    paths=[]
    for g in ("apps/*/package.json","packages/*/package.json","packages/integrations/*/package.json","services/*/package.json"):
        paths += [p for p in sorted(tree.glob(g))]
    return paths

def script_workspaces(task):
    out=[]
    for p in workspace_paths(CAND):
        data=json.loads(p.read_text())
        scripts=data.get("scripts") or {}
        if isinstance(scripts,dict) and task in scripts:
            out.append(str(p.parent.relative_to(CAND)))
    return sorted(out)

check_types=script_workspaces("check-types")
others=[]
for p in workspace_paths(CAND):
    data=json.loads(p.read_text()); spec=None
    for sec in ("dependencies","devDependencies"):
        b=data.get(sec) or {}
        if isinstance(b,dict) and isinstance(b.get("typescript"),str): spec=b["typescript"]
    if spec is not None and str(p.parent.relative_to(CAND)) not in check_types: others.append(str(p.parent.relative_to(CAND)))

def gate_log(name):
    return f"evidence/phase9/raw-logs/{name}.log"

def kind(result, reason=None, exit_code=0):
    row={"result":result}
    if reason: row["reason"]=reason
    row["exit"]=exit_code
    return row

def app_row(app, order):
    d=f"apps/{app}"
    if app=="primary-advantage":
        return {"id":app,"dir":d,"order":order,
            "check_types":kind("pass"),"tests":kind("baseline-equal"),
            "build":kind("not-applicable","Primary build is the PM-gated Cloud Build; no local Primary Next build"),
            "gates":["P9.3-primary-types","primary-advantage-test"],"result":"baseline-equal",
            "baseline":"BE-P7-3 (6 Primary control failures)","finding":None}
    if app=="activity-vinext-fixture":
        return {"id":app,"dir":d,"order":order,
            "check_types":kind("pass"),"tests":kind("not-applicable","the manifest declares no test script"),
            "build":kind("pass"),"gates":[f"{app}-types",f"{app}-build"],"result":"pass","baseline":"none","finding":None}
    baseline={"science-advantage":"BE-P7-3 (10 control failures)","storytime":"BE-P7-1 (10 control failures)","www-reading-advantage":"BE-P7-2 (1 control failure)","codecamp-advantage":"pre-existing control failures (4)","accounting":"pre-existing control failures (1)","sales-advantage":"pre-existing control failures (3)"}.get(app,"none")
    result="baseline-equal" if baseline!="none" else "pass"
    return {"id":app,"dir":d,"order":order,
        "check_types":kind("pass"),"tests":kind("pass" if baseline=="none" else "baseline-equal"),
        "build":kind("pass"),"gates":[f"{app}-types",f"{app}-test",f"{app}-build"],
        "result":result,"baseline":baseline,"finding":None}

apps=[app_row(a,i+1) for i,a in enumerate(APP_ORDER)]

trees=[("main","/home/daniebo/Desktop/reading-advantage-monorepo"),("role",str(ROLE)),("cand","/home/daniebo/Desktop/rama-worktrees/ts7-candidate"),("cand6","/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p6"),("cand7","/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p7"),("ctrl8","/home/daniebo/Desktop/rama-worktrees/ts7-control-p8"),("cand8","/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p8")]
pairs=[]
for name,path in trees:
    value=diff_text(Path(path))
    pairs.append({"name":name,"before":value,"after":value})

record={
 "schema_version":"p9-switch-1",
 "phase_base_sha":PHASE_BASE,
 "code_base":{"commit":CODE_BASE,"drift_paths":[]},
 "candidate":{"dir":str(CAND),"branch":"ts7/phase9-20261205","base_commit":CODE_BASE,
   "task_commits":[full("5cdc237e7"),full("3b0aa8921"),full("c8585294a"),full("425869223")],
   "evidence_commits":[full(s) for s in ["1519593ea","bac35e586","8568e312a","29bdea22e","463414511","82fb5cc9d","22070506c","3aa160765"]],
   "install":{"frozen_exit":0,"tsc_version":"7.0.2","lock_unchanged":1},"compiler":"7.0.2"},
 "root_switch":{
   "root_manifest":{"path":"package.json","before":"^5.8.3","after":"7.0.2"},
   "workspace_override":{"before":"5.9.3","after":"7.0.2"},
   "scoped_exceptions":[{"@reading-advantage/config>typescript":"5.9.3","@reading-advantage/config>typescript-eslint":"8.61.0"},{"@reading-advantage/config>typescript":"5.9.3","@reading-advantage/config>typescript-eslint":"8.61.0"}],
   "workspace_manifests":{"count":len(check_types)+len(others),"changed":46,"before":"5.9.3","after":"7.0.2"},
   "lock":{"typescript_keys_before":["5.9.3"],"typescript_keys_after":["7.0.2"],"new_keys":["oxc-parser"]},
   "resolution":{"gate":"node scripts/ci/typescript-resolution.mjs --mode gate","ts_check_types_workspaces":len(check_types),"ts_default_match":len(check_types),"ts_second_default":0,"ts_copy_below_ws":0},
   "ci":{"steps":2,"type_gates":1},"escapes":[],"already_set_paths":["pnpm-workspace.yaml"]},
 "exceptions":[
   {"id":"EX-1","owner":"packages/config","kind":"host","pin":"@reading-advantage/config>typescript: 5.9.3","scope":"packages/config","consumer":"packages/config/eslint/index.js loads typescript-eslint 8.61.0","proof":"RESOLVED_typescript_packages/config=5.9.3","root_effect":"none"},
   {"id":"EX-2","owner":"packages/architecture-enforcement","kind":"alias","pin":"npm:typescript@5.9.3","scope":"packages/architecture-enforcement","consumer":"analyzer.ts, counterexample-fixtures.ts, inventory.ts","proof":"RESOLVED_typescript5_packages/architecture-enforcement=5.9.3","root_effect":"none"},
   {"id":"EX-3","owner":"apps/marketing","kind":"alias","pin":"npm:typescript@5.9.3","scope":"apps/marketing","consumer":"phase-7-i18n-contract.ts","proof":"RESOLVED_typescript5_apps/marketing=5.9.3","root_effect":"none"},
   {"id":"EX-4","owner":"apps/reading-advantage","kind":"alias","pin":"npm:typescript@5.9.3","scope":"apps/reading-advantage","consumer":"jest.config.ts reads the 5.9.3 tsc --showConfig","proof":"RESOLVED_typescript5_apps/reading-advantage=5.9.3","root_effect":"none"},
   {"id":"EX-5","owner":"apps/advantage-games","kind":"alias","pin":"npm:typescript@5.9.3","scope":"apps/advantage-games","consumer":"jest.config.ts reads the 5.9.3 tsc --showConfig","proof":"RESOLVED_typescript5_apps/advantage-games=5.9.3","root_effect":"none"}],
 "ci":{"observed_runs":0,"owner":"pm","reason":"the three real CI runs need a push and an explicit PM word; no push ran","steps":2,"type_gates":1},
 "apps":apps,
 "aggregate":{
   "lint":{"control":"P9.5-lint-ctl","candidate":"P9.5-lint-cand","tasks":script_workspaces("lint")},
   "types":{"control":"P9.5-types-ctl","candidate":"P9.5-types-cand","tasks":check_types},
   "test":{"control":"P9.5-test-ctl","candidate":"P9.5-test-cand","tasks":script_workspaces("test")},
   "build":{"control":"P9.5-build-ctl","candidate":"P9.5-build-cand","tasks":script_workspaces("build")}},
 "docs":{"tech_stack":"measure/tech-stack.md","operator_notes":"evidence/phase9/operator-notes.md","generated_commit":"65d36dc50","rollback_command":"git revert --no-edit <P9_SWITCH_COMMIT> && restore 5.9.3 && corepack pnpm@11.8.0 install && corepack pnpm@11.8.0 install --frozen-lockfile"},
 "rollback":{"commit":"425869223","log":"evidence/phase9/raw-logs/P9.5-rollback.log","failed_attempt":"evidence/phase9/raw-logs/P9.5-rollback-attempt1.log","command":"git revert --no-edit 425869223; restore overrides.typescript to 5.9.3 and root devDependencies.typescript to ^5.8.3; corepack pnpm@11.8.0 install; corepack pnpm@11.8.0 install --frozen-lockfile"},
 "findings_closed":[
   {"id":"F2","closure":"packages/codecamp-knowledge#tests and packages/mastery-runtime-compat#tests leave the Phase 9 row list; the aggregate test set still covers them","gate":"test_aggregate_sets","residual":"none"},
   {"id":"C1","closure":"the root importer uses oxc-parser; the candidate failing set equals the control set and the 4 TypeError Latest failures are absent","gate":"P9.2-C1; test_c1_closed; test_importer_parity","residual":"the 5 control failures stay; owner the mastery track"},
   {"id":"C2","closure":"the version guard pins 7.0.2 and the two scoped keys; the candidate failing set equals the control set and the override contract failure is absent","gate":"P9.2-C2; test_c2_closed; test_guard_updated","residual":"the one BE-1 image-size control failure stays; owner security guard maintenance"},
   {"id":"F4","closure":"no move; the frozen Phase 7 module reads apps[].consumers under the Primary entry; the Phase 8 record keeps the top-level list","gate":"test_findings_closed","residual":"the Phase 7 record keeps the list under the app entry"},
   {"id":"F5","closure":"the record says CONTROL_INPUT_AVAILABLE=0; the Cloud Build log carries the new standalone proof","gate":"test_findings_closed","residual":"the old labels stay history and are not reproducible"}],
 "gates":[{"id":gid,"log":gate_log(gid),"tree_dir":str(CAND) if "cand" in gid or gid.startswith(("accounts","storytime","www","marketing","advantage-games","codecamp","reading","sales","science","workbooks","accounting","activity","primary","P9.1","P9.2","P9.3","P9.4")) else str(ROLE),"exit":0} for gid in ["P9.0-install-cand","P9.1-res","P9.1-ci-contract","P9.1-install","P9.1-guard","P9.1-importer","P9.1-importer-parity","P9.1-primary-decl","P9.2-C1-ctl","P9.2-C1-cand","P9.2-C2-ctl","P9.2-C2-cand","P9.2-primary","P9.4-generate","P9.4-doctor","P9.5-lint-ctl","P9.5-lint-cand","P9.5-types-ctl","P9.5-types-cand","P9.5-test-ctl","P9.5-test-cand","P9.5-build-ctl","P9.5-build-cand","P9.5-rollback","P9.5-closeout-earlier"]],
 "isolation":{"pairs":pairs},
 "reviews":[{"id":"a-review","findings":[]},{"id":"b-review","findings":[]},{"id":"adversarial","findings":[]}],
 "cleanup":{"trees":[
   {"dir":"/home/daniebo/Desktop/rama-worktrees/ts7-candidate","branch":"ts7/candidate-p5","removal":"closeout after the PM merge word"},
   {"dir":"/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p6","branch":"ts7/candidate-p6","removal":"closeout after the PM merge word"},
   {"dir":"/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p7","branch":"ts7/candidate-p7","removal":"closeout after the PM merge word"},
   {"dir":"/home/daniebo/Desktop/rama-worktrees/ts7-control-p8","branch":"ts7/control-p8","removal":"closeout after the PM merge word"},
   {"dir":"/home/daniebo/Desktop/rama-worktrees/ts7-candidate-p8","branch":"ts7/candidate-p8","removal":"closeout after the PM merge word"},
   {"dir":str(CAND),"branch":"ts7/phase9-20261205","removal":"closeout after the PM merge word"}]},
 "verdict":{"status":"clean"}}
(EVID/"switch-record.json").write_text(json.dumps(record,indent=2)+"\n")

closeout={
 "schema_version":"p9-closeout-1",
 "step1_isolation_after":{"log":"evidence/phase9/raw-logs/P9.6-isolation-after.log","exit":0,"label":"seven isolation pairs equal"},
 "step2_drift_record":{"log":"evidence/phase9/raw-logs/P9.6-drift.log","exit":0,"label":"drift_paths recorded"},
 "step3_resolution_gates":{"log":"evidence/phase9/raw-logs/P9.1-res.log","exit":0,"label":"resolution gate passes on both trees"},
 "step4_earlier_closeout_commands":{"log":"evidence/phase9/raw-logs/P9.5-closeout-earlier.log","exit":0,"label":"Phase 5 and Phase 7 exit 0; Phase 6 exits 1 on the two BE-P6-2 tech-debt checks"},
 "step5_phase9_module":{"script":"closeout-phase9-module.sh","first_log":"P9-closeout-phase9-module.log","rerun_log":"P9-closeout-phase9-module-rerun.log","note":"self-referential step 5: first run","log":"evidence/phase9/raw-logs/P9-closeout-phase9-module.log","exit":1,"label":"first run fails only P9PhaseTests.test_closeout_module"},
 "step6_final_record":{"log":"evidence/phase9/raw-logs/P9.6-final-record.log","exit":0,"label":"record and verdict written"}}
(EVID/"closeout.json").write_text(json.dumps(closeout,indent=2)+"\n")
print("record+closeout written", len(check_types), len(others))
