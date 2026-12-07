# TypeScript 7 trial report (Phase 3, TR7)

One-compiler plan and PM report for the TypeScript 7.0.2 trial.

MATRIX_ROWS=14
PEER_CONSUMERS=19

## Memory and time

Per-workspace 5.9.3 control against 7.0.x trial, plus the Phase 1 baseline column. The 7.1 line is an extra data point only and decides no gate.

```memory-time-table
{
 "compiler_stable": "7.0.2",
 "compiler_control": "5.9.3",
 "rows": [
  {
   "workspace": "apps/accounting",
   "exit_5_9_3": 0,
   "exit_7_0_x": 0,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 0,
   "peak_rss_mib_5_9_3": 1728.5,
   "peak_rss_mib_7_0_x": 1050.1,
   "elapsed_s_5_9_3": 7.22,
   "elapsed_s_7_0_x": 3.1,
   "baseline_elapsed_s": null
  },
  {
   "workspace": "apps/accounts",
   "exit_5_9_3": 0,
   "exit_7_0_x": 1,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 1,
   "peak_rss_mib_5_9_3": 695.8,
   "peak_rss_mib_7_0_x": 239.4,
   "elapsed_s_5_9_3": 5.21,
   "elapsed_s_7_0_x": 2.62,
   "baseline_elapsed_s": null
  },
  {
   "workspace": "apps/activity-vinext-fixture",
   "exit_5_9_3": 0,
   "exit_7_0_x": 1,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 1,
   "peak_rss_mib_5_9_3": 454.5,
   "peak_rss_mib_7_0_x": 177.4,
   "elapsed_s_5_9_3": 1.46,
   "elapsed_s_7_0_x": 2.43,
   "baseline_elapsed_s": 11.431
  },
  {
   "workspace": "apps/advantage-games",
   "exit_5_9_3": 0,
   "exit_7_0_x": 0,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 0,
   "peak_rss_mib_5_9_3": 1024.8,
   "peak_rss_mib_7_0_x": 916.4,
   "elapsed_s_5_9_3": 7.43,
   "elapsed_s_7_0_x": 4.15,
   "baseline_elapsed_s": 17.332
  },
  {
   "workspace": "apps/codecamp-advantage",
   "exit_5_9_3": 0,
   "exit_7_0_x": 0,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 0,
   "peak_rss_mib_5_9_3": 903.8,
   "peak_rss_mib_7_0_x": 567.1,
   "elapsed_s_5_9_3": 4.26,
   "elapsed_s_7_0_x": 2.85,
   "baseline_elapsed_s": 30.709
  },
  {
   "workspace": "apps/marketing",
   "exit_5_9_3": 0,
   "exit_7_0_x": 1,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 2,
   "peak_rss_mib_5_9_3": 811.6,
   "peak_rss_mib_7_0_x": 241.0,
   "elapsed_s_5_9_3": 4.28,
   "elapsed_s_7_0_x": 2.55,
   "baseline_elapsed_s": 26.618
  },
  {
   "workspace": "apps/primary-advantage",
   "exit_5_9_3": 0,
   "exit_7_0_x": 0,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 0,
   "peak_rss_mib_5_9_3": 1975.6,
   "peak_rss_mib_7_0_x": 2082.1,
   "elapsed_s_5_9_3": 19.1,
   "elapsed_s_7_0_x": 6.05,
   "baseline_elapsed_s": 143.081
  },
  {
   "workspace": "apps/reading-advantage",
   "exit_5_9_3": 0,
   "exit_7_0_x": 1,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 9,
   "peak_rss_mib_5_9_3": 2256.9,
   "peak_rss_mib_7_0_x": 1455.9,
   "elapsed_s_5_9_3": 14.33,
   "elapsed_s_7_0_x": 3.59,
   "baseline_elapsed_s": null
  },
  {
   "workspace": "apps/sales-advantage",
   "exit_5_9_3": 0,
   "exit_7_0_x": 1,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 27,
   "peak_rss_mib_5_9_3": 898.5,
   "peak_rss_mib_7_0_x": 559.5,
   "elapsed_s_5_9_3": 4.32,
   "elapsed_s_7_0_x": 8.36,
   "baseline_elapsed_s": 28.59
  },
  {
   "workspace": "apps/science-advantage",
   "exit_5_9_3": 0,
   "exit_7_0_x": 1,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 2,
   "peak_rss_mib_5_9_3": 1198.1,
   "peak_rss_mib_7_0_x": 943.2,
   "elapsed_s_5_9_3": 7.53,
   "elapsed_s_7_0_x": 4.43,
   "baseline_elapsed_s": 61.297
  },
  {
   "workspace": "apps/storytime",
   "exit_5_9_3": 2,
   "exit_7_0_x": 1,
   "diagnostics_5_9_3": 4,
   "diagnostics_7_0_x": 106,
   "peak_rss_mib_5_9_3": 962.2,
   "peak_rss_mib_7_0_x": 701.0,
   "elapsed_s_5_9_3": 5.8,
   "elapsed_s_7_0_x": 3.07,
   "baseline_elapsed_s": null
  },
  {
   "workspace": "apps/workbooks",
   "exit_5_9_3": 0,
   "exit_7_0_x": 1,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 1,
   "peak_rss_mib_5_9_3": 684.7,
   "peak_rss_mib_7_0_x": 258.9,
   "elapsed_s_5_9_3": 2.54,
   "elapsed_s_7_0_x": 13.62,
   "baseline_elapsed_s": null
  },
  {
   "workspace": "apps/www-reading-advantage",
   "exit_5_9_3": 0,
   "exit_7_0_x": 1,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 10,
   "peak_rss_mib_5_9_3": 896.4,
   "peak_rss_mib_7_0_x": 586.6,
   "elapsed_s_5_9_3": 5.92,
   "elapsed_s_7_0_x": 8.25,
   "baseline_elapsed_s": 37.194
  },
  {
   "workspace": "packages/activity-react",
   "exit_5_9_3": 0,
   "exit_7_0_x": 1,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 18,
   "peak_rss_mib_5_9_3": 372.5,
   "peak_rss_mib_7_0_x": 176.6,
   "elapsed_s_5_9_3": 1.03,
   "elapsed_s_7_0_x": 2.38,
   "baseline_elapsed_s": 19.478
  },
  {
   "workspace": "packages/activity-runtime",
   "exit_5_9_3": 0,
   "exit_7_0_x": 0,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 0,
   "peak_rss_mib_5_9_3": 408.7,
   "peak_rss_mib_7_0_x": 260.4,
   "elapsed_s_5_9_3": 1.4,
   "elapsed_s_7_0_x": 2.47,
   "baseline_elapsed_s": 27.65
  },
  {
   "workspace": "packages/activity-tutorial",
   "exit_5_9_3": 0,
   "exit_7_0_x": 1,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 66,
   "peak_rss_mib_5_9_3": 376.4,
   "peak_rss_mib_7_0_x": 176.1,
   "elapsed_s_5_9_3": 1.09,
   "elapsed_s_7_0_x": 2.39,
   "baseline_elapsed_s": 10.701
  },
  {
   "workspace": "packages/advantage-play-kit",
   "exit_5_9_3": 0,
   "exit_7_0_x": 0,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 0,
   "peak_rss_mib_5_9_3": 681.2,
   "peak_rss_mib_7_0_x": 421.1,
   "elapsed_s_5_9_3": 3.19,
   "elapsed_s_7_0_x": 2.84,
   "baseline_elapsed_s": 15.121
  },
  {
   "workspace": "packages/advantage-play-kit-3d",
   "exit_5_9_3": 0,
   "exit_7_0_x": 1,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 14,
   "peak_rss_mib_5_9_3": 644.6,
   "peak_rss_mib_7_0_x": 335.3,
   "elapsed_s_5_9_3": 2.67,
   "elapsed_s_7_0_x": 2.59,
   "baseline_elapsed_s": null
  },
  {
   "workspace": "packages/ai",
   "exit_5_9_3": 0,
   "exit_7_0_x": 0,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 0,
   "peak_rss_mib_5_9_3": 520.2,
   "peak_rss_mib_7_0_x": 215.2,
   "elapsed_s_5_9_3": 2.02,
   "elapsed_s_7_0_x": 3.33,
   "baseline_elapsed_s": 16.687
  },
  {
   "workspace": "packages/api",
   "exit_5_9_3": 0,
   "exit_7_0_x": 0,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 0,
   "peak_rss_mib_5_9_3": 718.3,
   "peak_rss_mib_7_0_x": 458.8,
   "elapsed_s_5_9_3": 3.1,
   "elapsed_s_7_0_x": 2.65,
   "baseline_elapsed_s": 23.663
  },
  {
   "workspace": "packages/architecture-enforcement",
   "exit_5_9_3": 0,
   "exit_7_0_x": 1,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 522,
   "peak_rss_mib_5_9_3": 574.3,
   "peak_rss_mib_7_0_x": 238.6,
   "elapsed_s_5_9_3": 3.06,
   "elapsed_s_7_0_x": 2.61,
   "baseline_elapsed_s": null
  },
  {
   "workspace": "packages/auth",
   "exit_5_9_3": 0,
   "exit_7_0_x": 1,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 106,
   "peak_rss_mib_5_9_3": 571.5,
   "peak_rss_mib_7_0_x": 226.6,
   "elapsed_s_5_9_3": 2.82,
   "elapsed_s_7_0_x": 2.44,
   "baseline_elapsed_s": 16.256
  },
  {
   "workspace": "packages/auth-client",
   "exit_5_9_3": 0,
   "exit_7_0_x": 1,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 5,
   "peak_rss_mib_5_9_3": 454.0,
   "peak_rss_mib_7_0_x": 177.3,
   "elapsed_s_5_9_3": 1.34,
   "elapsed_s_7_0_x": 3.21,
   "baseline_elapsed_s": 11.352
  },
  {
   "workspace": "packages/avatar-kit",
   "exit_5_9_3": 0,
   "exit_7_0_x": 0,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 0,
   "peak_rss_mib_5_9_3": 411.7,
   "peak_rss_mib_7_0_x": 181.4,
   "elapsed_s_5_9_3": 1.28,
   "elapsed_s_7_0_x": 2.38,
   "baseline_elapsed_s": null
  },
  {
   "workspace": "packages/backend",
   "exit_5_9_3": 0,
   "exit_7_0_x": 0,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 0,
   "peak_rss_mib_5_9_3": 760.7,
   "peak_rss_mib_7_0_x": 695.8,
   "elapsed_s_5_9_3": 8.35,
   "elapsed_s_7_0_x": 3.9,
   "baseline_elapsed_s": null
  },
  {
   "workspace": "packages/codecamp-knowledge",
   "exit_5_9_3": 0,
   "exit_7_0_x": 1,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 11,
   "peak_rss_mib_5_9_3": 523.6,
   "peak_rss_mib_7_0_x": 182.1,
   "elapsed_s_5_9_3": 3.57,
   "elapsed_s_7_0_x": 2.46,
   "baseline_elapsed_s": 26.353
  },
  {
   "workspace": "packages/db",
   "exit_5_9_3": 0,
   "exit_7_0_x": 1,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 515,
   "peak_rss_mib_5_9_3": 884.6,
   "peak_rss_mib_7_0_x": 1199.0,
   "elapsed_s_5_9_3": 6.12,
   "elapsed_s_7_0_x": 4.45,
   "baseline_elapsed_s": 29.832
  },
  {
   "workspace": "packages/domain",
   "exit_5_9_3": 0,
   "exit_7_0_x": 1,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 3,
   "peak_rss_mib_5_9_3": 1139.2,
   "peak_rss_mib_7_0_x": 929.3,
   "elapsed_s_5_9_3": 7.69,
   "elapsed_s_7_0_x": 3.89,
   "baseline_elapsed_s": 33.982
  },
  {
   "workspace": "packages/game-cartridges",
   "exit_5_9_3": 0,
   "exit_7_0_x": 1,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 81,
   "peak_rss_mib_5_9_3": 1744.3,
   "peak_rss_mib_7_0_x": 930.2,
   "elapsed_s_5_9_3": 9.84,
   "elapsed_s_7_0_x": 4.44,
   "baseline_elapsed_s": 9.842
  },
  {
   "workspace": "packages/game-cartridges-3d",
   "exit_5_9_3": 0,
   "exit_7_0_x": 0,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 0,
   "peak_rss_mib_5_9_3": 709.2,
   "peak_rss_mib_7_0_x": 426.5,
   "elapsed_s_5_9_3": 3.78,
   "elapsed_s_7_0_x": 3.76,
   "baseline_elapsed_s": null
  },
  {
   "workspace": "packages/game-contracts",
   "exit_5_9_3": 0,
   "exit_7_0_x": 1,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 1,
   "peak_rss_mib_5_9_3": 541.4,
   "peak_rss_mib_7_0_x": 218.1,
   "elapsed_s_5_9_3": 2.06,
   "elapsed_s_7_0_x": 2.71,
   "baseline_elapsed_s": 11.653
  },
  {
   "workspace": "packages/integrations/github",
   "exit_5_9_3": 0,
   "exit_7_0_x": 1,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 17,
   "peak_rss_mib_5_9_3": 446.2,
   "peak_rss_mib_7_0_x": 181.3,
   "elapsed_s_5_9_3": 1.41,
   "elapsed_s_7_0_x": 2.55,
   "baseline_elapsed_s": 11.185
  },
  {
   "workspace": "packages/knowledge-space-core",
   "exit_5_9_3": 0,
   "exit_7_0_x": 0,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 0,
   "peak_rss_mib_5_9_3": 420.5,
   "peak_rss_mib_7_0_x": 177.3,
   "elapsed_s_5_9_3": 1.49,
   "elapsed_s_7_0_x": 2.37,
   "baseline_elapsed_s": 12.118
  },
  {
   "workspace": "packages/knowledge-space-practice",
   "exit_5_9_3": 0,
   "exit_7_0_x": 0,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 0,
   "peak_rss_mib_5_9_3": 420.2,
   "peak_rss_mib_7_0_x": 182.0,
   "elapsed_s_5_9_3": 1.36,
   "elapsed_s_7_0_x": 2.32,
   "baseline_elapsed_s": 12.001
  },
  {
   "workspace": "packages/mastery-runtime-compat",
   "exit_5_9_3": 0,
   "exit_7_0_x": 1,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 54,
   "peak_rss_mib_5_9_3": 483.1,
   "peak_rss_mib_7_0_x": 177.1,
   "elapsed_s_5_9_3": 1.64,
   "elapsed_s_7_0_x": 2.45,
   "baseline_elapsed_s": 13.298
  },
  {
   "workspace": "packages/practice-core",
   "exit_5_9_3": 0,
   "exit_7_0_x": 0,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 0,
   "peak_rss_mib_5_9_3": 327.4,
   "peak_rss_mib_7_0_x": 177.1,
   "elapsed_s_5_9_3": 0.8,
   "elapsed_s_7_0_x": 2.38,
   "baseline_elapsed_s": 8.365
  },
  {
   "workspace": "packages/sales-knowledge",
   "exit_5_9_3": 0,
   "exit_7_0_x": 1,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 1,
   "peak_rss_mib_5_9_3": 417.1,
   "peak_rss_mib_7_0_x": 182.0,
   "elapsed_s_5_9_3": 1.3,
   "elapsed_s_7_0_x": 8.47,
   "baseline_elapsed_s": null
  },
  {
   "workspace": "packages/srs-engine",
   "exit_5_9_3": 0,
   "exit_7_0_x": 0,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 0,
   "peak_rss_mib_5_9_3": 414.2,
   "peak_rss_mib_7_0_x": 176.9,
   "elapsed_s_5_9_3": 1.35,
   "elapsed_s_7_0_x": 2.34,
   "baseline_elapsed_s": 11.38
  },
  {
   "workspace": "packages/storage",
   "exit_5_9_3": 0,
   "exit_7_0_x": 0,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 0,
   "peak_rss_mib_5_9_3": 389.6,
   "peak_rss_mib_7_0_x": 181.5,
   "elapsed_s_5_9_3": 1.37,
   "elapsed_s_7_0_x": 2.47,
   "baseline_elapsed_s": 10.582
  },
  {
   "workspace": "packages/types",
   "exit_5_9_3": 0,
   "exit_7_0_x": 1,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 13,
   "peak_rss_mib_5_9_3": 502.8,
   "peak_rss_mib_7_0_x": 177.3,
   "elapsed_s_5_9_3": 1.74,
   "elapsed_s_7_0_x": 2.49,
   "baseline_elapsed_s": 15.237
  },
  {
   "workspace": "packages/webhooks",
   "exit_5_9_3": 0,
   "exit_7_0_x": 1,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 131,
   "peak_rss_mib_5_9_3": 640.2,
   "peak_rss_mib_7_0_x": 243.6,
   "elapsed_s_5_9_3": 2.52,
   "elapsed_s_7_0_x": 3.49,
   "baseline_elapsed_s": 19.006
  },
  {
   "workspace": "services/session-service",
   "exit_5_9_3": 0,
   "exit_7_0_x": 0,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 0,
   "peak_rss_mib_5_9_3": 389.1,
   "peak_rss_mib_7_0_x": 193.0,
   "elapsed_s_5_9_3": 1.21,
   "elapsed_s_7_0_x": 7.66,
   "baseline_elapsed_s": null
  },
  {
   "workspace": "services/worker",
   "exit_5_9_3": 0,
   "exit_7_0_x": 1,
   "diagnostics_5_9_3": 0,
   "diagnostics_7_0_x": 1,
   "peak_rss_mib_5_9_3": 362.5,
   "peak_rss_mib_7_0_x": 182.2,
   "elapsed_s_5_9_3": 1.12,
   "elapsed_s_7_0_x": 2.42,
   "baseline_elapsed_s": null
  }
 ],
 "beta_rows": [
  {
   "workspace": "apps/primary-advantage",
   "label": "extra data point",
   "gate_use": false,
   "compiler": "7.1.0-beta",
   "exit": 0,
   "diagnostics": 0
  },
  {
   "workspace": "packages/domain",
   "label": "extra data point",
   "gate_use": false,
   "compiler": "7.1.0-beta",
   "exit": 2,
   "diagnostics": 3
  },
  {
   "workspace": "packages/types",
   "label": "extra data point",
   "gate_use": false,
   "compiler": "7.1.0-beta",
   "exit": 0,
   "diagnostics": 0
  }
 ],
 "speed_claim": "slower",
 "memory_claim": "lower",
 "slower_workspaces": [
  "apps/activity-vinext-fixture",
  "apps/sales-advantage",
  "apps/workbooks",
  "apps/www-reading-advantage",
  "packages/activity-react",
  "packages/activity-runtime",
  "packages/activity-tutorial",
  "packages/ai",
  "packages/auth-client",
  "packages/avatar-kit",
  "packages/game-contracts",
  "packages/integrations/github",
  "packages/knowledge-space-core",
  "packages/knowledge-space-practice",
  "packages/mastery-runtime-compat",
  "packages/practice-core",
  "packages/sales-knowledge",
  "packages/srs-engine",
  "packages/storage",
  "packages/types",
  "packages/webhooks",
  "services/session-service",
  "services/worker"
 ]
}
```

