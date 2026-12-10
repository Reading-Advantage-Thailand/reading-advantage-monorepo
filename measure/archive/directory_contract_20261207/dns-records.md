# DNS record list — reading-advantage.com

Track: `directory_contract_20261207`, task 1.5. Date of the check: 2026-12-10.

## Why this list exists

The learner session cookie carries `Domain=.reading-advantage.com`. A browser sends that cookie to every host under the domain, including the apex host. Every host under the domain must be known and owned by us.

This list covers the zone `reading-advantage.com`. Each table has the same columns: host, type, target, owner, purpose, receives the HTTP cookie, advice and source. The tables with live HTTP hosts also have a flag for a third-party host.

A browser sends the shared cookie in an HTTP request. A host receives the cookie only if it is the apex or a subdomain of `reading-advantage.com` and it serves HTTP. The list has three tables:

- Hosts that serve HTTP. They receive the cookie.
- Non-address records: MX, TXT, NS and DKIM. They serve no HTTP, so they receive no cookie.
- Names with no live service. They receive no cookie today. They would receive it once a service answers.

The advice values are `keep`, `review`, `remove` and `move`. `keep` means the record stays as it is. `review` means that a record needs a decision before the cookie rollout. `remove` means the record goes. `move` means that the service moves to a host we own. No record has the advice `remove` today.

TXT values show the first 8 characters only.

## How the facts were gathered

The check used read-only commands. It changed no DNS record and signed in to no new account.

- `dig` queried the four authoritative nameservers and the local resolver for type A, AAAA, CNAME, MX, TXT, NS and CAA.
- `gcloud beta run domain-mappings list` ran for each project, to learn which host names point at which Cloud Run service.
- `gcloud dns managed-zones list` and `gcloud dns record-sets list` ran for each project, to look for the zone file.
- The repository supplied the host names that the code names.
- `openssl s_client` read the certificate of each host, to confirm who serves it.

The zone uses DNSSEC with NSEC3. Each answer carries a signature whose label count shows how the name resolved. A count of 3 means an explicit record. A count of 2 means the wildcard answered. The check used this to tell explicit records from wildcard answers.

The commands are reproducible:

```bash
dig @ns-cloud-e1.googledomains.com <name> A +noall +answer
dig @ns-cloud-e1.googledomains.com <name> RRSIG +dnssec +noall +answer
gcloud beta run domain-mappings list --project=<project-id> --region=asia-southeast1
gcloud dns record-sets list --zone=reading-advantage.com --project=<project-id>
```

## Where the zone is managed

The zone sits on Google Cloud DNS nameservers.

| Item | Value | Source |
|---|---|---|
| Nameservers | ns-cloud-e1.googledomains.com, ns-cloud-e2, ns-cloud-e3, ns-cloud-e4 | dig |
| Start of authority | ns-cloud-e1.googledomains.com. cloud-dns-hostmaster.google.com. | dig |
| Serial number | 13 | dig |
| Signature | DNSSEC with NSEC3 | dig |

Two repo notes still name Squarespace as the zone location. `docs/deployment/gcp-cloud-run-monorepo-deployment.md:425` and `measure/tracks/shared_accounts_20261009/spec.md:35` both do this. Both notes are stale. The live nameservers belong to Google Cloud DNS. The apex website still uses Squarespace.

The zone is not in any Cloud project that the service account of the repository can read. The command `gcloud dns managed-zones list` returns no zone in `reading-advantage` and in `www-reading-advantage`. The project `primary-advantage` holds only the Cloud SQL zone `sql-zone`. Six other projects do not have the Cloud DNS API enabled. The account `admin@reading-advantage.com` cannot refresh its token in a non-interactive shell, so it could not be used.

## The records

### Hosts that serve HTTP

These hosts receive the shared HTTP cookie. The wildcard row is a record, not a host. It is in this table because it controls which names can serve HTTP.

