# GCR cleanup inventory: kept images (read-only)

Card: `gcr_containers_cleanup_20261130`. Task 1. Collected 2026-12-13 with read-only `gcloud` commands only (`list`, `describe`). No delete, update, deploy, or build command ran. The account was `bodangren@gmail.com`. No credential is recorded here.

## Summary

- Cloud Run services: 25 in 4 projects. All run in `asia-southeast1`.
- Cloud Run jobs: 7 in 2 projects.
- Kept service revisions: 123 (the revisions in the traffic list plus the 3 newest per service). 25 revisions have traffic above 0 percent.
- Distinct service image digests: 114. Job images add 1 digest-pinned image and 6 tag-only images (see Jobs).
- Registry in use: Artifact Registry (`asia-southeast1-docker.pkg.dev`) only. No Cloud Run revision, no job, no Cloud Build config, and no deploy script references `gcr.io/<project>/...`. The only `gcr.io` references are Cloud Build builder images (`gcr.io/cloud-builders/*`, `gcr.io/google.com/cloudsdktool/cloud-sdk`), which Google hosts.
- `gcloud container images list --repository=gcr.io/<project>` returned HTTP 404 `Repository "gcr.io" not found` for `reading-advantage` and `primary-advantage`. No `gcr.io` repository exists in Artifact Registry in any project that was checked. The legacy `containers/images/` prefix in the old GCR bucket stays for tasks 2 to 5.
- Every kept image reference is therefore an Artifact Registry path. None points into the legacy GCR bucket.

## Projects checked

| Project | Cloud Run services | Cloud Run jobs | Artifact Registry repositories | Cloud Build triggers |
|---|---|---|---|---|
| reading-advantage | 21 | 4 | accounting, accounts, codecamp, marketing, sales-advantage, tutor-advantage, web | `deploy-test` (^dev$), `Main` (^main$), both `web/cloudbuild.yaml` |
| primary-advantage | 2 | 0 here (1 job in `reading-advantage` runs a `primary-advantage` image) | primary-advantage-repo | `primary-advantege-prod` (^main$, `cloudbuild.yaml`) |
| codecamp-advantage | 1 | 2 | codecamp | none |
| www-reading-advantage | 1 | 0 | web | `rmgpgab-www-reading-advantage-asia-southeast1-Reading-Advantdty` (^main$, inline build, `gcr.io/cloud-builders/docker` step) |
| tutor-advantage | 0 | 0 | none | none |

The projects `ra-channel-512703`, `science-advantage`, `xdrama-465205`, and `zhongwen-advantage` have the Cloud Run Admin API disabled (`PERMISSION_DENIED ... Cloud Run Admin API has not been used`). They run no Cloud Run service, so they hold no kept revision.

## Services: kept revisions

Image prefix `asia-southeast1-docker.pkg.dev/` is omitted. Traffic is the percent that the revision serves. A revision with 0 percent is kept because it is in the service traffic list or is one of the 3 newest.

### reading-advantage / accounting

| Revision | Traffic % | Image (repo @ digest) |
|---|---|---|
| accounting-00025-giy | 0 | `reading-advantage/accounting/accounting@sha256:47ba2ff69051ad369c0c90aeeec782e45a52a740a2c6f7f39b23f77677f6a156` |
| accounting-00032-leh | 100 | `reading-advantage/accounting/accounting@sha256:31219c2f3f1e38a110dbe435c48fdbe771ecc5f8232d892bd8c12b2cfc104546` |
| accounting-00035-waf | 0 | `reading-advantage/accounting/accounting@sha256:c7a856a836a5f96403954c6378a204cddf77262484e14c28f6acb228c577afa5` |
| accounting-min0a | 0 | `reading-advantage/accounting/accounting@sha256:47eaa8af562fb6c93f07e28e9cb3e64712da7f6b2bde93c65d34710c122cb932` |
| accounting-00034-fos | 0 | `reading-advantage/accounting/accounting@sha256:6baa7f7097dc180aa918b399c213c7ca3fd7385c4958fdabf2a8e4a9833c12b1` |

### reading-advantage / accounts

