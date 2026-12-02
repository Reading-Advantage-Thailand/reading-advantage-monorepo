# Rollback commands

Recorded before each production change. No revision, image, bucket or object is deleted.

## Item 1 — stale tag removals

The rollback restores each removed tag to its original revision. Traffic is unchanged by these commands.

```bash
gcloud run services update-traffic accounts --project reading-advantage --region asia-southeast1 --update-tags ac-c48a9400=accounts-00012-fax,ac-93f72f4c=accounts-00013-qah,ac-c103de3f=accounts-00014-ziy,ac-9617a284=accounts-00015-qiz,ac-aba86de2=accounts-00016-vax,ac-9f1afd5b=accounts-00017-xic
gcloud run services update-traffic marketing --project reading-advantage --region asia-southeast1 --update-tags c008d2296=marketing-00006-xac,cb0d04cbd=marketing-00007-tat,c2a619e22=marketing-00009-kot,c027a7d9b=marketing-00011-buf,c08fd00a1=marketing-00013-jil,cbd883d25=marketing-00015-daq,c032b2903=marketing-00017-nof,c30d2bbc0=marketing-00019-moc,c509c27b8=marketing-00021-qol,c94e6f5ec=marketing-00022-pid,cec36f7c0=marketing-00023-beg,c71431007=marketing-00024-dof,c059491f8=marketing-00025-xuj,ca1c3433b=marketing-00026-gel
gcloud run services update-traffic sales-advantage --project reading-advantage --region asia-southeast1 --update-tags cf5063222=sales-advantage-00005-yas
gcloud run services update-traffic codecamp-advantage --project codecamp-advantage --region asia-southeast1 --update-tags pr-queue-fix=codecamp-advantage-00025-vaz
gcloud run services update-traffic primary-advantage-app --project primary-advantage --region asia-southeast1 --update-tags rehearsal1=primary-advantage-app-00128-pac,rehearsal2=primary-advantage-app-00129-xin,cutover=primary-advantage-app-00130-daq,rehearsal3=primary-advantage-app-00131-suh,cutover2=primary-advantage-app-00132-qeq,deploy4=primary-advantage-app-00133-wqf,deploy3=primary-advantage-app-00134-yoj,deploy5=primary-advantage-app-00134-z27,approved=primary-advantage-app-00141-nuh,a35=primary-advantage-app-00143-zop,pa-f9375c9d=primary-advantage-app-00145-bud,pa-1d7a6031=primary-advantage-app-00146-yeg,pa-3576b6bd=primary-advantage-app-00147-qaj,pa-117e96d3=primary-advantage-app-00151-sar,pa-d2ffcf4f=primary-advantage-app-00152-mib,pa-a2b1c87d=primary-advantage-app-00153-jus,pa-40f8f3eb=primary-advantage-app-00154-nuh
gcloud run services update-traffic storytime-app --project primary-advantage --region asia-southeast1 --update-tags st-4907d929=storytime-app-00011-dut,st-7bdbd085=storytime-app-00014-quh,st-a475262d=storytime-app-00015-wih,st-login-2b9a45a6=storytime-app-00016-xus,st-74997c3b=storytime-app-00017-tuv,st-review-2e37ba62=storytime-app-00018-tek,st-95c417b1=storytime-app-00019-yoc,st-review-66661c61=storytime-app-00020-lit,st-review-a690cb30=storytime-app-00021-bis,st-review-7172f704=storytime-app-00022-fuf,st-review-1b639f65=storytime-app-00023-dex,st-review-e650e275=storytime-app-00024-duf,st-review-84b4c6e7=storytime-app-00025-kex,st-review-df3ee481=storytime-app-00026-kaz,st-review-e97c4aef=storytime-app-00027-rut,st-review-d03e3765=storytime-app-00028-xib,st-review-4224c6d1=storytime-app-00029-gip,st-9a67c08b=storytime-app-00030-nat,st-178dd0fb=storytime-app-00031-jek,st-5a082366=storytime-app-00032-him,st-live-3804ab55=storytime-app-00033-mev,st-8cb474f6=storytime-app-00035-gul,st-a71-e34aedd6=storytime-app-00037-qoq,st-18213f29=storytime-app-00039-jup,st-review-9adc9007=storytime-app-00040-yax,st-review-6010c642=storytime-app-00041-riq,st-review-4837b880=storytime-app-00042-ver,st-0b02d4f0=storytime-app-00043-teg
```

## Item 2 — service-level minimums

Before: no service-level minimum on either service. Each live revision keeps its own `minScale=1`.

```bash
gcloud run services update accounts --project reading-advantage --region asia-southeast1 --min=default
gcloud run services update sales-advantage --project reading-advantage --region asia-southeast1 --min=default
```

The CD file change reverts with `git revert 316ccaf24079a8726192ec69611db8b5b7c1fae5`.

## Decision A — min 0 for accounting and reading codecamp

First attempt with `--min=0` removed the service annotation only. The revision kept `minScale=1` and an idle instance stayed for 15 minutes (`evidence/min0-attempt-note.txt`). Fix: a new revision with `--revision-suffix` and min 0, then a traffic move.

```bash
gcloud run services update-traffic accounting --project reading-advantage --region asia-southeast1 --to-revisions=accounting-00014-qrq=100
gcloud run services update-traffic codecamp-advantage --project reading-advantage --region asia-southeast1 --to-revisions=codecamp-advantage-00019-lt4=100
```

## Decision B — www retry

No traffic move happened. Live already serves `www-reading-advantage-00274-pp5`, so no rollback action was needed. If traffic had moved, the rollback was:

```bash
gcloud run services update-traffic www-reading-advantage --project www-reading-advantage --region asia-southeast1 --to-revisions=www-reading-advantage-00274-pp5=100
```