| Host | Type | Target | Owner | Purpose | Receives the HTTP cookie | Advice | Source | Third-party host under the domain |
|---|---|---|---|---|---|---|---|---|
| `reading-advantage.com` | A | 198.49.23.144, 198.185.159.144, 198.185.159.145, 198.49.23.145 | Squarespace, a site builder | Serves the company website at the apex. | yes | move | dig | yes |
| `www.reading-advantage.com` | CNAME | ghs.googlehosted.com | our Cloud Run, project `www-reading-advantage`, service `www-reading-advantage` | Serves the public website. | yes | keep | dig, gcloud | no |
| `app.reading-advantage.com` | CNAME | ghs.googlehosted.com | our Cloud Run, project `reading-advantage`, service `reading-advantage-web` | Serves the Reading app. | yes | keep | dig, gcloud | no |
| `primary.reading-advantage.com` | CNAME | ghs.googlehosted.com | our Cloud Run, project `primary-advantage`, service `primary-advantage-app` | Serves the Primary app. | yes | keep | dig, gcloud | no |
| `storytime.reading-advantage.com` | CNAME | ghs.googlehosted.com | our Cloud Run, project `primary-advantage`, service `storytime-app` | Serves the Storytime app. | yes | keep | dig, gcloud | no |
| `codecamp.reading-advantage.com` | CNAME | ghs.googlehosted.com | our Cloud Run, project `codecamp-advantage`, service `codecamp-advantage` | Serves the CodeCamp app. | yes | keep | dig, gcloud | no |
| `accounts.reading-advantage.com` | CNAME, wildcard answer | www.reading-advantage.com | our Cloud Run, project `reading-advantage`, service `accounts` | Signs in staff as the OIDC issuer. | yes | review | dig, gcloud | no |
| `accounting.reading-advantage.com` | CNAME | ghs.googlehosted.com | our Cloud Run, project `reading-advantage`, service `accounting` | Serves the Accounting staff app. | yes | keep | dig, gcloud | no |
| `marketing.reading-advantage.com` | CNAME | ghs.googlehosted.com | our Cloud Run, project `reading-advantage`, service `marketing` | Serves the Marketing staff app. | yes | keep | dig, gcloud | no |
| `sales.reading-advantage.com` | CNAME | ghs.googlehosted.com | our Cloud Run, project `reading-advantage`, service `sales-advantage` | Serves the Sales staff app. | yes | keep | dig, gcloud | no |
| `tutor.reading-advantage.com` | CNAME | ghs.googlehosted.com | our Cloud Run, project `reading-advantage`, service `tutor-pwa` | Serves the Tutor service. The app folder is absent. | yes | review | dig, gcloud | no |
| `*.reading-advantage.com` | CNAME, wildcard record | www.reading-advantage.com | our Cloud Run, project `www-reading-advantage`, service `www-reading-advantage` | Answers any name with no explicit record. The TLS handshake fails for a name with no mapping. | no today; yes for any name that gets a service | review | dig | no |

Ten hosts serve content through Cloud Run. Each one has a domain mapping with the status `Ready`, `CertificateProvisioned` and `DomainRoutable`. The apex is the eleventh HTTP host. Squarespace serves it.

### Non-address records

These records route mail, name the nameservers or hold keys. They serve no HTTP. They receive no cookie. They stay in the list so that the zone is complete.

| Host | Type | Target | Owner | Purpose | Receives the HTTP cookie | Advice | Source |
|---|---|---|---|---|---|---|---|
| `reading-advantage.com` | MX | 1 aspmx.l.google.com, 5 alt1.aspmx.l.google.com, 5 alt2.aspmx.l.google.com, 10 alt3.aspmx.l.google.com, 10 alt4.aspmx.l.google.com | Google Workspace mail | Routes mail for the domain. | no, a mail record | keep | dig |
| `reading-advantage.com` | TXT | `v=spf1 i` | Google Workspace mail | States the allowed mail senders. | no, a text record | keep | dig |
| `reading-advantage.com` | NS | ns-cloud-e1.googledomains.com and the three other nameservers | Google Cloud DNS | Names the authoritative nameservers. | no, a delegation record | keep | dig |
| `google._domainkey.reading-advantage.com` | TXT | `v=DKIM1;` | Google Workspace mail | Publishes the DKIM public key. | no, a key record | keep | dig |
| `_domainkey.reading-advantage.com` | none | the name exists with no record of its own | none, the name holds no record | Parent name of the DKIM key. | no, no record | keep | dig |

No AAAA record exists for any host in the zone. No CAA record exists for the zone.

### Host names with no live service

These names appear in the repository or the plan. None has a Cloud Run domain mapping. Each name resolves through the wildcard, and the TLS handshake fails. So no browser sends a cookie to them today. Each name would receive the cookie once a service answers.

| Host | Type | Target | Owner | Purpose | Receives the HTTP cookie | Advice | Source |
|---|---|---|---|---|---|---|---|
| `workbooks.reading-advantage.com` | none, the wildcard answers | www.reading-advantage.com through the wildcard | none today. The planned owner is the Workbooks app. | Callback host for the Workbooks staff app. | no today; yes once served | review | `apps/workbooks/cloudbuild.yaml:47`, dig |
| `school.reading-advantage.com` | none, the wildcard answers | www.reading-advantage.com through the wildcard | none today. The planned owner is the console. The console app does not exist yet. | Proposed host for the console. Daniel decides the host (Q4). | no today; yes once served | review | `auth-dashboards-plan-20261204.md`, section 7, question 4, dig |
| `science.reading-advantage.com` | none, the wildcard answers | www.reading-advantage.com through the wildcard | none today. The planned owner is the Science program. | Name for a future program. | no today; yes once served | review | `auth-dashboards-plan-20261204.md`, dig |
| `games.reading-advantage.com` | none, the wildcard answers | www.reading-advantage.com through the wildcard | none today. The planned owner is the Advantage Games program. | Name for a future program. | no today; yes once served | review | `auth-dashboards-plan-20261204.md`, dig |
| `math.reading-advantage.com` | none, the wildcard answers | www.reading-advantage.com through the wildcard | none today. The planned owner is the Math program. | Name for a future program. | no today; yes once served | review | `auth-dashboards-plan-20261204.md`, dig |
| `zhongwen.reading-advantage.com` | none, the wildcard answers | www.reading-advantage.com through the wildcard | none today. The planned owner is the Zhongwen program. | Name for a future program. | no today; yes once served | review | `auth-dashboards-plan-20261204.md`, dig |

