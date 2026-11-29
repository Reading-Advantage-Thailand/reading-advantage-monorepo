# TR8 pre-clean evidence (PM 2026-11-30 04:20 approval, picker run 6556)

Bounded pre-clean evidence only. No TR8 Red/Green, no production code, no browser
check, no Chrome resolver, no worktree or branch removal in this round.

## Source state (verified with git)

- Main checkout: `/home/daniebo/Desktop/rama-worktrees/ts7-phase3`, branch
  `ts7/phase3`, HEAD `5e7f0018908c59dd20cf2a3fcf9624d3fb1b2237`.
- Trial checkout: `/home/daniebo/Desktop/rama-worktrees/ts7-trial`, branch
  `ts7/trial-p3`, HEAD `f08a0339ad25c80ceaf014afa93c82dfae9f1884`.
- Trial `git status --short` before archiving: staged `A  .puppeteerrc.cjs`;
  unstaged ` M apps/activity-vinext-fixture/next-env.d.ts` and
  ` M apps/marketing/next-env.d.ts`; untracked `?? .ts59/` and `?? .ts71-beta/`.
  No other entry.

## Three exact binary-capable patches

Each patch is a `git diff --binary` of exactly one approved path. Each reverse
apply check ran against the trial index/worktree with
`git apply --check --reverse` and passed. SHA-256 is recorded below at the
explicit request of the approval.

- `puppeteerrc-staged.patch`: staged new file `.puppeteerrc.cjs`
  (42 lines, a Chrome resolver config). Reverse check: STAGED_REVERSE_OK.
  SHA-256 `ed78b4490f130fc4ab7893ad15b2d3c158065d46742f0eaa73decbfcfc07fa1a`.
- `next-env-activity-vinext-fixture-unstaged.patch`: unstaged build rewrite of
  `apps/activity-vinext-fixture/next-env.d.ts`. Reverse check: A_REVERSE_OK.
  SHA-256 `97a96d45b3d1255d61067726ce6fe1a95f346bca8e6e3f468718b121232563f5`.
- `next-env-marketing-unstaged.patch`: unstaged build rewrite of
  `apps/marketing/next-env.d.ts`. Reverse check: M_REVERSE_OK.
  SHA-256 `d3e3a3fdee69001888447af054aab1582affa4b6f74451026c69977149c6eedc`.

Both `next-env.d.ts` worktree files are byte-identical
(SHA-256 `a291a6b60536fec0a3b9d4ffd6d51179b463e9bc20281d7499d756813b4c07d5`).

## Two qualifying side-install archives

Both directories were measured uncompressed with `du -sb` and are below the
50 MB cap, so each was archived separately with size, path, version, and note.

- `ts59.tar.gz`: source path `$WT/.ts59/` in the trial worktree. Uncompressed
  size `23,645,226` bytes (< 50 MB). `package.json` name `ts7-trial-control`,
  private, dependency `typescript` pinned to `5.9.3`; `pnpm-lock.yaml` present.
  Archives the 5.9.3 control install. SHA-256
  `1549f6619531c9f75eddaf2b12b22483a838946d6817f426f0bc0b50021584f5`.
  Compressed size `4,427,624` bytes.
- `ts71-beta.tar.gz`: source path `$WT/.ts71-beta/` in the trial worktree.
  Uncompressed size `32,611,819` bytes (< 50 MB). `package.json` dependency
  `typescript` `^7.1.0-beta`; no lockfile. Archives the TR6 beta side install.
  SHA-256 `d53b77e7033a72d2883600d157f02e637cf3cf2c6f707a507bf395c9bcc6bf92`.
  Compressed size `10,740,245` bytes.

Tar listing for each archive shows exactly one top-level directory (`.ts59`
or `.ts71-beta`) and the expected `package.json` at its root; no other top-level
directory exists. `gzip -t` passes for both. No `>=50 MB` size change occurred,
so the size-only fallback did not apply.

## Verification commands

- `git diff --cached --binary -- .puppeteerrc.cjs` into `puppeteerrc-staged.patch`;
  `git diff --binary -- <path>` into each next-env patch.
- `git apply --check --reverse <patch>` in the trial worktree for each patch.
- `tar -tzf <archive>` and `gzip -t <archive>` for each archive.
- `sha256sum -c sha256sums.txt` over all five artifacts; result recorded in
  the commit evidence below.
- No hash field or manifest was added elsewhere. No new hash outside this
  evidence folder.
