# Initial gate baselines: Reading Standard Base

Track: `reading_standard_base_20261126`. Phase: P1. All runs use the worktree root
`/home/daniebo/Desktop/rama-worktrees/reading-standard-base` and the heavy-run wrapper. The phase base is
`3281fa0af7b3e23b78ae87e6ed815ad47b871a47`. The role base is the Red commit
`c8d963b9449023b7e860c82325dab40731a6fa90`. The Red change is the only commit in
`phase_base_sha..role_base_sha`.

## Install (P1.4)

Command: `HEAVY_PRIORITY=p1 /home/daniebo/Desktop/advantage-pr/scripts/jobs/heavy-run.sh -c 'pnpm install --frozen-lockfile'`

install exit: 0

The root `node_modules` directory exists after the run. The install adds no dependency. The wrapper log
holds `job ended exit 0` for this job. Three `tutorial-check` bin warnings appear; they do not change the
exit code.