## Regressions

The frozen trial found 40 regressions; 18 are fixed and 22 route to a PM decision, with none left open. The 10 record-shape checklist failures stay as documented tech-debt under the PM cap, listed with owners in the decision request.

```regression-summary
{
 "before_count": 40,
 "verdict_before": "regressions-found",
 "fixed": 18,
 "pm_decision": 22,
 "open": 0,
 "late": 0,
 "verdict_after": "regressions-found",
 "rows": [
  {
   "workspace": "apps/accounts",
   "kind": "tests",
   "fix_status": "pm-decision"
  },
  {
   "workspace": "apps/accounts",
   "kind": "types",
   "fix_status": "pm-decision"
  },
  {
   "workspace": "apps/activity-vinext-fixture",
   "kind": "types",
   "fix_status": "fixed"
  },
  {
   "workspace": "apps/marketing",
   "kind": "tests",
   "fix_status": "pm-decision"
  },
  {
   "workspace": "apps/marketing",
   "kind": "types",
   "fix_status": "pm-decision"
  },
  {
   "workspace": "apps/sales-advantage",
   "kind": "types",
   "fix_status": "fixed"
  },
  {
   "workspace": "apps/science-advantage",
   "kind": "tests",
   "fix_status": "pm-decision"
  },
  {
   "workspace": "apps/science-advantage",
   "kind": "types",
   "fix_status": "fixed"
  },
  {
   "workspace": "apps/storytime",
   "kind": "tests",
   "fix_status": "pm-decision"
  },
  {
   "workspace": "apps/storytime",
   "kind": "types",
   "fix_status": "pm-decision"
  },
  {
   "workspace": "apps/workbooks",
   "kind": "types",
   "fix_status": "fixed"
  },
  {
   "workspace": "apps/www-reading-advantage",
   "kind": "tests",
   "fix_status": "pm-decision"
  },
  {
   "workspace": "apps/www-reading-advantage",
   "kind": "types",
   "fix_status": "pm-decision"
  },
  {
   "workspace": "packages/activity-react",
   "kind": "tests",
   "fix_status": "pm-decision"
  },
  {
   "workspace": "packages/activity-react",
   "kind": "types",
   "fix_status": "pm-decision"
  },
  {
   "workspace": "packages/activity-tutorial",
   "kind": "tests",
   "fix_status": "pm-decision"
  },
  {
   "workspace": "packages/activity-tutorial",
   "kind": "types",
   "fix_status": "pm-decision"
  },
  {
   "workspace": "packages/advantage-play-kit",
   "kind": "tests",
   "fix_status": "fixed"
  },
  {
   "workspace": "packages/advantage-play-kit-3d",
   "kind": "types",
   "fix_status": "fixed"
  },
  {
   "workspace": "packages/ai",
   "kind": "tests",
   "fix_status": "pm-decision"
  },
  {
   "workspace": "packages/architecture-enforcement",
   "kind": "tests",
   "fix_status": "pm-decision"
  },
  {
   "workspace": "packages/architecture-enforcement",
   "kind": "types",
   "fix_status": "pm-decision"
  },
  {
   "workspace": "packages/auth",
   "kind": "types",
   "fix_status": "fixed"
  },
  {
   "workspace": "packages/auth-client",
   "kind": "types",
   "fix_status": "fixed"
  },
  {
   "workspace": "packages/backend",
   "kind": "tests",
   "fix_status": "pm-decision"
  },
  {
   "workspace": "packages/codecamp-knowledge",
   "kind": "tests",
   "fix_status": "pm-decision"
  },
  {
   "workspace": "packages/codecamp-knowledge",
   "kind": "types",
   "fix_status": "fixed"
  },
  {
   "workspace": "packages/config",
   "kind": "tests",
   "fix_status": "pm-decision"
  },
  {
   "workspace": "packages/db",
   "kind": "types",
   "fix_status": "fixed"
  },
  {
   "workspace": "packages/domain",
   "kind": "tests",
   "fix_status": "pm-decision"
  },
  {
   "workspace": "packages/domain",
   "kind": "types",
   "fix_status": "pm-decision"
  },
  {
   "workspace": "packages/game-cartridges",
   "kind": "types",
   "fix_status": "fixed"
  },
  {
   "workspace": "packages/game-contracts",
   "kind": "types",
   "fix_status": "fixed"
  },
  {
   "workspace": "packages/integrations/github",
   "kind": "types",
   "fix_status": "fixed"
  },
  {
   "workspace": "packages/mastery-runtime-compat",
   "kind": "tests",
   "fix_status": "pm-decision"
  },
  {
   "workspace": "packages/mastery-runtime-compat",
   "kind": "types",
   "fix_status": "fixed"
  },
  {
   "workspace": "packages/sales-knowledge",
   "kind": "types",
   "fix_status": "fixed"
  },
  {
   "workspace": "packages/types",
   "kind": "types",
   "fix_status": "fixed"
  },
  {
   "workspace": "packages/webhooks",
   "kind": "types",
   "fix_status": "fixed"
  },
  {
   "workspace": "services/worker",
   "kind": "types",
   "fix_status": "fixed"
  }
 ]
}
```