| Revision | Traffic % | Image (repo @ digest) |
|---|---|---|
| accounts-00020-kab | 0 | `reading-advantage/accounts/accounts@sha256:12c3865e00eacb3552191e2f5a9675b7d7cd15b44ef05d0450bac08544992c2a` |
| accounts-00021-qox | 0 | `reading-advantage/accounts/accounts@sha256:c37f85d330dde20f2c606ae30ddb67a5d8f4982eda8c15521f6fd70bce1317b7` |
| accounts-00027-wiw | 0 | `reading-advantage/accounts/accounts@sha256:2daf985fb3b7beadaf7e9992d01c9188d7e5ebe20e0530b0aed386b2df9cec7f` |
| accounts-00028-pit | 0 | `reading-advantage/accounts/accounts@sha256:386edfb13f96fe31e9d28f18aa724e1864feca01b8416675eda51aa09822ace7` |
| accounts-00031-cad | 0 | `reading-advantage/accounts/accounts@sha256:81a39d5a2fe217fbebeeadab35d3e295f17586f61d1860857807e4ccf67f8c87` |
| accounts-00032-tid | 0 | `reading-advantage/accounts/accounts@sha256:311dbfd06f8bb326cb885730a4b245d1af655380ce41b483486debde0a809c1c` |
| accounts-00033-vud | 0 | `reading-advantage/accounts/accounts@sha256:8e95c90b455b824300fc2c1a958e9aaed910e0769e2ab842bb7d0129a20f8bdb` |
| accounts-00034-zap | 0 | `reading-advantage/accounts/accounts@sha256:562b73d0ee3e95f96b6566cabdf46c43882ad50c5ed1415a475bb8a436644630` |
| accounts-00035-soj | 0 | `reading-advantage/accounts/accounts@sha256:2e907734c8507a00a1584f396ab1001a637fe4a578cef1ac07503a304557db75` |
| accounts-00036-ses | 0 | `reading-advantage/accounts/accounts@sha256:1ad079eff631e905b9ce55360f83a86485f04d68526e90c8d983f6ffa0adbc48` |
| accounts-00037-jag | 0 | `reading-advantage/accounts/accounts@sha256:5b9ccc2a6053fb11264edddaf5023ce699467c27d9c042ec5efd2568c18e5c1c` |
| accounts-00038-vis | 0 | `reading-advantage/accounts/accounts@sha256:9a6f08cac4b144e6ce8eb5070f2d8f10257ba4a1fb5f99103416f41fa2352ff2` |
| accounts-00039-vor | 0 | `reading-advantage/accounts/accounts@sha256:6aad389d77b06887f1bc9c59fc3de6e87bd8061737c413891e6e8ba3f73b55cd` |
| accounts-00040-zuk | 100 | `reading-advantage/accounts/accounts@sha256:2c855816e0be5279fbed5b25e86febdecdb59be8a069bd44aafb68576b4a3183` |
| accounts-00041-yij | 0 | `reading-advantage/accounts/accounts@sha256:c1bc74216629310701a218601df13870ac42df653bfce1c9630a56218ef73150` |
| accounts-00043-fem | 0 | `reading-advantage/accounts/accounts@sha256:73b9ac1525d7dc11175f3222da1e737979dd0be14b8cbdf0dbf7439fee1b01e3` |
| accounts-00044-gah | 0 | `reading-advantage/accounts/accounts@sha256:d8dbeb37be2001b7b8e009001210f917089999de33196803e4db643a87bb2bc0` |

### reading-advantage / admin-console

| Revision | Traffic % | Image (repo @ digest) |
|---|---|---|
| admin-console-00065-z9w | 100 | `reading-advantage/tutor-advantage/admin-console@sha256:2e5bcc27ce8a7d7f0db8d4afa25e6c0d540719e20d9eaf633057215f9fd09ed3` |
| admin-console-00064-jzk | 0 | `reading-advantage/tutor-advantage/admin-console@sha256:9abbbed4ba8c85dd5e29f09306454063cd2121ea2a63f7f99d39a2ef2e103282` |
| admin-console-00063-s29 | 0 | `reading-advantage/tutor-advantage/admin-console@sha256:983792d9845ccfbc4a6b53260d04e73d8d7055e224f21ea7c2ef7f47ec65e893` |

### reading-advantage / admin-console-staging

| Revision | Traffic % | Image (repo @ digest) |
|---|---|---|
| admin-console-staging-00002-9fz | 100 | `reading-advantage/tutor-advantage/admin-console@sha256:94199a08bddb992445cec7a6d64c20f09d3a8256fa27a695df2c57c3253797ae` |
| admin-console-staging-00001-sj9 | 0 | `reading-advantage/tutor-advantage/admin-console@sha256:2e5bcc27ce8a7d7f0db8d4afa25e6c0d540719e20d9eaf633057215f9fd09ed3` |

### reading-advantage / codecamp-advantage

