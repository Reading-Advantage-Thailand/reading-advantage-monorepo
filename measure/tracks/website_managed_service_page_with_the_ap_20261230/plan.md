# Website: Managed Service page with the approved text (light card)

Added by the PM on 2026-12-30.

## Phase 1

- [x] Release English and Thai lines 1–35 only. Evidence: 4ff9480, Cloudflare Pages `5a0f1f49-7da2-4cd3-89ff-4041362ca3d8`.
  - PR, 2027-01-01: verified all 70 approved strings live. Chinese retained the previous offer. All 22 images loaded and matched the clean build. The release excluded the Sofa story.
  - Evidence: `65cabcee2`. All 70 strings matched. Types, lint, build, pin checks, 124 targeted tests and 48 photo tests passed.
  - Exception: `ff16483b2` reproduced the same three Primary failures. The fixture retains four old alt strings and four preview labels. The hash check counts 531 lines from local master to origin/master. This change adds none.
  - All 22 images loaded and matched clean master and production byte for byte. Chinese rendering matched production at 390 and 1280 px.
  - Rollback: Cloudflare Pages `ra-www` deployment `b9fa1453-30fd-4231-a675-d0e27cb109d6` (`e2b7cbf`).
- [b] deferred:public The Chinese page still offers full English department outsourcing. Should we replace that offer with teacher placement, training and observation? Recommendation: approve the exact Chinese text before release.
  - PR, run 3416: `advantage-pr/measure/tracks/managed_service_page_20261222/plan.md` task 1.4 records Daniel's approval on 2026-12-23 at 13:07. It covers English and Thai lines 1–35 in `page-text.md` v1.1.
  - Task 1.5 lists `zh.json`. Tasks 1.6 and 1.9 request checks after release. None records approval of the exact Chinese text.
  - Chinese review link: nothing to look at.
