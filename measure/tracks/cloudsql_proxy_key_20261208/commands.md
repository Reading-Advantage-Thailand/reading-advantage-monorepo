# Cloud SQL proxy key 845259644e93: who uses it (PM runs; read-only)

The key id `845259644e93` of `cloudsql-proxy@reading-advantage.iam.gserviceaccount.com` (full id `845259644e934944719d5a417de84ef7c5a55d59` is in `measure/archive/credential_rotation_20261206/disable-list.md`), project `reading-advantage`; audit logs showed `cloudsql.instances.connect` with it on 2026-11-02 (2 calls) and 2026-11-11 (3 calls) from `223.24.x.x`; the key stays enabled until its user is found.

No command in this sheet changes anything. No secret value is printed. The key body is never read.

## A. Confirm the key state and age

```bash
gcloud iam service-accounts keys list --iam-account=cloudsql-proxy@reading-advantage.iam.gserviceaccount.com --project=reading-advantage --format='table(name.basename(),validAfterTime,validBeforeTime,disabled)'
```

Expect the key to be enabled and created 2025-06-24.

## B. Read the audit entries for the last 90 days

The key name in the log has the form `projects/reading-advantage/serviceAccounts/<email>/keys/<id>`. Use the `:` contains operator on the id. This query prints only the listed fields and masks each caller IP to its prefix.

```bash
gcloud logging read 'protoPayload.authenticationInfo.serviceAccountKeyName:"845259644e934944719d5a417de84ef7c5a55d59"' --freshness=90d --project=reading-advantage --format='value(timestamp,protoPayload.methodName,protoPayload.requestMetadata.callerIp,protoPayload.requestMetadata.callerSuppliedUserAgent,protoPayload.resourceName,resource.labels.database_id)' | sed -E 's/([0-9]+\.[0-9]+)\.[0-9]+\.[0-9]+/\1.x.x/g'
```

Read all service calls from this key, including ID-token and API calls. Do not add a `methodName` filter. This prints only the listed fields, masks caller IPs, then counts matching rows by service, method, and prefix.

```bash
gcloud logging read 'protoPayload.authenticationInfo.serviceAccountKeyName:"845259644e934944719d5a417de84ef7c5a55d59"' --freshness=90d --project=reading-advantage --format='value(timestamp,protoPayload.serviceName,protoPayload.methodName,protoPayload.requestMetadata.callerIp)' | sed -E 's/([0-9]+\.[0-9]+)\.[0-9]+\.[0-9]+/\1.x.x/g' | sort | uniq -c
```

If Cloud SQL Admin API data access logs are limited, an empty result does not prove that the key is unused. Report that the available audit logs returned no matching entries.

## C. Read the results

- Caller IP prefix and count per day and hour can distinguish desk use from a nightly script.
- User agent product, proxy version, and OS can identify a laptop proxy. For example: `cloud-sql-proxy/2.x (linux|darwin|windows)`.
- Instance appears in `resource.labels.database_id`, such as `reading-advantage:asia-southeast1:cloud-sql`.
- Check whether calls occurred only on 2026-11-02 and 2026-11-11 or on other days.

## D. Hand back

Report per day: call count, IP prefix, user-agent product and OS, and instance. Return names, counts, and prefixes only. Never return a full IP address or key body.

## E. Owner step: find the person

Ask the team who ran a Cloud SQL proxy on those two days from a mobile network, such as a teacher or developer using a phone hotspot. Use the user-agent OS and time of day to narrow the search. Do not ask by IP.

## F. After the person is found: tasks 1.2 and 1.3

The person authenticates with their own IAM user, which has `roles/cloudsql.client`, then starts the proxy without a key file:

```bash
gcloud auth login
```

The PM disables the key with the command in `measure/archive/credential_rotation_20261206/disable-list.md` and checks for `disabled=True`. Rollback enables the key:

```bash
gcloud iam service-accounts keys enable 845259644e934944719d5a417de84ef7c5a55d59 --iam-account=cloudsql-proxy@reading-advantage.iam.gserviceaccount.com --project=reading-advantage
```

The PM runs the enable command only if the person loses access. The key is disabled, never deleted.

## G. Run record

| Date | PM result |
| --- | --- |
|  |  |