| Revision | Traffic % | Image (repo @ digest) |
|---|---|---|
| codecamp-advantage-00029-jir | 100 | `reading-advantage/codecamp/codecamp-advantage@sha256:609a4cd321168d14353630b333ee0227c46e97a633603263b16579e901f9685e` |
| codecamp-advantage-00044-qen | 0 | `reading-advantage/codecamp/codecamp-advantage@sha256:6b5709d5df82cc59bf5a0ff662445edf34efc783233763c0f6d7f3a8b0eabd53` |
| codecamp-advantage-min0c | 0 | `reading-advantage/codecamp/codecamp-advantage@sha256:7e0a85f1e892161c5365e33b21ee6cd3322e8ad231366f821b9cec40bd3d997a` |
| codecamp-advantage-00043-xis | 0 | `reading-advantage/codecamp/codecamp-advantage@sha256:18adeb9ee07424a2385c6e4713f7852de85d6b8822aab3d2f85659ac74ce8994` |
| codecamp-advantage-00042-tuf | 0 | `reading-advantage/codecamp/codecamp-advantage@sha256:b4534e26a7eb2b1dc561dedb04ada4a6ba237e1707775e1e2899125505214d87` |

### reading-advantage / finance-mlm-service

| Revision | Traffic % | Image (repo @ digest) |
|---|---|---|
| finance-mlm-service-00078-x66 | 100 | `reading-advantage/tutor-advantage/finance-mlm-service@sha256:161d9f7e482e575f0322ce959122d184d978e25f22536e1693c3a9fa7f8b360a` |
| finance-mlm-service-00077-fgw | 0 | `reading-advantage/tutor-advantage/finance-mlm-service@sha256:bdb4f3468755a03b3cdf4cb684ca3451f2f3bbc14bb4f050c607fa330151b59e` |
| finance-mlm-service-00076-xdh | 0 | `reading-advantage/tutor-advantage/finance-mlm-service@sha256:0df4f5338139aeec1b31aa3729c60aa6338d45f41faf5a28d6e27b05c5646605` |

### reading-advantage / finance-mlm-service-staging

| Revision | Traffic % | Image (repo @ digest) |
|---|---|---|
| finance-mlm-service-staging-00003-5m8 | 100 | `reading-advantage/tutor-advantage/finance-mlm-service@sha256:c5dd67e5e9c1adfd8512adb8b149b9ec74cec8e3d044696a24ffd565f6ac2782` |
| finance-mlm-service-staging-00002-6pp | 0 | `reading-advantage/tutor-advantage/finance-mlm-service@sha256:c5dd67e5e9c1adfd8512adb8b149b9ec74cec8e3d044696a24ffd565f6ac2782` |
| finance-mlm-service-staging-00001-m2l | 0 | `reading-advantage/tutor-advantage/finance-mlm-service@sha256:161d9f7e482e575f0322ce959122d184d978e25f22536e1693c3a9fa7f8b360a` |

### reading-advantage / identity-service

| Revision | Traffic % | Image (repo @ digest) |
|---|---|---|
| identity-service-00074-m4p | 100 | `reading-advantage/tutor-advantage/identity-service@sha256:cdfa0f02bf6b67ace8bd52f639f9587c7e506f11fd3e5184d6a7c1b187545b01` |
| identity-service-00073-lzw | 0 | `reading-advantage/tutor-advantage/identity-service@sha256:d904835b1b2cd8a88a7ef7da8d1303860552f4a0cb8e2d88a0f9a72e3a5aaef3` |
| identity-service-00072-nph | 0 | `reading-advantage/tutor-advantage/identity-service@sha256:979214cdcbc9c3576e9279db15669fb22f5852798608cae198facfbf11c57e35` |

### reading-advantage / identity-service-staging

| Revision | Traffic % | Image (repo @ digest) |
|---|---|---|
| identity-service-staging-00002-bwx | 100 | `reading-advantage/tutor-advantage/identity-service@sha256:0faf69ac290a6d7219fd0f30faa71415328ef9655dd7556188b9616d2acea041` |
| identity-service-staging-00001-t9x | 0 | `reading-advantage/tutor-advantage/identity-service@sha256:cdfa0f02bf6b67ace8bd52f639f9587c7e506f11fd3e5184d6a7c1b187545b01` |

### reading-advantage / learning-service

| Revision | Traffic % | Image (repo @ digest) |
|---|---|---|
| learning-service-00101-xds | 100 | `reading-advantage/tutor-advantage/learning-service@sha256:6852ed715858482a327025dec8d47bcadaafa9677af1f0b17dc73892155aaa4c` |
| learning-service-00100-9b5 | 0 | `reading-advantage/tutor-advantage/learning-service@sha256:e7447464c383080250d82ee4e0a4dfe41e667fecdbb2d34dabff24394457db0e` |
| learning-service-00099-srs | 0 | `reading-advantage/tutor-advantage/learning-service@sha256:372360a47a456592c365012fa715341573fca65147f963b42f99049b7d49e12d` |

### reading-advantage / learning-service-staging