## The apex is a precondition of the cookie track

The apex `reading-advantage.com` is served by Squarespace. A browser sends the learner session cookie to that third-party server. The apex change is a precondition of the cookie track. The PM owns that precondition. The shared cookie rollout waits for that change.

The order of the PM (2026-12-10 23:35): the apex keeps its current target until track 7; no DNS change in tracks 1 to 6; the PM owns it as a precondition of track 7 (SES-12, Q17).

The advice for the apex A record is `move`. The site stays at `www`, or the apex moves onto our own Cloud Run.

## Risks for a shared cookie

1. **The apex host is a third-party site.** `reading-advantage.com` is served by Squarespace and holds a Let's Encrypt certificate. A browser sends a cookie with `Domain=.reading-advantage.com` to the apex host. The Squarespace server receives the learner session cookie. Control: remove the apex address record and keep the site at `www`, or move the apex onto our own Cloud Run. This is a precondition of the cookie track. The PM owns it.
2. **The wildcard gives every name an address.** `*.reading-advantage.com` points at `www.reading-advantage.com`. Google Frontend refuses the TLS handshake for a name with no Cloud Run domain mapping, so no browser reaches those names today. If the wildcard target changes to a third party, that party would receive the cookie for any name. Control: remove the wildcard and add an explicit record for each host that needs one.
3. **The staff sign-in host depends on the wildcard.** `accounts.reading-advantage.com` has no explicit record. It is the OIDC issuer for five staff apps. Removing the wildcard without adding `accounts CNAME ghs.googlehosted.com` breaks every staff sign-in.
4. **The learner cookie reaches eleven HTTP hosts.** The ten Cloud Run hosts and the apex receive the cookie, including the staff apps, the marketing app and the sales app. Staff sessions use host-only cookies, but the learner cookie still reaches the staff servers. Control: staff apps never read the learner cookie.
5. **The zone has no CAA record.** Any certificate authority can issue a certificate for a host under the domain. A certificate lets a third party serve a host under the domain and receive the cookie. Control: add a CAA record for the app hosts that allows only Google Trust Services.
6. **Mail can be spoofed.** The zone has an SPF record for Google but no DMARC record at `_dmarc`. The name `_dmarc` resolves through the wildcard, so no DMARC policy applies. This is a mail risk, not a cookie risk.
7. **No dangling CNAME was found.** Every CNAME target in the zone answers. The two host names with no working service are wildcard names, not CNAME records.

## What could not be listed

The full export of the zone is a precondition of the cookie track (spec section 6.2, step 1). The owner is the PM. The record list matches the export before track 7 sets the cookie domain.

1. **The zone file.** A transfer request fails on every nameserver with `Transfer failed`. The zone uses NSEC3, which blocks zone walking. No public tool lists every name.
2. **The zone through gcloud.** The command `gcloud dns record-sets list --zone=reading-advantage.com --project=<project-id>` returns error 404 in `reading-advantage`, `primary-advantage` and `www-reading-advantage`. The Cloud DNS API is not enabled in `codecamp-advantage`, `science-advantage`, `tutor-advantage`, `zhongwen-advantage`, `ra-channel-512703` and `xdrama-465205`.
3. **The second account.** The account `admin@reading-advantage.com` cannot refresh its token in a non-interactive shell, so it could not read the zone either.
4. **Records that no host name uses.** The list rests on `dig` and on the Cloud Run domain mappings. A record that points to a third party and that no code names would not show up. The check asked more than one hundred name labels taken from the repository and from a list of third-party providers. Only the hosts in the table answered with a target other than the wildcard.
5. **The account that holds the zone.** The nameservers belong to Google. The account behind them was not verified.

## How the PM can export the full zone

The zone is a Cloud DNS zone. The console holds the whole record list, including records that no host name uses.

1. Open `https://console.cloud.google.com/networking/dns/zones` and sign in with the account that holds the domain.
2. Open the zone `reading-advantage.com`. The project that holds the zone appears in the zone list.
3. Use the menu of the zone page and choose the export of the zone to a BIND zone file.

With the project id, the PM can read the zone without the console. This command only reads:

```bash
gcloud dns record-sets list --zone=reading-advantage.com --project=<project-id> --format=table(name,type,ttl,rrdata)
```

The note about Squarespace points to a second place. If the domain account is a Squarespace account, the record list sits at Squarespace, Domains, `reading-advantage.com`, Advanced DNS settings. The nameservers decide which place holds the live records.