## Consumers

Every ownership-matrix consumer with its TypeScript 7 state and the action that removes the second install. A second peer pass covers every lockfile peer consumer. JA-1 member lists are a lower bound.

```consumer-table
{
 "rows": [
  {
   "consumer": "Root + workspace check-types (post-cutover target)",
   "ts7_state": "partial",
   "basis": "run",
   "action": "Cut every check-types script to the single TypeScript 7.0.2 compiler in Phase 5 once the frozen regression rows clear; remove the 5.9.3 workspace override.",
   "removes_second_install": true
  },
  {
   "consumer": "tsc invocations in package build scripts that emit JS + .d.ts",
   "ts7_state": "not-run",
   "basis": "static",
   "action": "Prove emit equivalence for the four tsc -p build scripts under TypeScript 7.0.2 in a Phase 5 byte-compare job; no second compiler.",
   "removes_second_install": true,
   "probe_log": "measure/tracks/typescript7_native_migration_20260710/evidence/phase3/trial/raw-logs/TR7-probe-emit.log"
  },
  {
   "consumer": "typescript-eslint",
   "ts7_state": "breaks",
   "basis": "static",
   "action": "Move type-aware linting to Oxlint with tsgolint on typescript-go in Phase 5; drop the TypeScript 5 programmatic API install.",
   "removes_second_install": true,
   "probe_log": "measure/tracks/typescript7_native_migration_20260710/evidence/phase3/trial/raw-logs/TR7-probe-typescript-eslint.log"
  },
  {
   "consumer": "ts-node",
   "ts7_state": "breaks",
   "basis": "static",
   "action": "Replace ts-node require hooks with the Node native type-stripping loader in Phase 5; no compiler API needed.",
   "removes_second_install": true,
   "probe_log": "measure/tracks/typescript7_native_migration_20260710/evidence/phase3/trial/raw-logs/TR7-probe-ts-node.log"
  },
  {
   "consumer": "tsup",
   "ts7_state": "partial",
   "basis": "static",
   "action": "Keep the esbuild bundle path and move declaration emit to the single TypeScript 7 compiler in Phase 5.",
   "removes_second_install": true,
   "probe_log": "measure/tracks/typescript7_native_migration_20260710/evidence/phase3/trial/raw-logs/TR7-probe-tsup.log"
  },
  {
   "consumer": "tsconfck",
   "ts7_state": "not-run",
   "basis": "static",
   "action": "No tsconfck reference exists in manifests or lockfile; keep tsconfig parsing on the single install in Phase 5.",
   "removes_second_install": true,
   "probe_log": "measure/tracks/typescript7_native_migration_20260710/evidence/phase3/trial/raw-logs/TR7-probe-tsconfck.log"
  },
  {
   "consumer": "commitlint (transitive peer)",
   "ts7_state": "works",
   "basis": "static",
   "action": "Static inference only: the root-manifest probe finds no compiler-API import and the zero-hit static scan does not prove runtime compatibility; keep the single install in Phase 5 and confirm the installed loader contract before rollout.",
   "removes_second_install": true,
   "probe_log": "measure/tracks/typescript7_native_migration_20260710/evidence/phase3/trial/raw-logs/TR7-probe-commitlint.log"
  },
  {
   "consumer": "vitest / @vitest/* runner",
   "ts7_state": "partial",
   "basis": "run",
   "action": "Rerun the vitest suites on the single install after the JavaScript-API test files migrate in Phase 5.",
   "removes_second_install": true
  },
  {
   "consumer": "jest / ts-jest runner",
   "ts7_state": "partial",
   "basis": "run",
   "action": "Rerun the Jest suites on the single install after the JavaScript-API test files migrate in Phase 5.",
   "removes_second_install": true
  },
  {
   "consumer": "@playwright/test runner",
   "ts7_state": "not-run",
   "basis": "static",
   "action": "Keep end-to-end suites out of the compiler gate; run the Phase 5 smoke on the single install.",
   "removes_second_install": true,
   "probe_log": "measure/tracks/typescript7_native_migration_20260710/evidence/phase3/trial/raw-logs/TR7-probe-playwright.log"
  },
  {
   "consumer": "Next.js next build / next typegen",
   "ts7_state": "not-run",
   "basis": "static",
   "action": "Gate each app build on the single TypeScript 7 compiler in Phase 5; no typegen second install.",
   "removes_second_install": true,
   "probe_log": "measure/tracks/typescript7_native_migration_20260710/evidence/phase3/trial/raw-logs/TR7-probe-next-build.log"
  },
  {
   "consumer": "Vinext/Vite vite build",
   "ts7_state": "works",
   "basis": "static",
   "action": "No change: Vite builds transpile without the compiler API on the single install.",
   "removes_second_install": true,
   "probe_log": "measure/tracks/typescript7_native_migration_20260710/evidence/phase3/trial/raw-logs/TR7-probe-vite-build.log"
  },
  {
   "consumer": "Drizzle Kit / drizzle-kit CLI",
   "ts7_state": "works",
   "basis": "static",
   "action": "No change: the CLI ships bundled with zero compiler-API imports; the scaffold pin text is not an install.",
   "removes_second_install": true,
   "probe_log": "measure/tracks/typescript7_native_migration_20260710/evidence/phase3/trial/raw-logs/TR7-probe-drizzle-kit.log"
  },
  {
   "consumer": "ESLint flat config loaders",
   "ts7_state": "works",
   "basis": "static",
   "action": "Keep the jiti config loader and drop the vestigial typescript peer in Phase 5; no API use.",
   "removes_second_install": true,
   "probe_log": "measure/tracks/typescript7_native_migration_20260710/evidence/phase3/trial/raw-logs/TR7-probe-eslint-loaders.log"
  }
 ],
 "other_peer_consumers": [
  "@trpc/client",
  "@trpc/react-query",
  "@trpc/server",
  "@typescript-eslint/eslint-plugin",
  "@typescript-eslint/parser",
  "@typescript-eslint/project-service",
  "@typescript-eslint/tsconfig-utils",
  "@typescript-eslint/type-utils",
  "@typescript-eslint/typescript-estree",
  "@typescript-eslint/utils",
  "cosmiconfig",
  "cosmiconfig-typescript-loader",
  "eslint-config-next",
  "next-intl",
  "ts-api-utils",
  "tsutils"
 ],
 "ja1_consumers": [
  {
   "workspace": "apps/accounts",
   "kind": "tests",
   "file": "apps/accounts/lib/server/company-identity-route-bindings.test.ts",
   "lower_bound": true,
   "api_members": [
    "Modifier",
    "Node",
    "ScriptKind",
    "ScriptTarget",
    "Statement",
    "SyntaxKind",
    "canHaveModifiers",
    "createSourceFile",
    "forEachChild",
    "getModifiers",
    "getText",
    "isFunctionDeclaration",
    "isIdentifier",
    "isPropertyAccessExpression",
    "isVariableStatement"
   ],
   "candidate": "oxc-parser",
   "owner": "TR7 / Phase 5"
  },
  {
   "workspace": "apps/accounts",
   "kind": "types",
   "file": "apps/accounts/lib/server/company-identity-route-bindings.test.ts",
   "lower_bound": true,
   "api_members": [
    "Modifier",
    "Node",
    "ScriptKind",
    "ScriptTarget",
    "Statement",
    "SyntaxKind",
    "canHaveModifiers",
    "createSourceFile",
    "forEachChild",
    "getModifiers",
    "getText",
    "isFunctionDeclaration",
    "isIdentifier",
    "isPropertyAccessExpression",
    "isVariableStatement"
   ],
   "candidate": "oxc-parser",
   "owner": "TR7 / Phase 5"
  },
  {
   "workspace": "apps/marketing",
   "kind": "tests",
   "file": "apps/marketing/app/__tests__/helpers/phase-7-i18n-contract.ts",
   "lower_bound": true,
   "api_members": [
    "BindingElement",
    "BindingName",
    "CallExpression",
    "CompilerOptions",
    "Declaration",
    "Expression",
    "FunctionLikeDeclaration",
    "Identifier",
    "JsxAttribute",
    "JsxEmit",
    "ModuleKind",
    "ModuleResolutionKind",
    "Node",
    "NodeFlags",
    "ObjectLiteralExpression",
    "PropertyAccessExpression",
    "PropertyAssignment",
    "ScriptKind",
    "ScriptTarget",
    "SourceFile",
    "StringLiteralLike",
    "Symbol",
    "SymbolFlags",
    "SyntaxKind",
    "TypeChecker",
    "VariableDeclaration",
    "createCompilerHost",
    "createProgram",
    "createSourceFile",
    "forEachChild",
    "getAliasedSymbol",
    "getPropertyOfType",
    "getResolvedSignature",
    "getSourceFile",
    "getSymbolAtLocation",
    "getTypeAtLocation",
    "getTypeChecker",
    "isArrayLiteralExpression",
    "isArrowFunction",
    "isAsExpression",
    "isBinaryExpression",
    "isBindingElement",
    "isBlock",
    "isCallExpression",
    "isClassDeclaration",
    "isClassExpression",
    "isConditionalExpression",
    "isElementAccessExpression",
    "isExportAssignment",
    "isExportDeclaration",
    "isExpressionStatement",
    "isFunctionDeclaration",
    "isFunctionExpression",
    "isIdentifier",
    "isImportDeclaration",
    "isJsxAttribute",
    "isJsxElement",
    "isJsxExpression",
    "isJsxFragment",
    "isJsxOpeningElement",
    "isJsxSelfClosingElement",
    "isJsxSpreadAttribute",
    "isJsxText",
    "isMethodDeclaration",
    "isNamedExports",
    "isNamedImports",
    "isNamespaceImport",
    "isNoSubstitutionTemplateLiteral",
    "isNonNullExpression",
    "isNumericLiteral",
    "isObjectBindingPattern",
    "isObjectLiteralExpression",
    "isOmittedExpression",
    "isParameter",
    "isParenthesizedExpression",
    "isPropertyAccessExpression",
    "isPropertyAssignment",
    "isReturnStatement",
    "isSpreadAssignment",
    "isSpreadElement",
    "isStringLiteral",
    "isStringLiteralLike",
    "isTemplateExpression",
    "isTypeAssertionExpression",
    "isTypeNode",
    "isTypeOfExpression",
    "isVariableDeclaration",
    "isVariableDeclarationList"
   ],
   "candidate": "none-yet",
   "owner": "TR7 / Phase 5",
   "action": "Phase 5 probes a supported replacement; AST-only oxc-parser does not cover host/emit/type-checker members; no product source change in Phase 3; rollout only after a corrected independent review passes. Source: 7.0.2 exports no JavaScript compiler API for the host members used by phase-7-i18n-contract.ts; TR7 probes a replacement in Phase 5.",
   "phase5_gate": "Unresolved in Phase 3; Phase 5 must land a supported replacement or an explicit unresolved gate before rollout."
  },
  {
   "workspace": "apps/marketing",
   "kind": "tests",
   "file": "apps/marketing/app/__tests__/helpers/route-handler-inventory.ts",
   "lower_bound": true,
   "api_members": [
    "Node",
    "ScriptKind",
    "ScriptTarget",
    "SyntaxKind",
    "canHaveModifiers",
    "createSourceFile",
    "getModifiers",
    "isExportDeclaration",
    "isFunctionDeclaration",
    "isIdentifier",
    "isNamedExports",
    "isVariableStatement"
   ],
   "candidate": "oxc-parser",
   "owner": "TR7 / Phase 5"
  },
  {
   "workspace": "apps/marketing",
   "kind": "types",
   "file": "apps/marketing/app/__tests__/helpers/phase-7-i18n-contract.ts",
   "lower_bound": true,
   "api_members": [
    "BindingElement",
    "BindingName",
    "CallExpression",
    "CompilerOptions",
    "Declaration",
    "Expression",
    "FunctionLikeDeclaration",
    "Identifier",
    "JsxAttribute",
    "JsxEmit",
    "ModuleKind",
    "ModuleResolutionKind",
    "Node",
    "NodeFlags",
    "ObjectLiteralExpression",
    "PropertyAccessExpression",
    "PropertyAssignment",
    "ScriptKind",
    "ScriptTarget",
    "SourceFile",
    "StringLiteralLike",
    "Symbol",
    "SymbolFlags",
    "SyntaxKind",
    "TypeChecker",
    "VariableDeclaration",
    "createCompilerHost",
    "createProgram",
    "createSourceFile",
    "forEachChild",
    "getAliasedSymbol",
    "getPropertyOfType",
    "getResolvedSignature",
    "getSourceFile",
    "getSymbolAtLocation",
    "getTypeAtLocation",
    "getTypeChecker",
    "isArrayLiteralExpression",
    "isArrowFunction",
    "isAsExpression",
    "isBinaryExpression",
    "isBindingElement",
    "isBlock",
    "isCallExpression",
    "isClassDeclaration",
    "isClassExpression",
    "isConditionalExpression",
    "isElementAccessExpression",
    "isExportAssignment",
    "isExportDeclaration",
    "isExpressionStatement",
    "isFunctionDeclaration",
    "isFunctionExpression",
    "isIdentifier",
    "isImportDeclaration",
    "isJsxAttribute",
    "isJsxElement",
    "isJsxExpression",
    "isJsxFragment",
    "isJsxOpeningElement",
    "isJsxSelfClosingElement",
    "isJsxSpreadAttribute",
    "isJsxText",
    "isMethodDeclaration",
    "isNamedExports",
    "isNamedImports",
    "isNamespaceImport",
    "isNoSubstitutionTemplateLiteral",
    "isNonNullExpression",
    "isNumericLiteral",
    "isObjectBindingPattern",
    "isObjectLiteralExpression",
    "isOmittedExpression",
    "isParameter",
    "isParenthesizedExpression",
    "isPropertyAccessExpression",
    "isPropertyAssignment",
    "isReturnStatement",
    "isSpreadAssignment",
    "isSpreadElement",
    "isStringLiteral",
    "isStringLiteralLike",
    "isTemplateExpression",
    "isTypeAssertionExpression",
    "isTypeNode",
    "isTypeOfExpression",
    "isVariableDeclaration",
    "isVariableDeclarationList"
   ],
   "candidate": "none-yet",
   "owner": "TR7 / Phase 5",
   "action": "Phase 5 probes a supported replacement; AST-only oxc-parser does not cover host/emit/type-checker members; no product source change in Phase 3; rollout only after a corrected independent review passes. Source: 7.0.2 exports no JavaScript compiler API for the host members used by phase-7-i18n-contract.ts; TR7 probes a replacement in Phase 5.",
   "phase5_gate": "Unresolved in Phase 3; Phase 5 must land a supported replacement or an explicit unresolved gate before rollout."
  },
  {
   "workspace": "apps/marketing",
   "kind": "types",
   "file": "apps/marketing/app/__tests__/helpers/route-handler-inventory.ts",
   "lower_bound": true,
   "api_members": [
    "Node",
    "ScriptKind",
    "ScriptTarget",
    "SyntaxKind",
    "canHaveModifiers",
    "createSourceFile",
    "getModifiers",
    "isExportDeclaration",
    "isFunctionDeclaration",
    "isIdentifier",
    "isNamedExports",
    "isVariableStatement"
   ],
   "candidate": "oxc-parser",
   "owner": "TR7 / Phase 5"
  },
  {
   "workspace": "apps/science-advantage",
   "kind": "tests",
   "indirect_via": "@typescript-eslint/typescript-estree",
   "candidate": "none-yet",
   "owner": "TR7 / Phase 5",
   "action": "Phase 5 probes a supported replacement for the indirect path @typescript-eslint/typescript-estree; no product source change in Phase 3; rollout only after a corrected independent review passes. Source: The API is reached through @typescript-eslint/typescript-estree; no file in apps/science-advantage imports typescript directly. TR7 lists the import path and Phase 5 picks a replacement.",
   "evidence": "JA-1 fence indirect_via @typescript-eslint/typescript-estree; candidate 'none-yet'; covers 6 trial rows"
  },
  {
   "workspace": "apps/storytime",
   "kind": "tests",
   "file": "apps/storytime/__tests__/look-2d-sound.test.ts",
   "lower_bound": true,
   "api_members": [
    "Node",
    "ScriptKind",
    "ScriptTarget",
    "StringLiteralLike",
    "createSourceFile",
    "forEachChild",
    "isCallExpression",
    "isExportDeclaration",
    "isIdentifier",
    "isImportDeclaration",
    "isJsxOpeningElement",
    "isJsxSelfClosingElement",
    "isPropertyAccessExpression",
    "isStringLiteralLike"
   ],
   "candidate": "oxc-parser",
   "owner": "TR7 / Phase 5"
  },
  {
   "workspace": "apps/storytime",
   "kind": "tests",
   "file": "apps/storytime/__tests__/look-brand-chrome.test.ts",
   "lower_bound": true,
   "api_members": [
    "Node",
    "ScriptKind",
    "ScriptTarget",
    "createSourceFile",
    "forEachChild",
    "getText",
    "isIdentifier",
    "isJsxAttribute",
    "isJsxExpression",
    "isJsxOpeningElement",
    "isJsxSelfClosingElement",
    "isStringLiteral",
    "isVariableDeclaration"
   ],
   "candidate": "oxc-parser",
   "owner": "TR7 / Phase 5"
  },
  {
   "workspace": "apps/storytime",
   "kind": "tests",
   "file": "apps/storytime/__tests__/look-frame.test.tsx",
   "lower_bound": true,
   "api_members": [
    "Node",
    "ScriptKind",
    "ScriptTarget",
    "createSourceFile",
    "forEachChild",
    "getText",
    "isIdentifier",
    "isJsxAttribute",
    "isJsxOpeningElement",
    "isJsxSelfClosingElement",
    "isStringLiteralLike"
   ],
   "candidate": "oxc-parser",
   "owner": "TR7 / Phase 5"
  },
  {
   "workspace": "apps/storytime",
   "kind": "tests",
   "file": "apps/storytime/__tests__/look-reduced-motion.test.ts",
   "lower_bound": true,
   "api_members": [
    "Node",
    "ScriptKind",
    "ScriptTarget",
    "createSourceFile",
    "forEachChild",
    "isImportDeclaration",
    "isJsxText",
    "isStringLiteralLike",
    "isTemplateHead",
    "isTemplateMiddle"
   ],
   "candidate": "oxc-parser",
   "owner": "TR7 / Phase 5"
  },
  {
   "workspace": "apps/storytime",
   "kind": "tests",
   "file": "apps/storytime/__tests__/phase1-boundary.test.ts",
   "lower_bound": true,
   "api_members": [
    "CompilerOptions",
    "Node",
    "ScriptTarget",
    "SyntaxKind",
    "createSourceFile",
    "forEachChild",
    "isCallExpression",
    "isExportDeclaration",
    "isExternalModuleReference",
    "isIdentifier",
    "isImportDeclaration",
    "isImportEqualsDeclaration",
    "isStringLiteralLike",
    "parseJsonConfigFileContent",
    "readConfigFile",
    "resolveModuleName",
    "sys"
   ],
   "candidate": "none-yet",
   "owner": "TR7 / Phase 5",
   "action": "Phase 5 probes a supported replacement; AST-only oxc-parser does not cover host/emit/type-checker members; no product source change in Phase 3; rollout only after a corrected independent review passes. Source: 7.0.2 exports no JavaScript compiler API for the host members used by phase1-boundary.test.ts; TR7 probes a replacement in Phase 5.",
   "phase5_gate": "Unresolved in Phase 3; Phase 5 must land a supported replacement or an explicit unresolved gate before rollout."
  },
  {
   "workspace": "apps/storytime",
   "kind": "tests",
   "file": "apps/storytime/__tests__/phase2-program.test.ts",
   "lower_bound": true,
   "api_members": [
    "Node",
    "ScriptTarget",
    "createSourceFile",
    "forEachChild",
    "getText",
    "isArrayLiteralExpression",
    "isCallExpression",
    "isStringLiteral",
    "isVariableDeclaration"
   ],
   "candidate": "oxc-parser",
   "owner": "TR7 / Phase 5"
  },
  {
   "workspace": "apps/storytime",
   "kind": "tests",
   "file": "apps/storytime/__tests__/phase2-shared-package.test.ts",
   "lower_bound": true,
   "api_members": [
    "Node",
    "ScriptTarget",
    "SyntaxKind",
    "createSourceFile",
    "forEachChild",
    "isCallExpression",
    "isExportDeclaration",
    "isExternalModuleReference",
    "isIdentifier",
    "isImportDeclaration",
    "isImportEqualsDeclaration",
    "isStringLiteralLike"
   ],
   "candidate": "oxc-parser",
   "owner": "TR7 / Phase 5"
  },
  {
   "workspace": "apps/storytime",
   "kind": "types",
   "file": "apps/storytime/__tests__/look-2d-sound.test.ts",
   "lower_bound": true,
   "api_members": [
    "Node",
    "ScriptKind",
    "ScriptTarget",
    "StringLiteralLike",
    "createSourceFile",
    "forEachChild",
    "isCallExpression",
    "isExportDeclaration",
    "isIdentifier",
    "isImportDeclaration",
    "isJsxOpeningElement",
    "isJsxSelfClosingElement",
    "isPropertyAccessExpression",
    "isStringLiteralLike"
   ],
   "candidate": "oxc-parser",
   "owner": "TR7 / Phase 5"
  },
  {
   "workspace": "apps/storytime",
   "kind": "types",
   "file": "apps/storytime/__tests__/look-brand-chrome.test.ts",
   "lower_bound": true,
   "api_members": [
    "Node",
    "ScriptKind",
    "ScriptTarget",
    "createSourceFile",
    "forEachChild",
    "getText",
    "isIdentifier",
    "isJsxAttribute",
    "isJsxExpression",
    "isJsxOpeningElement",
    "isJsxSelfClosingElement",
    "isStringLiteral",
    "isVariableDeclaration"
   ],
   "candidate": "oxc-parser",
   "owner": "TR7 / Phase 5"
  },
  {
   "workspace": "apps/storytime",
   "kind": "types",
   "file": "apps/storytime/__tests__/look-frame.test.tsx",
   "lower_bound": true,
   "api_members": [
    "Node",
    "ScriptKind",
    "ScriptTarget",
    "createSourceFile",
    "forEachChild",
    "getText",
    "isIdentifier",
    "isJsxAttribute",
    "isJsxOpeningElement",
    "isJsxSelfClosingElement",
    "isStringLiteralLike"
   ],
   "candidate": "oxc-parser",
   "owner": "TR7 / Phase 5"
  },
  {
   "workspace": "apps/storytime",
   "kind": "types",
   "file": "apps/storytime/__tests__/look-reduced-motion.test.ts",
   "lower_bound": true,
   "api_members": [
    "Node",
    "ScriptKind",
    "ScriptTarget",
    "createSourceFile",
    "forEachChild",
    "isImportDeclaration",
    "isJsxText",
    "isStringLiteralLike",
    "isTemplateHead",
    "isTemplateMiddle"
   ],
   "candidate": "oxc-parser",
   "owner": "TR7 / Phase 5"
  },
  {
   "workspace": "apps/storytime",
   "kind": "types",
   "file": "apps/storytime/__tests__/phase1-boundary.test.ts",
   "lower_bound": true,
   "api_members": [
    "CompilerOptions",
    "Node",
    "ScriptTarget",
    "SyntaxKind",
    "createSourceFile",
    "forEachChild",
    "isCallExpression",
    "isExportDeclaration",
    "isExternalModuleReference",
    "isIdentifier",
    "isImportDeclaration",
    "isImportEqualsDeclaration",
    "isStringLiteralLike",
    "parseJsonConfigFileContent",
    "readConfigFile",
    "resolveModuleName",
    "sys"
   ],
   "candidate": "none-yet",
   "owner": "TR7 / Phase 5",
   "action": "Phase 5 probes a supported replacement; AST-only oxc-parser does not cover host/emit/type-checker members; no product source change in Phase 3; rollout only after a corrected independent review passes. Source: 7.0.2 exports no JavaScript compiler API for the host members used by phase1-boundary.test.ts; TR7 probes a replacement in Phase 5.",
   "phase5_gate": "Unresolved in Phase 3; Phase 5 must land a supported replacement or an explicit unresolved gate before rollout."
  },
  {
   "workspace": "apps/storytime",
   "kind": "types",
   "file": "apps/storytime/__tests__/phase2-program.test.ts",
   "lower_bound": true,
   "api_members": [
    "Node",
    "ScriptTarget",
    "createSourceFile",
    "forEachChild",
    "getText",
    "isArrayLiteralExpression",
    "isCallExpression",
    "isStringLiteral",
    "isVariableDeclaration"
   ],
   "candidate": "oxc-parser",
   "owner": "TR7 / Phase 5"
  },
  {
   "workspace": "apps/storytime",
   "kind": "types",
   "file": "apps/storytime/__tests__/phase2-shared-package.test.ts",
   "lower_bound": true,
   "api_members": [
    "Node",
    "ScriptTarget",
    "SyntaxKind",
    "createSourceFile",
    "forEachChild",
    "isCallExpression",
    "isExportDeclaration",
    "isExternalModuleReference",
    "isIdentifier",
    "isImportDeclaration",
    "isImportEqualsDeclaration",
    "isStringLiteralLike"
   ],
   "candidate": "oxc-parser",
   "owner": "TR7 / Phase 5"
  },
  {
   "workspace": "apps/www-reading-advantage",
   "kind": "tests",
   "file": "apps/www-reading-advantage/src/__tests__/phase-3-group-b-types.test.ts",
   "lower_bound": true,
   "api_members": [
    "Node",
    "ScriptKind",
    "ScriptTarget",
    "createSourceFile",
    "forEachChild",
    "getText",
    "isAsExpression",
    "isNonNullExpression",
    "isSatisfiesExpression",
    "isTypeAssertionExpression"
   ],
   "candidate": "oxc-parser",
   "owner": "TR7 / Phase 5"
  },
  {
   "workspace": "apps/www-reading-advantage",
   "kind": "types",
   "file": "apps/www-reading-advantage/src/__tests__/phase-3-group-b-types.test.ts",
   "lower_bound": true,
   "api_members": [
    "Node",
    "ScriptKind",
    "ScriptTarget",
    "createSourceFile",
    "forEachChild",
    "getText",
    "isAsExpression",
    "isNonNullExpression",
    "isSatisfiesExpression",
    "isTypeAssertionExpression"
   ],
   "candidate": "oxc-parser",
   "owner": "TR7 / Phase 5"
  },
  {
   "workspace": "packages/activity-react",
   "kind": "tests",
   "file": "packages/activity-react/src/__tests__/package-boundaries.test.ts",
   "lower_bound": true,
   "api_members": [
    "ScriptTarget",
    "SyntaxKind",
    "canHaveModifiers",
    "createSourceFile",
    "getJSDocCommentsAndTags",
    "getLineAndCharacterOfPosition",
    "getModifiers",
    "getStart",
    "isClassDeclaration",
    "isFunctionDeclaration",
    "isImportDeclaration",
    "isInterfaceDeclaration",
    "isStringLiteral",
    "isTypeAliasDeclaration"
   ],
   "candidate": "oxc-parser",
   "owner": "TR7 / Phase 5"
  },
  {
   "workspace": "packages/activity-react",
   "kind": "types",
   "file": "packages/activity-react/src/__tests__/package-boundaries.test.ts",
   "lower_bound": true,
   "api_members": [
    "ScriptTarget",
    "SyntaxKind",
    "canHaveModifiers",
    "createSourceFile",
    "getJSDocCommentsAndTags",
    "getLineAndCharacterOfPosition",
    "getModifiers",
    "getStart",
    "isClassDeclaration",
    "isFunctionDeclaration",
    "isImportDeclaration",
    "isInterfaceDeclaration",
    "isStringLiteral",
    "isTypeAliasDeclaration"
   ],
   "candidate": "oxc-parser",
   "owner": "TR7 / Phase 5"
  },
  {
   "workspace": "packages/activity-tutorial",
   "kind": "tests",
   "file": "packages/activity-tutorial/src/checker.ts",
   "lower_bound": true,
   "api_members": [
    "ConciseBody",
    "Diagnostic",
    "Expression",
    "ObjectLiteralExpression",
    "ParameterDeclaration",
    "PropertyName",
    "ScriptKind",
    "ScriptTarget",
    "SourceFile",
    "SyntaxKind",
    "createSourceFile",
    "isArrayLiteralExpression",
    "isArrowFunction",
    "isAsExpression",
    "isBinaryExpression",
    "isBlock",
    "isFunctionDeclaration",
    "isFunctionExpression",
    "isIdentifier",
    "isNoSubstitutionTemplateLiteral",
    "isNumericLiteral",
    "isObjectLiteralExpression",
    "isParenthesizedExpression",
    "isPropertyAssignment",
    "isReturnStatement",
    "isSatisfiesExpression",
    "isShorthandPropertyAssignment",
    "isStringLiteral",
    "isVariableStatement"
   ],
   "candidate": "oxc-parser",
   "owner": "TR7 / Phase 5"
  },
  {
   "workspace": "packages/activity-tutorial",
   "kind": "types",
   "file": "packages/activity-tutorial/src/checker.ts",
   "lower_bound": true,
   "api_members": [
    "ConciseBody",
    "Diagnostic",
    "Expression",
    "ObjectLiteralExpression",
    "ParameterDeclaration",
    "PropertyName",
    "ScriptKind",
    "ScriptTarget",
    "SourceFile",
    "SyntaxKind",
    "createSourceFile",
    "isArrayLiteralExpression",
    "isArrowFunction",
    "isAsExpression",
    "isBinaryExpression",
    "isBlock",
    "isFunctionDeclaration",
    "isFunctionExpression",
    "isIdentifier",
    "isNoSubstitutionTemplateLiteral",
    "isNumericLiteral",
    "isObjectLiteralExpression",
    "isParenthesizedExpression",
    "isPropertyAssignment",
    "isReturnStatement",
    "isSatisfiesExpression",
    "isShorthandPropertyAssignment",
    "isStringLiteral",
    "isVariableStatement"
   ],
   "candidate": "oxc-parser",
   "owner": "TR7 / Phase 5"
  },
  {
   "workspace": "packages/architecture-enforcement",
   "kind": "tests",
   "file": "packages/architecture-enforcement/src/__tests__/architecture-analyzer-cost.test.ts",
   "lower_bound": true,
   "api_members": [
    "Node",
    "ScriptTarget",
    "createSourceFile",
    "forEachChild",
    "isPropertyAccessExpression"
   ],
   "candidate": "oxc-parser",
   "owner": "TR7 / Phase 5"
  },
  {
   "workspace": "packages/architecture-enforcement",
   "kind": "tests",
   "file": "packages/architecture-enforcement/src/analyzer.ts",
   "lower_bound": true,
   "api_members": [
    "CallExpression",
    "Diagnostic",
    "DiagnosticCategory",
    "ExportDeclaration",
    "Expression",
    "Identifier",
    "ImportDeclaration",
    "NewExpression",
    "Node",
    "NodeFlags",
    "ScriptKind",
    "ScriptTarget",
    "SourceFile",
    "SyntaxKind",
    "createSourceFile",
    "forEachChild",
    "getLineAndCharacterOfPosition",
    "getStart",
    "isAsExpression",
    "isAwaitExpression",
    "isBinaryExpression",
    "isBlock",
    "isCallExpression",
    "isCatchClause",
    "isClassDeclaration",
    "isClassExpression",
    "isClassLike",
    "isElementAccessExpression",
    "isExportDeclaration",
    "isForInStatement",
    "isForOfStatement",
    "isForStatement",
    "isFunctionDeclaration",
    "isFunctionExpression",
    "isFunctionLike",
    "isIdentifier",
    "isImportDeclaration",
    "isNamedExports",
    "isNamespaceImport",
    "isNewExpression",
    "isNonNullExpression",
    "isParameter",
    "isParenthesizedExpression",
    "isPropertyAccessExpression",
    "isStringLiteralLike",
    "isVariableDeclaration",
    "isVariableDeclarationList",
    "isVariableStatement",
    "parseConfigFileTextToJson",
    "parseJsonConfigFileContent",
    "sys"
   ],
   "candidate": "none-yet",
   "owner": "TR7 / Phase 5",
   "action": "Phase 5 probes a supported replacement; AST-only oxc-parser does not cover host/emit/type-checker members; no product source change in Phase 3; rollout only after a corrected independent review passes. Source: 7.0.2 exports no JavaScript compiler API for the host members used by analyzer.ts; TR7 probes a replacement in Phase 5.",
   "phase5_gate": "Unresolved in Phase 3; Phase 5 must land a supported replacement or an explicit unresolved gate before rollout."
  },
  {
   "workspace": "packages/architecture-enforcement",
   "kind": "tests",
   "file": "packages/architecture-enforcement/src/counterexample-fixtures.ts",
   "lower_bound": true,
   "api_members": [
    "Diagnostic",
    "ScriptKind",
    "ScriptTarget",
    "SourceFile",
    "createSourceFile"
   ],
   "candidate": "oxc-parser",
   "owner": "TR7 / Phase 5"
  },
  {
   "workspace": "packages/architecture-enforcement",
   "kind": "tests",
   "file": "packages/architecture-enforcement/src/inventory.ts",
   "lower_bound": true,
   "api_members": [
    "CallExpression",
    "Diagnostic",
    "Expression",
    "Node",
    "ScriptKind",
    "ScriptTarget",
    "SourceFile",
    "SyntaxKind",
    "createSourceFile",
    "forEachChild",
    "getLineAndCharacterOfPosition",
    "getStart",
    "isCallExpression",
    "isElementAccessExpression",
    "isExportDeclaration",
    "isIdentifier",
    "isImportDeclaration",
    "isNamespaceImport",
    "isPropertyAccessExpression",
    "isStringLiteralLike"
   ],
   "candidate": "oxc-parser",
   "owner": "TR7 / Phase 5"
  },
  {
   "workspace": "packages/architecture-enforcement",
   "kind": "types",
   "file": "packages/architecture-enforcement/src/__tests__/architecture-analyzer-cost.test.ts",
   "lower_bound": true,
   "api_members": [
    "Node",
    "ScriptTarget",
    "createSourceFile",
    "forEachChild",
    "isPropertyAccessExpression"
   ],
   "candidate": "oxc-parser",
   "owner": "TR7 / Phase 5"
  },
  {
   "workspace": "packages/architecture-enforcement",
   "kind": "types",
   "file": "packages/architecture-enforcement/src/analyzer.ts",
   "lower_bound": true,
   "api_members": [
    "CallExpression",
    "Diagnostic",
    "DiagnosticCategory",
    "ExportDeclaration",
    "Expression",
    "Identifier",
    "ImportDeclaration",
    "NewExpression",
    "Node",
    "NodeFlags",
    "ScriptKind",
    "ScriptTarget",
    "SourceFile",
    "SyntaxKind",
    "createSourceFile",
    "forEachChild",
    "getLineAndCharacterOfPosition",
    "getStart",
    "isAsExpression",
    "isAwaitExpression",
    "isBinaryExpression",
    "isBlock",
    "isCallExpression",
    "isCatchClause",
    "isClassDeclaration",
    "isClassExpression",
    "isClassLike",
    "isElementAccessExpression",
    "isExportDeclaration",
    "isForInStatement",
    "isForOfStatement",
    "isForStatement",
    "isFunctionDeclaration",
    "isFunctionExpression",
    "isFunctionLike",
    "isIdentifier",
    "isImportDeclaration",
    "isNamedExports",
    "isNamespaceImport",
    "isNewExpression",
    "isNonNullExpression",
    "isParameter",
    "isParenthesizedExpression",
    "isPropertyAccessExpression",
    "isStringLiteralLike",
    "isVariableDeclaration",
    "isVariableDeclarationList",
    "isVariableStatement",
    "parseConfigFileTextToJson",
    "parseJsonConfigFileContent",
    "sys"
   ],
   "candidate": "none-yet",
   "owner": "TR7 / Phase 5",
   "action": "Phase 5 probes a supported replacement; AST-only oxc-parser does not cover host/emit/type-checker members; no product source change in Phase 3; rollout only after a corrected independent review passes. Source: 7.0.2 exports no JavaScript compiler API for the host members used by analyzer.ts; TR7 probes a replacement in Phase 5.",
   "phase5_gate": "Unresolved in Phase 3; Phase 5 must land a supported replacement or an explicit unresolved gate before rollout."
  },
  {
   "workspace": "packages/architecture-enforcement",
   "kind": "types",
   "file": "packages/architecture-enforcement/src/counterexample-fixtures.ts",
   "lower_bound": true,
   "api_members": [
    "Diagnostic",
    "ScriptKind",
    "ScriptTarget",
    "SourceFile",
    "createSourceFile"
   ],
   "candidate": "oxc-parser",
   "owner": "TR7 / Phase 5"
  },
  {
   "workspace": "packages/architecture-enforcement",
   "kind": "types",
   "file": "packages/architecture-enforcement/src/inventory.ts",
   "lower_bound": true,
   "api_members": [
    "CallExpression",
    "Diagnostic",
    "Expression",
    "Node",
    "ScriptKind",
    "ScriptTarget",
    "SourceFile",
    "SyntaxKind",
    "createSourceFile",
    "forEachChild",
    "getLineAndCharacterOfPosition",
    "getStart",
    "isCallExpression",
    "isElementAccessExpression",
    "isExportDeclaration",
    "isIdentifier",
    "isImportDeclaration",
    "isNamespaceImport",
    "isPropertyAccessExpression",
    "isStringLiteralLike"
   ],
   "candidate": "oxc-parser",
   "owner": "TR7 / Phase 5"
  },
  {
   "workspace": "packages/backend",
   "kind": "tests",
   "indirect_via": "../architecture-enforcement/src/analyzer.ts",
   "candidate": "none-yet",
   "owner": "TR7 / Phase 5",
   "action": "Phase 5 probes a supported replacement for the indirect path ../architecture-enforcement/src/analyzer.ts; no product source change in Phase 3; rollout only after a corrected independent review passes. Source: The API is reached through ../architecture-enforcement/src/analyzer.ts; no file in packages/backend imports typescript directly. TR7 lists the import path and Phase 5 picks a replacement.",
   "evidence": "JA-1 fence indirect_via ../architecture-enforcement/src/analyzer.ts; candidate 'none-yet'; covers 1 trial rows"
  },
  {
   "workspace": "packages/codecamp-knowledge",
   "kind": "tests",
   "indirect_via": "@reading-advantage/activity-tutorial",
   "candidate": "none-yet",
   "owner": "TR7 / Phase 5",
   "action": "Phase 5 probes a supported replacement for the indirect path @reading-advantage/activity-tutorial; no product source change in Phase 3; rollout only after a corrected independent review passes. Source: The API is reached through @reading-advantage/activity-tutorial; no file in packages/codecamp-knowledge imports typescript directly. TR7 lists the import path and Phase 5 picks a replacement.",
   "evidence": "JA-1 fence indirect_via @reading-advantage/activity-tutorial; candidate 'none-yet'; covers 2 trial rows"
  },
  {
   "workspace": "packages/config",
   "kind": "tests",
   "file": "packages/config/src/__tests__/wave2-observability-provider-guard.test.ts",
   "lower_bound": true,
   "api_members": [
    "CallExpression",
    "Node",
    "ScriptKind",
    "ScriptTarget",
    "createSourceFile",
    "forEachChild",
    "getLineAndCharacterOfPosition",
    "getStart",
    "isCallExpression",
    "isIdentifier",
    "isPropertyAccessExpression"
   ],
   "candidate": "oxc-parser",
   "owner": "TR7 / Phase 5"
  },
  {
   "workspace": "packages/domain",
   "kind": "tests",
   "file": "packages/domain/src/primary-books/print/sync.ts",
   "lower_bound": true,
   "api_members": [
    "ModuleKind",
    "ScriptTarget",
    "transpileModule"
   ],
   "candidate": "none-yet",
   "owner": "TR7 / Phase 5",
   "action": "Phase 5 probes a supported replacement; AST-only oxc-parser does not cover host/emit/type-checker members; no product source change in Phase 3; rollout only after a corrected independent review passes. Source: 7.0.2 exports no JavaScript compiler API for the host members used by sync.ts; TR7 probes a replacement in Phase 5.",
   "phase5_gate": "Unresolved in Phase 3; Phase 5 must land a supported replacement or an explicit unresolved gate before rollout."
  },
  {
   "workspace": "packages/domain",
   "kind": "types",
   "file": "packages/domain/src/primary-books/print/sync.ts",
   "lower_bound": true,
   "api_members": [
    "ModuleKind",
    "ScriptTarget",
    "transpileModule"
   ],
   "candidate": "none-yet",
   "owner": "TR7 / Phase 5",
   "action": "Phase 5 probes a supported replacement; AST-only oxc-parser does not cover host/emit/type-checker members; no product source change in Phase 3; rollout only after a corrected independent review passes. Source: 7.0.2 exports no JavaScript compiler API for the host members used by sync.ts; TR7 probes a replacement in Phase 5.",
   "phase5_gate": "Unresolved in Phase 3; Phase 5 must land a supported replacement or an explicit unresolved gate before rollout."
  }
 ]
}
```
```decision-request
{
 "options": [
  "Roll out TypeScript 7.0.2 in Phase 5 after the 22 pm-decision rows migrate",
  "Stay on TypeScript 5.9.3 until the Phase 5 tool migrations land",
  "Roll out in Phase 5 with vinext held at 1.2.0; the 1.4.x line needs React 19.3.1 in a separate track"
 ],
 "recommendation": "Roll out TypeScript 7.0.2 in Phase 5 after the 22 pm-decision rows migrate",
 "open_items": [
  {
   "id": "TR5-GF-1",
   "owner": "PM",
   "note": "Record-shape tech-debt: fixes.json holds doubled entries for 3 keys (G2 fixed plus G4 pm-decision on one workspace-kind); closed per PM cap 2026-11-29 17:35 with no further TR5 rounds; Phase 5 dedupes the record."
  },
  {
   "id": "TR5-GF-2",
   "owner": "PM",
   "note": "Record-shape tech-debt: late-row keys collide with shared TR4 rows (accounts and marketing types residuals); closed per PM cap; the full residuals stay on the shared rows."
  },
  {
   "id": "TR5-GF-3",
   "owner": "PM",
   "note": "Record-shape tech-debt: the labels_5b8 loop over the frozen TR4 record cannot pass on 22 non-invalid rows for missing-row workspaces; closed per PM cap; the 27-name set is recomputed."
  },
  {
   "id": "TR5-GF-4",
   "owner": "Phase 5",
   "note": "Control limit: the codecamp-knowledge side-A symlink misses the transitive import through activity-tutorial dist; GF classifies pre-existing while the JA-1 Phase 5 migration still applies."
  },
  {
   "id": "TR5-GF-5",
   "owner": "PM",
   "note": "No decision file covers the 5 mastery-runtime-compat pre-existing residual pairs (intended-red sales admission and release-artifact tests); an owner outside TR5 decides in Phase 5."
  },
  {
   "id": "TR5-G4-RA3-F1",
   "owner": "Phase 5",
   "note": "Member-detector lower bound: activity-react lists miss getLineAndCharacterOfPosition and getStart; TR7 treats every JA-1 member list as a lower bound and adds both members."
  }
 ],
 "beta_decides": false,
 "context": "vinext stays 1.2.0 on React 19.2.9; the 1.4.x line needs React 19.3.1 in a separate track."
}
```

## Decision request to Daniel

Options and open items for the owner decision.
Recommendation: Roll out TypeScript 7.0.2 in Phase 5 after the 22 pm-decision rows migrate