| Revision | Traffic % | Image (repo @ digest) |
|---|---|---|
| learning-service-staging-00002-dp9 | 100 | `reading-advantage/tutor-advantage/learning-service@sha256:0502e403a4e4105ab6874c650d534091a4a9a99eb5f7d2de3ca2abe4f6ffaa8b` |
| learning-service-staging-00001-gh4 | 0 | `reading-advantage/tutor-advantage/learning-service@sha256:6852ed715858482a327025dec8d47bcadaafa9677af1f0b17dc73892155aaa4c` |

### reading-advantage / marketing

| Revision | Traffic % | Image (repo @ digest) |
|---|---|---|
| marketing-00027-wit | 0 | `reading-advantage/marketing/marketing@sha256:abe322c6132fd562f1cae812dee38afac227efbae1c60c60d7c7050800285897` |
| marketing-00030-siz | 0 | `reading-advantage/marketing/marketing@sha256:7a29c564302bc77ff3d05f54c26ef3ea451f1b00558013c7002ec7d4020e149b` |
| marketing-00033-hip | 0 | `reading-advantage/marketing/marketing@sha256:aa88faf486db28dcc487b5c4b4af981a5a503f95e7fc417d3a0c8a180aa3a344` |
| marketing-00036-goc | 0 | `reading-advantage/marketing/marketing@sha256:6299ddce4a08087c536e3361bf047590d91e49c22f76cba99db88c46c4121f43` |
| marketing-00037-wej | 0 | `reading-advantage/marketing/marketing@sha256:9de6637e2b740476b327cbc3b478a94534373664ee8cd6e6c6162109c781737a` |
| marketing-00038-teb | 0 | `reading-advantage/marketing/marketing@sha256:6d2897fa48a3113dd921826dcd4f0017e8eaba9cd5361459581cc67bac3d71c7` |
| marketing-00039-val | 0 | `reading-advantage/marketing/marketing@sha256:bbe1e94723581a37efebd311a9dc5d0f42b97168bb26b21a86bf4a50e3dbb654` |
| marketing-00040-ped | 0 | `reading-advantage/marketing/marketing@sha256:553cc1e8bbc424478298dac7f13b5ddadaa6b85cb65d8c2a99356120c8f6fa2c` |
| marketing-00041-ner | 0 | `reading-advantage/marketing/marketing@sha256:fd6d27d5cc285be7f0d537c83b8cb6d400b7cdd2e8449a42583192d29cae5ea3` |
| marketing-00042-dig | 0 | `reading-advantage/marketing/marketing@sha256:95ca2305ede9fb307dc546b918c2b6e79f0458aeaac552065affb28c00932f82` |
| marketing-00043-rar | 0 | `reading-advantage/marketing/marketing@sha256:3df18b86f2d0f7893927c2f3015ac12faa37d1ecb232ec8078038aa7f0b65ce4` |
| marketing-00044-qoz | 0 | `reading-advantage/marketing/marketing@sha256:01ad6daba9a2091c4423ac675e3837957c9a5e8cf224842795fb27c83ab6a035` |
| marketing-00045-map | 100 | `reading-advantage/marketing/marketing@sha256:4547e7e5ec05521e8044af2ac27bec5eaa473efe96c1de6ffb460e9f3ebb9368` |
| marketing-00047-gab | 0 | `reading-advantage/marketing/marketing@sha256:af52c895d1488db9f3b65e962f59425905b6c0b0433053b1fed6e0e27c3386d5` |
| marketing-00048-yon | 0 | `reading-advantage/marketing/marketing@sha256:b85f693c07d993e915ab56870041614bfd56e1ef8a3d962fe12fd613a86b2332` |
| marketing-00049-fab | 0 | `reading-advantage/marketing/marketing@sha256:c6c70d28a31a1466058f9fe56d57ee2b3627b27adc39c47f6fe6f83885bfd176` |

### reading-advantage / reading-advantage-review

| Revision | Traffic % | Image (repo @ digest) |
|---|---|---|
| reading-advantage-review-00004-nkn | 100 | `primary-advantage/primary-advantage-repo/reading-advantage-review@sha256:3b201da5a738bc4d536bf61d6a36c778633778bc03aa4a17bf86d32dae5aae6d` |
| reading-advantage-review-00003-425 | 0 | `primary-advantage/primary-advantage-repo/reading-advantage-review@sha256:61a379d02cff175e0ecb0bd45e521343633815303a503e704e8730dcf593687b` |
| reading-advantage-review-00002-nrf | 0 | `primary-advantage/primary-advantage-repo/reading-advantage-review@sha256:b7866a13fe3c4c9016b9b0f04c84c73641de48f46592475d4ba1b777a90693ae` |

### reading-advantage / reading-advantage-web

| Revision | Traffic % | Image (repo @ digest) |
|---|---|---|
| reading-advantage-web-00815-hiy | 0 | `reading-advantage/web/reading-advantage-web@sha256:ed322c2700daae9a48dc026dc64ecc103c183e63c7f2643f2dd2e888533a1741` |
| reading-advantage-web-00817-zup | 0 | `reading-advantage/web/reading-advantage-web@sha256:8d7184b53946d4f6241d9f9a509dd3108350f3c470c4caba04f66c22ede2b6a2` |
| reading-advantage-web-00819-tih | 0 | `reading-advantage/web/reading-advantage-web@sha256:f275d94c355fd606c01c1cb668d9e3f2f49700c88a11b9ece9bd628823be9b51` |
| reading-advantage-web-00820-fen | 0 | `reading-advantage/web/reading-advantage-web@sha256:eda392a07a367a46b399963027de9935dd71a54084df6e58711252f762a9fe49` |
| reading-advantage-web-00822-zec | 0 | `reading-advantage/web/reading-advantage-web@sha256:418a872619a118af5a67110a6d33c17dca4885095799ddadf4a9bea540a9c108` |
| reading-advantage-web-00824-jux | 100 | `reading-advantage/web/reading-advantage-web@sha256:02feca12b7a8c9d37c47d1e81fb4a7c7844b9e099a7ea7ab35be9f94f027ec5e` |

### reading-advantage / sales-advantage

| Revision | Traffic % | Image (repo @ digest) |
|---|---|---|
| sales-advantage-00018-giv | 0 | `reading-advantage/sales-advantage/sales-advantage@sha256:f9d9f7646fc3d7ead9858edc2ef46d8d15cd05cc6f5f804d2b8673807b7f57aa` |
| sales-advantage-00019-zir | 100 | `reading-advantage/sales-advantage/sales-advantage@sha256:f9d9f7646fc3d7ead9858edc2ef46d8d15cd05cc6f5f804d2b8673807b7f57aa` |

### reading-advantage / storytime

| Revision | Traffic % | Image (repo @ digest) |
|---|---|---|
| storytime-00006-l2v | 100 | `reading-advantage/tutor-advantage/storytime@sha256:4346c3d8922fbf72e8fd82659a1596c6bd90ea6d596e5cf5535cf5915d1c0c2d` |
| storytime-00005-rsg | 0 | `reading-advantage/tutor-advantage/storytime@sha256:1ca01f5c786bfb5f0bcc999d4f6d5d8ff785b35549f8f649e01bbff70e3ca6ce` |
| storytime-00004-ccq | 0 | `reading-advantage/tutor-advantage/storytime@sha256:ef79efcc0f5dcad3647c2bb4ab561e9f442481806377e8395eaeab897dca543d` |

### reading-advantage / storytime-staging

| Revision | Traffic % | Image (repo @ digest) |
|---|---|---|
| storytime-staging-00002-4rq | 100 | `reading-advantage/tutor-advantage/storytime@sha256:562a3c3097e7633617090d0cb6e1b15f4a5213bf3faa511809caf65857a26b39` |
| storytime-staging-00001-mxk | 0 | `reading-advantage/tutor-advantage/storytime@sha256:4346c3d8922fbf72e8fd82659a1596c6bd90ea6d596e5cf5535cf5915d1c0c2d` |

### reading-advantage / student-liff

| Revision | Traffic % | Image (repo @ digest) |
|---|---|---|
| student-liff-00098-4lw | 100 | `reading-advantage/tutor-advantage/student-liff@sha256:552f2936355797ce8110c228ee81c39311f88d227b3b4b3fc5cd0c96781bbb36` |
| student-liff-00097-7br | 0 | `reading-advantage/tutor-advantage/student-liff@sha256:c32b46c1dd2886a35d48ae78cf754e3122b152114a3e3805076ea331679a5c9e` |
| student-liff-00096-nkp | 0 | `reading-advantage/tutor-advantage/student-liff@sha256:cfeb3bfdb988458450cd3ec5c2a39d172cfc63872daf79babd3a0c54fe5b33a8` |

### reading-advantage / student-liff-staging

| Revision | Traffic % | Image (repo @ digest) |
|---|---|---|
| student-liff-staging-00002-f2g | 100 | `reading-advantage/tutor-advantage/student-liff@sha256:b8abd4669dc439ef449371f89f80cd6f7a7f8ddbb6432a67b736f15ac7b06cf3` |
| student-liff-staging-00001-f7n | 0 | `reading-advantage/tutor-advantage/student-liff@sha256:552f2936355797ce8110c228ee81c39311f88d227b3b4b3fc5cd0c96781bbb36` |

### reading-advantage / tutor-pwa

| Revision | Traffic % | Image (repo @ digest) |
|---|---|---|
| tutor-pwa-00102-2lm | 100 | `reading-advantage/tutor-advantage/tutor-pwa@sha256:4f34bbc01eec5155ef144d63c934f0ebe8c2fcb39952755e56bef7b2c34c460a` |
| tutor-pwa-00101-sqb | 0 | `reading-advantage/tutor-advantage/tutor-pwa@sha256:3984ff8642503f26fe010a865e45f4e35d471b6a6f0e6f6198c52dfb5936c0af` |
| tutor-pwa-00100-cg9 | 0 | `reading-advantage/tutor-advantage/tutor-pwa@sha256:4869030fb57dfcec435e2cba23360c80bbdb7434bfe6c43f5bd6fd4d18029759` |

### reading-advantage / tutor-pwa-staging

| Revision | Traffic % | Image (repo @ digest) |
|---|---|---|
| tutor-pwa-staging-00002-pzz | 100 | `reading-advantage/tutor-advantage/tutor-pwa@sha256:8b11e5939cb114b11fb62f6a0405b51e0e2e23e6da7d2c37102a16f3954529ec` |
| tutor-pwa-staging-00001-gck | 0 | `reading-advantage/tutor-advantage/tutor-pwa@sha256:4f34bbc01eec5155ef144d63c934f0ebe8c2fcb39952755e56bef7b2c34c460a` |

### primary-advantage / primary-advantage-app

| Revision | Traffic % | Image (repo @ digest) |
|---|---|---|
| primary-advantage-app-00155-xah | 0 | `primary-advantage/primary-advantage-repo/primary-advantage-app@sha256:a736734ba1c9f03fdb43ced96392bcda09dc5808109e02b303a85ed80d5ba0fb` |
| primary-advantage-app-00157-yit | 0 | `primary-advantage/primary-advantage-repo/primary-advantage-app@sha256:b109768d3fc78d3acb84ccbe0f9208ebed850cfba9d7c669fd428d9f9d9dde3c` |
| primary-advantage-app-00160-xig | 0 | `primary-advantage/primary-advantage-repo/primary-advantage-app@sha256:7a4213f8bd121a65d2c3229dd7360066933c5acd2b9d12218d66b78d5f4198f2` |
| primary-advantage-app-00161-yez | 0 | `primary-advantage/primary-advantage-repo/primary-advantage-app@sha256:8aa1b2ed523efaae803c9bb76b7edf89f21160fbacc6ef77866c82b460ba3807` |
| primary-advantage-app-00162-liv | 0 | `primary-advantage/primary-advantage-repo/primary-advantage-app@sha256:08dc457da17e7e85b4f9307b9090e5225eb1438648329139eb80640f02036cb6` |
| primary-advantage-app-00163-mev | 0 | `primary-advantage/primary-advantage-repo/primary-advantage-app@sha256:f35a7baf67288420481f791e54eaae58095c391360df2470eabf0d685aa07667` |
| primary-advantage-app-00164-mex | 0 | `primary-advantage/primary-advantage-repo/primary-advantage-app@sha256:8b83dcabb1fdb5077f00c3c533ac61b32f549e0ec8515c8b949fab902d99410b` |
| primary-advantage-app-00165-jaw | 0 | `primary-advantage/primary-advantage-repo/primary-advantage-app@sha256:d0d25903dc3bf3da481a3245cf646a61b35eecb538212287918c87750b594635` |
| primary-advantage-app-00166-wek | 0 | `primary-advantage/primary-advantage-repo/primary-advantage-app@sha256:b71b78388b44e9834116f3bb8e5cf1796e79adfd4c45e0ec47cf66966b8eee1a` |
| primary-advantage-app-00167-rih | 0 | `primary-advantage/primary-advantage-repo/primary-advantage-app@sha256:6d79e9b4b1e61d2ad65497622985da3c40bf57f4f01cf220f55c870edd4d9cb5` |
| primary-advantage-app-00168-fig | 0 | `primary-advantage/primary-advantage-repo/primary-advantage-app@sha256:0300968dd827887029ff8120046ba15e669fc1e79de73ba0fef14399c723150e` |
| primary-advantage-app-00169-qun | 0 | `primary-advantage/primary-advantage-repo/primary-advantage-app@sha256:d2f26d8a612282707a7139a7c8b072e454909ea99f386bf8e33a6bb7b1502b9a` |
| primary-advantage-app-00170-vij | 0 | `primary-advantage/primary-advantage-repo/primary-advantage-app@sha256:3324e8b8c50d2bf71b07248363d62a6a5370ada2fc1b3f7fec8e0f7e5d0c2260` |
| primary-advantage-app-00171-jec | 100 | `primary-advantage/primary-advantage-repo/primary-advantage-app@sha256:31016e3d5d11b141f3ac161660aabd1e52e40f2c052468fac91db5099be8fe5f` |
| primary-advantage-app-00172-kek | 0 | `primary-advantage/primary-advantage-repo/primary-advantage-app@sha256:191b9e2681200f8b0c17b23a802010df341f80970f592ab8555a3ae98c113d3f` |
| primary-advantage-app-00174-fov | 0 | `primary-advantage/primary-advantage-repo/primary-advantage-app@sha256:4794fe06a08e1da7e355bc509361d96d4917d456d88f50a316145ccacdab730a` |
| primary-advantage-app-00175-wiy | 0 | `primary-advantage/primary-advantage-repo/primary-advantage-app@sha256:0f2fae4b408cbed35833861b18f2d0a42a4289fd64a2abad4d8c3cbc148d8af9` |

### primary-advantage / storytime-app

| Revision | Traffic % | Image (repo @ digest) |
|---|---|---|
| storytime-app-00045-jeg | 0 | `primary-advantage/primary-advantage-repo/storytime-app@sha256:1b32b98420b1a077d4864b01e78b9427585af5f2767ebb23d7990cf7b2f6b8f3` |
| storytime-app-00048-xel | 0 | `primary-advantage/primary-advantage-repo/storytime-app@sha256:0c5dd27addd4bc1617dcd492cccd3a1cb380403ca26b1ac91d4ab4d928ff04eb` |
| storytime-app-00051-sam | 0 | `primary-advantage/primary-advantage-repo/storytime-app@sha256:d18d0972659ccd80d6ae50ad1e1bc65264da81c7ced4c4c48d5d13ceadc0b187` |
| storytime-app-00054-kiq | 0 | `primary-advantage/primary-advantage-repo/storytime-app@sha256:21725c7d664afba874bbfa82f2bffc764caaa70604ade39768fdbdc9912704d2` |
| storytime-app-00055-muv | 0 | `primary-advantage/primary-advantage-repo/storytime-app@sha256:9a675969b5fbe79f640ee9029bf58046090a36902ff1294dd2047fd43a3c575d` |
| storytime-app-00056-cag | 0 | `primary-advantage/primary-advantage-repo/storytime-app@sha256:bc0ff0981e29d97796c70619b5c214fbf54b7a9bcc0c702a2db8a97e93261cb3` |
| storytime-app-00057-gep | 100 | `primary-advantage/primary-advantage-repo/storytime-app@sha256:e9b4d35f8528f6a8c94521e7c36337025c745555f057c8017d9ea46450ee92f6` |
| storytime-app-00059-waj | 0 | `primary-advantage/primary-advantage-repo/storytime-app@sha256:10a7ab01b96d58984cf99bb4e92118bd00e5c8a7ce8d77c9608bfebaac86f545` |
| storytime-app-00060-xuw | 0 | `primary-advantage/primary-advantage-repo/storytime-app@sha256:e345ad38500687d226aaec4ad432d3d6200e21f6cb0e5a9d5be79e5a01515802` |

### codecamp-advantage / codecamp-advantage

| Revision | Traffic % | Image (repo @ digest) |
|---|---|---|
| codecamp-advantage-00031-yip | 100 | `codecamp-advantage/codecamp/codecamp-advantage@sha256:28e167b047beed96452fe4860349281faaaf6e4f98ad9cf5d8475b25429f8080` |
| codecamp-advantage-00033-zum | 0 | `codecamp-advantage/codecamp/codecamp-advantage@sha256:a2a3f49d64a6a7a2af2798d01aa15dc4ef0ed79766a63002283e4cb16194cc78` |

### www-reading-advantage / www-reading-advantage

| Revision | Traffic % | Image (repo @ digest) |
|---|---|---|
| www-reading-advantage-00274-pp5 | 0 | `www-reading-advantage/web/www-reading-advantage@sha256:4b839f59dfadf75d8f58664ac527bc411ebbc58a6b55f6ceb577f5a4d02ea9a2` |
| www-reading-advantage-00277-gqj | 0 | `www-reading-advantage/web/www-reading-advantage@sha256:16520b86e2868ea770895169364edd62c5f3f5683d944ef79fb1bfb796550fa6` |
| www-reading-advantage-00286-gd7 | 100 | `www-reading-advantage/web/www-reading-advantage@sha256:0444e1248eb83e53c567160fdf32598bb35fd08151e92448d59dbff87b3e2af4` |
| www-reading-advantage-00285-nrm | 0 | `www-reading-advantage/web/www-reading-advantage@sha256:e89c65edf9b067d13944bce5a58d49fd7a3558731d16cc6fd726d3a3282c7fd2` |
| www-reading-advantage-00284-jgn | 0 | `www-reading-advantage/web/www-reading-advantage@sha256:fe331d17bab31673c8947f437e52e5471102ba2503fbf7450c408b6d1bd6112e` |

## Jobs

| Project | Job | Image |
|---|---|---|
| reading-advantage | reading-advantage-review-db-migrate | `primary-advantage/primary-advantage-repo/reading-review-migrate:b648e88ebc1dbf62aadc93580764af4599b5c06d` |
| reading-advantage | tutor-advantage-db-inspect | `postgres:16-alpine (Docker Hub, not in any registry of ours)` |
| reading-advantage | tutor-advantage-db-migrate | `reading-advantage/tutor-advantage/database-migrate:bf4f697ef3df85618a90d23cea23e9de594f51d8` |
| reading-advantage | tutor-advantage-db-migrate-staging | `reading-advantage/tutor-advantage/database-migrate:staging-14bab1f4daef2c0fcbfae9658d23755cd19cf11d` |
| reading-advantage | tutor-advantage-db-recover | `reading-advantage/tutor-advantage/database-migrate@sha256:0640272cca51533ba1df1083af35def21ad9c3de2ffd7397916dfbb0f882d36c` |
| codecamp-advantage | codecamp-bootstrap-admin | `codecamp-advantage/codecamp/codecamp-migrate:20260516172014` |
| codecamp-advantage | codecamp-db-migrate | `codecamp-advantage/codecamp/codecamp-migrate:20260518121743` |

The job count is 7 jobs: 5 in `reading-advantage` and 2 in `codecamp-advantage`. Six job images use a tag, not a digest. Task 2 must resolve each tag to a digest before it compares anything.

## Cloud Build configuration and deploy scripts

Every `cloudbuild*.yaml` in the repository and both CD workflows (`.github/workflows/cd-apps.yml`, `.github/workflows/cd-www-reading-advantage.yml`) push and deploy only to Artifact Registry. The image names follow this pattern, with tag `$BUILD_ID` unless noted:

| Source | Image path (host `asia-southeast1-docker.pkg.dev`) |
|---|---|
| apps/accounting/cloudbuild*.yaml | `$PROJECT_ID/accounting/accounting` |
| apps/accounts/cloudbuild*.yaml | `$PROJECT_ID/accounts/accounts` |
| apps/codecamp-advantage/cloudbuild*.yaml | `$PROJECT_ID/codecamp/codecamp-advantage` |
| apps/marketing/cloudbuild*.yaml | `$PROJECT_ID/marketing/marketing` |
| apps/primary-advantage/cloudbuild*.yaml | `${_PROJECT_ID}/primary-advantage-repo/primary-advantage-app` |
| apps/reading-advantage/cloudbuild-web.yaml | `$PROJECT_ID/$_AR_REPO/reading-advantage-web:$_APP_SHA` (`_AR_REPO` = `web`) |
| apps/reading-advantage/cloudbuild-review.yaml | `$PROJECT_ID/primary-advantage-repo/reading-advantage-review` |
| apps/sales-advantage/cloudbuild*.yaml | `$PROJECT_ID/sales-advantage/sales-advantage` (also fixed tag `f5063222-76bd-4b73-a151-3f7994827e09` in `cloudbuild.continue-f5063222.yaml`) |
| apps/storytime/cloudbuild*.yaml | `$PROJECT_ID/primary-advantage-repo/storytime-app` |
| apps/workbooks/cloudbuild.yaml | `$PROJECT_ID/workbooks/workbooks` |
| apps/www-reading-advantage/cloudbuild.yaml | `$PROJECT_ID/web/www-reading-advantage` |

- A `grep` of `.github/workflows`, `scripts/`, and all `apps/*/cloudbuild*.yaml` files found no `gcr.io/<project>` reference. It found only Google builder images.
- The two `reading-advantage` triggers name the file `web/cloudbuild.yaml`. That path does not exist in this repository, so the trigger build steps are not readable here. Task 2 must treat the two triggers as an unknown reference.
- `apps/workbooks/cloudbuild.yaml` names a `workbooks` repository. No such repository exists in Artifact Registry in the checked projects, and no Cloud Run service uses it.
- The trigger `substitutions` hold client configuration values. They are not copied here.

## Gaps and limits

- Kept revisions are the traffic list plus the 3 newest revisions per service. Older revisions were not read. The earlier card deleted 1,807 stale revisions (see `measure/tracks.md`).
- Cloud Run job execution history was not read. Only the current job template image is recorded.
- This inventory covers Cloud Run only. Other consumers of `gcr.io` (Cloud Functions, GKE, Compute) were not checked. Task 2 must fail closed on any `containers/images/` object that it cannot tie to a reference.
- No command failed for the 5 projects with Cloud Run enabled. The 4 other projects returned `PERMISSION_DENIED` (API not enabled), as stated above.
